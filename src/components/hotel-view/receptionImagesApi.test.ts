import { ReceptionImagesRequestComposer, ReceptionImageUploadComposer } from '@olympus/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SendMessageComposer } from '../../api/nitro/SendMessageComposer';
import { mockEventDispatcher } from '../../olympus-renderer.mock';
import { requestReceptionFolder, uploadReceptionImage } from './receptionImagesApi';

vi.mock('../../api/nitro/SendMessageComposer', () => ({ SendMessageComposer: vi.fn() }));

const send = vi.mocked(SendMessageComposer);

const replyResult = (name: string, extra: object) =>
    mockEventDispatcher.dispatchEvent({
        type: 'ReceptionImageResultEvent',
        getParser: () => ({ success: true, errorCode: '', errorMessage: '', name, received: 0, complete: false, ...extra })
    } as any);

const sent = (index: number) => send.mock.calls[index][0] as unknown as ReceptionImageUploadComposer & { offset: number; totalBytes: number; chunk: Uint8Array };
const nextTurn = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('receptionImagesApi', () => {
    beforeEach(() => send.mockClear());

    it('asks the plugin for the folder', async () => {
        const pending = requestReceptionFolder();

        expect(send.mock.calls[0][0]).toBeInstanceOf(ReceptionImagesRequestComposer);

        mockEventDispatcher.dispatchEvent({
            type: 'ReceptionImagesEvent',
            getParser: () => ({ data: { available: true, uploadEnabled: true, maxBytes: 4194304, names: ['pool.png'] } })
        } as any);

        await expect(pending).resolves.toEqual({ available: true, uploadEnabled: true, maxBytes: 4194304, names: ['pool.png'] });
    });

    it('sends a file in chunks, each one after the previous is acknowledged', async () => {
        const bytes = new Uint8Array(900000);
        const progress = vi.fn();
        const pending = uploadReceptionImage('terrace.png', bytes, progress);

        expect(send).toHaveBeenCalledTimes(1);
        expect(sent(0)).toMatchObject({ name: 'terrace.png', totalBytes: 900000, offset: 0 });
        expect(sent(0).chunk.byteLength).toBe(400000);

        replyResult('other.png', { received: 400000 });
        await nextTurn();
        expect(send).toHaveBeenCalledTimes(1);

        replyResult('terrace.png', { received: 400000 });
        await nextTurn();
        expect(sent(1)).toMatchObject({ offset: 400000 });

        replyResult('terrace.png', { received: 800000 });
        await nextTurn();
        expect(sent(2)).toMatchObject({ offset: 800000 });
        expect(sent(2).chunk.byteLength).toBe(100000);

        replyResult('terrace.png', { received: 900000, complete: true });

        await expect(pending).resolves.toBeUndefined();
        expect(send).toHaveBeenCalledTimes(3);
        expect(progress.mock.calls.map(([value]) => value)).toEqual([400000, 800000, 900000]);
    });

    it('stops at the refusal of the plugin and surfaces its code', async () => {
        const pending = uploadReceptionImage('pool.png', new Uint8Array(900000));

        replyResult('pool.png', { success: false, errorCode: 'name_taken', errorMessage: 'An image with this name is already in the folder.' });

        await expect(pending).rejects.toMatchObject({ code: 'name_taken', message: 'An image with this name is already in the folder.' });
        expect(send).toHaveBeenCalledTimes(1);
    });

    it('does not loop on an acknowledgement that does not advance', async () => {
        const pending = uploadReceptionImage('pool.png', new Uint8Array(10));

        replyResult('pool.png', { received: 0 });

        await expect(pending).rejects.toMatchObject({ code: 'upload_interrupted' });
    });
});
