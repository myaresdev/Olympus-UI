import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutBadgeImageView } from './LayoutBadgeImageView';

const rendererMocks = vi.hoisted(() => {
    class NitroSprite {
        public constructor(public readonly texture: unknown) {}
    }

    return {
        NitroSprite,
        generateImage: vi.fn()
    };
});

vi.mock('@olympus/renderer', () => ({
    BadgeImageReadyEvent: class {
        public static IMAGE_READY = 'badge_image_ready';
    },
    GetDesiredImageResolution: () => 2,
    GetEventDispatcher: () => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    GetSessionDataManager: () => ({
        getBadgeImage: () => null,
        getGroupBadgeImage: () => ({ id: 'group-texture' })
    }),
    NitroSprite: rendererMocks.NitroSprite,
    TextureUtils: { generateImage: rendererMocks.generateImage }
}));

vi.mock('../../api', () => ({
    ensureBadgeLeaderboardLoaded: vi.fn(() => Promise.resolve()),
    GetConfigurationValue: vi.fn((key: string) => (key === 'badge.asset.url' ? 'https://example.com/%badgename%.gif' : false)),
    getCachedBadgeRarityStat: vi.fn(() => null),
    LocalizeBadgeDescription: (code: string) => code,
    LocalizeBadgeName: (code: string) => code,
    LocalizeText: (key: string) => key
}));

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
});

describe('group badge image', () => {
    it('extracts the group badge at the image resolution and sizes the element from the logical size', async () => {
        // The image carries the device pixels (resolution 2 -> 80px) so the
        // browser resamples it once, like the room canvas; the element keeps the
        // 40px logical size and the image fills it.
        rendererMocks.generateImage.mockResolvedValue({
            complete: true,
            height: 78,
            naturalWidth: 80,
            src: 'data:image/png;base64,badge',
            width: 80
        });

        const { container } = render(<LayoutBadgeImageView isGroup badgeCode="b0503Xs09114s05013s05015" />);

        await waitFor(() => expect(rendererMocks.generateImage).toHaveBeenCalled());

        const [options] = rendererMocks.generateImage.mock.calls[0];

        expect(options).toMatchObject({ resolution: 2 });
        expect(options.target).toBeInstanceOf(rendererMocks.NitroSprite);
        expect((options.target as InstanceType<typeof rendererMocks.NitroSprite>).texture).toEqual({ id: 'group-texture' });

        const badge = container.firstElementChild as HTMLElement;

        await waitFor(() => expect(badge.style.backgroundImage).toContain('data:image/png;base64,badge'));
        expect(badge.style.width).toBe('40px');
        expect(badge.style.height).toBe('39px');
        expect(badge.style.backgroundSize).toBe('100% 100%');
        expect(badge.style.transform).toBe('');
        expect(badge.classList.contains('group-badge')).toBe(true);
    });

    it('extracts an integer-scaled group badge at a matching resolution and draws it in a box of that scale, without a transform', async () => {
        rendererMocks.generateImage.mockResolvedValue({
            complete: true,
            height: 160,
            naturalWidth: 160,
            src: 'data:image/png;base64,badge',
            width: 160
        });

        const { container } = render(<LayoutBadgeImageView isGroup badgeCode="b0503Xs09114s05013s05015" scale={2} />);

        await waitFor(() => expect(rendererMocks.generateImage).toHaveBeenCalled());
        expect(rendererMocks.generateImage.mock.calls[0][0]).toMatchObject({ resolution: 4 });

        const badge = container.firstElementChild as HTMLElement;

        await waitFor(() => expect(badge.style.backgroundImage).toContain('data:image/png;base64,badge'));
        expect(badge.style.width).toBe('80px');
        expect(badge.style.height).toBe('80px');
        expect(badge.style.transform).toBe('');
    });
});
