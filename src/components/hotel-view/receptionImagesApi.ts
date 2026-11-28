import { RECEPTION_IMAGE_CHUNK_BYTES, ReceptionImageResultEvent, ReceptionImagesEvent, ReceptionImagesRequestComposer, ReceptionImageUploadComposer } from '@olympus/renderer';
import { codedError } from '../../api/badges/CustomBadgeApi';
import { awaitNitroResponse } from '../../api/nitro-query/createNitroQuery';
import type { ReceptionFolderListing } from './receptionImages';

// The emulator answers on the open socket in well under a second; a plugin without the
// packet never does, and the gallery must not sit on "Loading" for long before falling back.
const LIST_TIMEOUT_MS = 2500;

export const requestReceptionFolder = (): Promise<ReceptionFolderListing> =>
    awaitNitroResponse<ReceptionImagesEvent, ReceptionFolderListing>({
        request: () => new ReceptionImagesRequestComposer(),
        parser: ReceptionImagesEvent,
        select: (event) => ({ ...event.getParser().data }),
        timeoutMs: LIST_TIMEOUT_MS
    });

/**
 * Sends the file in chunks that fit a game packet, each one acknowledged before the next.
 * A refusal rejects with the plugin's code (name_taken, too_large, not_configured...).
 */
export const uploadReceptionImage = async (name: string, bytes: Uint8Array, onProgress?: (sentBytes: number) => void): Promise<void> => {
    let offset = 0;

    while (offset < bytes.byteLength) {
        const start = offset;
        const chunk = bytes.subarray(start, start + RECEPTION_IMAGE_CHUNK_BYTES);
        const received = await awaitNitroResponse<ReceptionImageResultEvent, number>({
            request: () => new ReceptionImageUploadComposer(name, bytes.byteLength, start, chunk),
            parser: ReceptionImageResultEvent,
            accept: (event) => event.getParser().name === name,
            select: (event) => {
                const parser = event.getParser();

                if (!parser.success) throw codedError(parser.errorCode, parser.errorMessage || 'The upload failed.');

                return parser.received;
            }
        });

        if (received <= start) throw codedError('upload_interrupted', 'The upload was interrupted.');

        offset = received;
        onProgress?.(received);
    }
};
