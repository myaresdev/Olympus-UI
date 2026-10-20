import { GetAvatarRenderManager, GetRoomContentLoader, GetRoomEngine, GetSessionDataManager, RoomContentLoadedEvent } from '@olympus/renderer';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCatalogData, useCatalogUiState } from '../../../../../hooks';
import { clearMockEventDispatcher, mockEventDispatcher } from '../../../../../olympus-renderer.mock';
import { CatalogViewProductWidgetView } from './CatalogViewProductWidgetView';

vi.mock('../../../../../api', async () => ({
    ...(await vi.importActual<typeof import('../../../../../api/room/PreviewResolution')>('../../../../../api/room/PreviewResolution')),
    FurniCategory: {
        FLOOR: 3,
        WALL_PAPER: 2,
        LANDSCAPE: 4,
        FIGURE_PURCHASABLE_SET: 23
    },
    Offer: { PRICING_MODEL_BUNDLE: 'bundle' },
    PREVIEW_FLOOR_ANCHOR: { x: 11, y: 49 },
    PREVIEW_WALL_ANCHOR: { x: 58, y: 77 },
    ProductTypeEnum: {
        FLOOR: 's',
        WALL: 'i',
        ROBOT: 'r',
        EFFECT: 'e'
    }
}));

vi.mock('../../../../../common', () => ({
    AutoGrid: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
    Column: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
    LayoutGridItem: () => <div />,
    LayoutRoomPreviewerView: (props: { resolution?: number }) => <div data-resolution={props.resolution} data-testid="product-preview" />
}));

vi.mock('../../../../../hooks', async () => {
    const { useNitroEvent } = await vi.importActual<typeof import('../../../../../hooks/events/useNitroEvent')>(
        '../../../../../hooks/events/useNitroEvent'
    );

    return {
        useCatalogData: vi.fn(),
        useCatalogUiState: vi.fn(),
        useNitroEvent
    };
});

const createRoomPreviewer = () => ({
    previewAnchor: null as { x: number; y: number } | null,
    previewCanvasScale: 1,
    addAvatarIntoRoom: vi.fn(function (this: { setAutomaticStateChange: (enabled: boolean) => void }) {
        this.setAutomaticStateChange(true);
    }),
    addFurnitureIntoRoom: vi.fn(function (this: { setAutomaticStateChange: (enabled: boolean) => void }) {
        this.setAutomaticStateChange(true);
    }),
    addWallItemIntoRoom: vi.fn(function (this: { setAutomaticStateChange: (enabled: boolean) => void }) {
        this.setAutomaticStateChange(true);
    }),
    centerWallItems: false,
    reset: vi.fn(),
    setAutomaticStateChange: vi.fn(),
    updateObjectRoom: vi.fn(),
    updateRoomWallsAndFloorVisibility: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn()
});

const createFloorOffer = (specialType: number) => ({
    pricingModel: 'single',
    product: {
        productType: 's',
        productClassId: 500,
        extraParam: '',
        furnitureData: { id: 500, specialType }
    }
});

const createWallItemOffer = () => ({
    pricingModel: 'single',
    product: {
        productType: 'i',
        productClassId: 700,
        extraParam: '',
        furnitureData: { id: 700, specialType: 6 }
    }
});

const createLandscapeOffer = () => ({
    pricingModel: 'single',
    product: {
        productType: 'i',
        productClassId: 600,
        extraParam: 'landscape',
        furnitureData: { id: 600, specialType: 4 }
    }
});

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    clearMockEventDispatcher();
    vi.mocked(useCatalogUiState).mockReturnValue({ purchaseOptions: { previewStuffData: null } } as any);
    // Products the engine knows no bundle for skip the download gate, as before it existed.
    vi.mocked(GetRoomEngine).mockReturnValue({ getFurnitureFloorName: () => null, getFurnitureWallName: () => null } as any);
    vi.mocked(GetRoomContentLoader).mockReturnValue({ downloadAssetSync: vi.fn(), getCollection: vi.fn(() => null) } as any);
});

