import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutFurniImageView } from './LayoutFurniImageView';

interface FurniImageRequest {
    listener: { imageReady: (result: unknown) => void; imageFailed: (id: number) => void };
}

const requests: FurniImageRequest[] = [];

// id 0 = the .nitro is already in memory and data is the finished render; a
// positive id means data is the dark place_holder cube and the real furni only
// arrives through the listener.
let nextResult: { id: number; data: string } = { data: 'sofa', id: 0 };

vi.mock('@olympus/renderer', () => ({
    GetRoomEngine: () => ({
        getFurnitureFloorImage: (
            classId: number,
            direction: unknown,
            scale: number,
            listener: FurniImageRequest['listener']
        ) => {
            requests.push({ listener });

            return nextResult;
        }
    }),
    ImageResult: class {},
    TextureUtils: { generateImage: (texture: string) => Promise.resolve({ height: 64, src: `${texture}.png`, width: 64 }) },
    Vector3d: class {}
}));

vi.mock('../../api', () => ({ ProductTypeEnum: { FLOOR: 's', WALL: 'i' } }));

beforeEach(() => {
    requests.length = 0;
    nextResult = { data: 'sofa', id: 0 };
});

describe('LayoutFurniImageView', () => {
    it('paints the synchronous render when the furni assets are already loaded', async () => {
        const { container } = render(<LayoutFurniImageView productClassId={1} productType="s" />);

        await waitFor(() =>
            expect((container.firstElementChild as HTMLElement).style.backgroundImage).toContain('sofa.png')
        );
    });

    it('skips the placeholder cube and waits for the listener while the furni loads', async () => {
        nextResult = { data: 'place_holder', id: 9 };

        const { container } = render(<LayoutFurniImageView productClassId={1} productType="s" />);
        const element = container.firstElementChild as HTMLElement;

        await act(async () => undefined);
        expect(element.style.backgroundImage).toBe('');

        await act(async () => requests[0].listener.imageReady({ data: 'sofa' }));
        await waitFor(() => expect(element.style.backgroundImage).toContain('sofa.png'));
    });
});
