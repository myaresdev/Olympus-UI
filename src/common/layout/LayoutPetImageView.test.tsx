import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutPetImageView } from './LayoutPetImageView';

interface PetImageRequest {
    id: number;
    listener: { imageReady: (result: unknown) => void; imageFailed: (id: number) => void };
    resolve: (image: HTMLElement) => void;
}

const requests: PetImageRequest[] = [];

// The engine answers with id 0 only when the pet bundle is already in memory. A
// positive id means the texture is the place_holder_pet blob and the real render
// follows through the listener, so the tests drive both branches.
let nextResultId = 0;

vi.mock('@olympus/renderer', () => ({
    GetRoomEngine: () => ({
        getRoomObjectPetImage: (
            typeId: number,
            paletteId: number,
            color: number,
            direction: unknown,
            scale: number,
            listener: PetImageRequest['listener']
        ) => {
            let resolve: PetImageRequest['resolve'];
            const image = new Promise<HTMLElement>((complete) => {
                resolve = complete;
            });

            requests.push({ id: nextResultId, listener, resolve });

            return { getImage: () => image, id: nextResultId };
        }
    }),
    PetFigureData: class {},
    TextureUtils: { generateImageUrl: (texture: string) => Promise.resolve(`${texture}.png`) },
    Vector3d: class {}
}));

const createImage = (src: string) => ({ height: 64, src, width: 64 }) as HTMLImageElement;

beforeEach(() => {
    requests.length = 0;
    nextResultId = 0;
});

describe('LayoutPetImageView', () => {
    it('ignores an older image request that completes after the selected pet changes', async () => {
        const { container, rerender } = render(<LayoutPetImageView paletteId={1} typeId={1} />);

        rerender(<LayoutPetImageView paletteId={2} typeId={2} />);
        expect(requests).toHaveLength(2);

        await act(async () => requests[1].resolve(createImage('new-pet.png')));
        await waitFor(() => expect((container.firstElementChild as HTMLElement).style.backgroundImage).toContain('new-pet.png'));

        await act(async () => requests[0].resolve(createImage('old-pet.png')));
        expect((container.firstElementChild as HTMLElement).style.backgroundImage).toContain('new-pet.png');
    });

    it('paints only the listener render while the pet bundle is still loading', async () => {
        nextResultId = 12;

        const { container } = render(<LayoutPetImageView paletteId={1} typeId={1} />);
        const element = container.firstElementChild as HTMLElement;

        await act(async () => requests[0].resolve(createImage('place-holder-pet.png')));
        expect(element.style.backgroundImage).toBe('');

        await act(async () => requests[0].listener.imageReady({ data: 'bear', image: null }));
        await waitFor(() => expect(element.style.backgroundImage).toContain('bear.png'));
    });
});