const mockFloorBundle = (contentType: string, loaded: boolean) => {
    const contentLoader = { downloadAssetSync: vi.fn(), getCollection: vi.fn(() => (loaded ? {} : null)) };

    vi.mocked(GetRoomEngine).mockReturnValue({ getFurnitureFloorName: () => contentType, getFurnitureWallName: () => null } as any);
    vi.mocked(GetRoomContentLoader).mockReturnValue(contentLoader as any);
    vi.mocked(GetSessionDataManager).mockReturnValue({ getFloorItemData: () => null } as any);

    return contentLoader;
};

describe('catalog product preview', () => {
    it('composes purchasable clothing with the current gender and no avatar effect', async () => {
        const roomPreviewer = createRoomPreviewer();
        const avatarRenderManager = {
            getFigureStringWithFigureIds: vi.fn(() => 'composed-figure'),
            isValidFigureSetForGender: vi.fn((setId: number) => setId === 101 || setId === 202)
        };

        vi.mocked(GetAvatarRenderManager).mockReturnValue(avatarRenderManager as any);
        vi.mocked(GetSessionDataManager).mockReturnValue({
            figure: 'base-figure',
            gender: 'M',
            getFloorItemData: () => ({ customParams: '101, invalid, 202' })
        } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(23), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(roomPreviewer.reset).not.toHaveBeenCalled();
            expect(avatarRenderManager.isValidFigureSetForGender).toHaveBeenCalledWith(101, 'M');
            expect(avatarRenderManager.isValidFigureSetForGender).toHaveBeenCalledWith(202, 'M');
            expect(avatarRenderManager.getFigureStringWithFigureIds).toHaveBeenCalledWith('base-figure', 'M', [101, 202]);
            expect(roomPreviewer.addAvatarIntoRoom).toHaveBeenCalledWith('composed-figure', 0);
            expect(roomPreviewer.zoomIn).toHaveBeenCalledOnce();
            expect(roomPreviewer.zoomOut).not.toHaveBeenCalled();
            // The stage behind the preview is a fixed picture, so the room is pinned to it
            // instead of being framed on whatever the previewer happens to hold.
            expect(roomPreviewer.previewAnchor).toEqual({ x: 11, y: 49 });
            expect(roomPreviewer.setAutomaticStateChange).toHaveBeenLastCalledWith(false);
        });
    });

    it('keeps normal furniture in the furniture preview even when its parameters match a figure set', async () => {
        const roomPreviewer = createRoomPreviewer();
        const avatarRenderManager = {
            getFigureStringWithFigureIds: vi.fn(),
            isValidFigureSetForGender: vi.fn(() => true),
            structureData: { getFigurePartSet: vi.fn(() => ({ id: 101 })) }
        };

        vi.mocked(GetAvatarRenderManager).mockReturnValue(avatarRenderManager as any);
        vi.mocked(GetSessionDataManager).mockReturnValue({
            figure: 'base-figure',
            gender: 'M',
            getFloorItemData: () => ({ customParams: '101' })
        } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(1), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(roomPreviewer.reset).toHaveBeenCalledWith(true);
            expect(roomPreviewer.addFurnitureIntoRoom).toHaveBeenCalledWith(500, expect.anything(), null, '');
            expect(roomPreviewer.addAvatarIntoRoom).not.toHaveBeenCalled();
            expect(roomPreviewer.zoomIn).not.toHaveBeenCalled();
            expect(roomPreviewer.zoomOut).not.toHaveBeenCalled();
            expect(roomPreviewer.previewAnchor).toEqual({ x: 11, y: 49 });
            expect(roomPreviewer.centerWallItems).toBe(true);
            expect(roomPreviewer.updateObjectRoom).not.toHaveBeenCalled();
            expect(roomPreviewer.setAutomaticStateChange).toHaveBeenLastCalledWith(true);
        });
    });

    it('keeps the base avatar usable when clothing metadata is missing or malformed', async () => {
        const roomPreviewer = createRoomPreviewer();
        const avatarRenderManager = {
            getFigureStringWithFigureIds: vi.fn(() => ''),
            isValidFigureSetForGender: vi.fn()
        };
        const offer = createFloorOffer(23);

        offer.product.furnitureData = { ...offer.product.furnitureData, customParams: '101broken, 0x65, 1e2, 0, -2' } as any;
        vi.mocked(GetAvatarRenderManager).mockReturnValue(avatarRenderManager as any);
        vi.mocked(GetSessionDataManager).mockReturnValue({
            figure: 'base-figure',
            gender: 'F',
            getFloorItemData: () => null
        } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: offer, roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(avatarRenderManager.getFigureStringWithFigureIds).toHaveBeenCalledWith('base-figure', 'F', []);
            expect(avatarRenderManager.isValidFigureSetForGender).not.toHaveBeenCalled();
            expect(roomPreviewer.addAvatarIntoRoom).toHaveBeenCalledWith('base-figure', 0);
            expect(roomPreviewer.setAutomaticStateChange).toHaveBeenLastCalledWith(false);
        });
    });

    /**
     * The previewer is shared with every other catalog layout: an anchor left behind would pin
     * the next room drawn in the same box to the catalog's own picture.
     */
    it('draws the stage at the device ratio and keeps the item at one engine pixel per CSS pixel', async () => {
        const roomPreviewer = createRoomPreviewer();
        const devicePixelRatio = window.devicePixelRatio;

        window.devicePixelRatio = 3;
        vi.mocked(GetSessionDataManager).mockReturnValue({ getFloorItemData: () => null } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(0), roomPreviewer } as any);

        try {
            const view = render(<CatalogViewProductWidgetView />);

            await waitFor(() => expect(roomPreviewer.previewAnchor).toEqual({ x: 33, y: 147 }));

            expect(roomPreviewer.previewCanvasScale).toBe(3);
            expect(view.getByTestId('product-preview').getAttribute('data-resolution')).toBe('3');

            view.unmount();

            expect(roomPreviewer.previewCanvasScale).toBe(1);
        } finally {
            window.devicePixelRatio = devicePixelRatio;
        }
    });

    it('hands the previewer back unpinned when it stops driving it', async () => {
        const roomPreviewer = createRoomPreviewer();

        vi.mocked(GetAvatarRenderManager).mockReturnValue({
            getFigureStringWithFigureIds: vi.fn(() => 'composed-figure'),
            isValidFigureSetForGender: vi.fn(() => true)
        } as any);
        vi.mocked(GetSessionDataManager).mockReturnValue({
            figure: 'base-figure',
            gender: 'M',
            getFloorItemData: () => ({ customParams: '101' })
        } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(23), roomPreviewer } as any);

        const view = render(<CatalogViewProductWidgetView />);

        await waitFor(() => expect(roomPreviewer.previewAnchor).not.toBeNull());

        view.unmount();

        expect(roomPreviewer.previewAnchor).toBeNull();
    });

    it('leaves the room out of every item preview and keeps it only for a wall surface', async () => {
        const roomPreviewer = createRoomPreviewer();

        vi.mocked(GetSessionDataManager).mockReturnValue({ getFloorItemData: () => null } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(0), roomPreviewer } as any);

        const view = render(<CatalogViewProductWidgetView />);

        // The stage behind the item is a picture on the preview box, so the engine
        // builds no walls and no floor for it.
        await waitFor(() => expect(roomPreviewer.updateRoomWallsAndFloorVisibility).toHaveBeenLastCalledWith(false, false));

        view.unmount();
        vi.clearAllMocks();

        // A wall item hangs over the same picture, and dressing the room for it is what drew a
        // whole room on top of the picture: no planes, no plane types, its own anchor.
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createWallItemOffer(), roomPreviewer } as any);

        const wallView = render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(roomPreviewer.addWallItemIntoRoom).toHaveBeenCalledWith(700, expect.anything(), '');
            expect(roomPreviewer.updateRoomWallsAndFloorVisibility).toHaveBeenLastCalledWith(false, false);
            expect(roomPreviewer.updateObjectRoom).not.toHaveBeenCalled();
            expect(roomPreviewer.previewAnchor).not.toBeNull();
            expect(roomPreviewer.previewAnchor).not.toEqual({ x: 11, y: 49 });
        });

        wallView.unmount();
        vi.clearAllMocks();

        // A landscape preview is the surface itself, so that one keeps its room.
        vi.mocked(GetSessionDataManager).mockReturnValue({ getWallItemDataByName: () => ({ id: 600 }) } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createLandscapeOffer(), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(roomPreviewer.updateRoomWallsAndFloorVisibility).toHaveBeenLastCalledWith(true, true);
            expect(roomPreviewer.previewAnchor).toBeNull();
        });
    });

    /**
     * The engine draws a placeholder cube for an item whose bundle is still downloading, and
     * that cube is what the stage showed on every first click: the bundle is fetched before
     * the item goes on stage, so the first frame drawn is the item itself.
     */
    it('waits for the bundle before putting the item on stage', async () => {
        const roomPreviewer = createRoomPreviewer();
        const contentLoader = mockFloorBundle('throne', false);

        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(1), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => expect(contentLoader.downloadAssetSync).toHaveBeenCalledWith('throne'));
        expect(roomPreviewer.reset).toHaveBeenCalledWith(false);
        expect(roomPreviewer.addFurnitureIntoRoom).not.toHaveBeenCalled();
        expect(roomPreviewer.previewAnchor).toEqual({ x: 11, y: 49 });

        // Another bundle landing is not ours.
        act(() => mockEventDispatcher.dispatchEvent(new RoomContentLoadedEvent(RoomContentLoadedEvent.RCLE_SUCCESS, 'other_furni')));
        expect(roomPreviewer.addFurnitureIntoRoom).not.toHaveBeenCalled();

        contentLoader.getCollection.mockReturnValue({});
        act(() => mockEventDispatcher.dispatchEvent(new RoomContentLoadedEvent(RoomContentLoadedEvent.RCLE_SUCCESS, 'throne')));

        await waitFor(() => expect(roomPreviewer.addFurnitureIntoRoom).toHaveBeenCalledWith(500, expect.anything(), null, ''));
        expect(contentLoader.downloadAssetSync).toHaveBeenCalledOnce();
        expect(roomPreviewer.setAutomaticStateChange).toHaveBeenLastCalledWith(true);
    });

    it('puts an item whose bundle is already in memory on stage at once', async () => {
        const roomPreviewer = createRoomPreviewer();
        const contentLoader = mockFloorBundle('throne', true);

        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(1), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => expect(roomPreviewer.addFurnitureIntoRoom).toHaveBeenCalledWith(500, expect.anything(), null, ''));
        expect(contentLoader.downloadAssetSync).not.toHaveBeenCalled();
    });

    it('falls back to the engine placeholder when the bundle cannot be downloaded', async () => {
        const roomPreviewer = createRoomPreviewer();
        const contentLoader = mockFloorBundle('broken_lamp', false);

        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createFloorOffer(1), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => expect(contentLoader.downloadAssetSync).toHaveBeenCalledWith('broken_lamp'));

        act(() => mockEventDispatcher.dispatchEvent(new RoomContentLoadedEvent(RoomContentLoadedEvent.RCLE_FAILURE, 'broken_lamp')));

        await waitFor(() => expect(roomPreviewer.addFurnitureIntoRoom).toHaveBeenCalledWith(500, expect.anything(), null, ''));
        // The loader does not retry a failed bundle, so the next look at the item must not wait for one either.
        expect(contentLoader.downloadAssetSync).toHaveBeenCalledOnce();
    });

    it('keeps landscape previews static after the wall object is loaded', async () => {
        const roomPreviewer = createRoomPreviewer();

        vi.mocked(GetSessionDataManager).mockReturnValue({
            getWallItemDataByName: () => ({ id: 600 })
        } as any);
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: createLandscapeOffer(), roomPreviewer } as any);

        render(<CatalogViewProductWidgetView />);

        await waitFor(() => {
            expect(roomPreviewer.addWallItemIntoRoom).toHaveBeenCalledWith(600, expect.anything(), undefined);
            expect(roomPreviewer.setAutomaticStateChange).toHaveBeenLastCalledWith(false);
        });
    });
});
