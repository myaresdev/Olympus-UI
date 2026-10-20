import { GetAvatarRenderManager, GetRoomContentLoader, GetRoomEngine, GetSessionDataManager, RoomContentLoadedEvent, Vector3d } from '@olympus/renderer';
import { FC, useEffect, useRef, useState } from 'react';
import { FurniCategory, GetPreviewResolution, GetProductIconUrl, IProduct, Offer, PREVIEW_FLOOR_ANCHOR, PREVIEW_WALL_ANCHOR, ProductTypeEnum } from '../../../../../api';
import { AutoGrid, Column, LayoutGridItem, LayoutRoomPreviewerView } from '../../../../../common';
import { useCatalogData, useCatalogUiState, useNitroEvent } from '../../../../../hooks';

const CONTENT_LOADED_EVENTS = [RoomContentLoadedEvent.RCLE_SUCCESS, RoomContentLoadedEvent.RCLE_FAILURE];

// The loader never retries a bundle that failed, so neither should the preview wait for it again.
const failedContentTypes = new Set<string>();

/**
 * The bundle the engine fetches to draw this product, or null when the preview is not built
 * from one (avatars, surfaces, bundles): those never show the placeholder.
 */
const getPreviewContentType = (product: IProduct): string | null => {
    if (!product.furnitureData) return null;

    switch (product.productType) {
        case ProductTypeEnum.FLOOR:
            if (product.furnitureData.specialType === FurniCategory.FIGURE_PURCHASABLE_SET) return null;

            return GetRoomEngine().getFurnitureFloorName(product.productClassId) || null;
        case ProductTypeEnum.WALL:
            switch (product.furnitureData.specialType) {
                case FurniCategory.FLOOR:
                case FurniCategory.WALL_PAPER:
                case FurniCategory.LANDSCAPE:
                    return null;
                default:
                    return GetRoomEngine().getFurnitureWallName(product.productClassId, product.extraParam) || null;
            }
        default:
            return null;
    }
};

export const CatalogViewProductWidgetView: FC<{ height?: number }> = (props) => {
    const { height = 240 } = props;
    const { currentOffer = null, roomPreviewer = null } = useCatalogData();
    const { purchaseOptions = null } = useCatalogUiState();
    const { previewStuffData = null } = purchaseOptions;
    const [contentRefreshKey, setContentRefreshKey] = useState(0);
    const [resolution] = useState<number>(GetPreviewResolution);
    const awaitedContentType = useRef<string | null>(null);

    useNitroEvent<RoomContentLoadedEvent>(CONTENT_LOADED_EVENTS, (event) => {
        if (event.contentType !== awaitedContentType.current) return;

        if (event.type === RoomContentLoadedEvent.RCLE_FAILURE) failedContentTypes.add(event.contentType);

        setContentRefreshKey((key) => key + 1);
    });

    useEffect(() => {
        void contentRefreshKey;

        if (!currentOffer || currentOffer.pricingModel === Offer.PRICING_MODEL_BUNDLE || !roomPreviewer) return;

        const product = currentOffer.product;

        // The previewer is shared with every other catalog layout and with the rest of the
        // client, so whatever is left on it is inherited by the next thing drawn in it.
        const releasePreviewer = () => {
            roomPreviewer.previewAnchor = null;
            roomPreviewer.previewCanvasScale = 1;
        };

        if (!product) {
            releasePreviewer();
            return;
        }

        // A floor, wallpaper or landscape offer previews a surface: the room IS the product,
        // so it keeps its walls and floor and the previewer frames it as it always has.
        const isSurfaceOffer =
            product.productType === ProductTypeEnum.WALL &&
            (product.furnitureData?.specialType === FurniCategory.FLOOR ||
                product.furnitureData?.specialType === FurniCategory.WALL_PAPER ||
                product.furnitureData?.specialType === FurniCategory.LANDSCAPE);

        roomPreviewer.centerWallItems = true;
        roomPreviewer.setAutomaticStateChange(false);
        // The canvas is drawn at the device ratio (see GetPreviewResolution), so the room
        // is magnified by the same ratio to keep the item at one engine pixel per CSS pixel.
        roomPreviewer.previewCanvasScale = resolution;

        if (isSurfaceOffer) {
            roomPreviewer.previewAnchor = null;
            roomPreviewer.updateRoomWallsAndFloorVisibility(true, true);
        } else {
            // Everything else is drawn on its own over the picture: no walls, no floor, and
            // one fixed anchor so the item does not move against the picture behind it.
            // The anchors are measured on the picture in CSS pixels; the engine wants them in canvas pixels.
            const anchor = product.productType === ProductTypeEnum.WALL ? PREVIEW_WALL_ANCHOR : PREVIEW_FLOOR_ANCHOR;

            roomPreviewer.previewAnchor = { x: anchor.x * resolution, y: anchor.y * resolution };
            roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);
        }

        // Adding an item whose bundle is not in memory yet makes the engine draw its
        // placeholder cube on the stage until the download lands. Fetch the bundle first
        // and leave the stage empty meanwhile; the loaded event re-runs this effect.
        // A bundle that failed to download is added anyway, as the engine would.
        const contentType = getPreviewContentType(product);
        const contentLoader = GetRoomContentLoader();

        if (contentType && !contentLoader.getCollection(contentType) && !failedContentTypes.has(contentType)) {
            awaitedContentType.current = contentType;
            roomPreviewer.reset(false);
            contentLoader.downloadAssetSync(contentType);

            return releasePreviewer;
        }

        awaitedContentType.current = null;

        let animateFurnitureState = false;

        const populate = () => {
            switch (product.productType) {
                case ProductTypeEnum.FLOOR: {
                    if (!product.furnitureData) {
                        roomPreviewer.reset(false);
                        return;
                    }

                    const furniData = GetSessionDataManager().getFloorItemData(product.furnitureData.id);
                    const isPurchasableClothing = product.furnitureData.specialType === FurniCategory.FIGURE_PURCHASABLE_SET;

                    if (isPurchasableClothing) {
                        const sessionDataManager = GetSessionDataManager();
                        const avatarRenderManager = GetAvatarRenderManager();
                        const customParams = furniData?.customParams ?? product.furnitureData.customParams ?? '';
                        const customParts = customParams
                            .split(',')
                            .map((value) => value.trim())
                            .filter((value) => /^\d+$/.test(value))
                            .map(Number);
                        const figureSets: number[] = [];

                        for (const part of customParts) {
                            if (!Number.isSafeInteger(part) || part <= 0) continue;

                            if (avatarRenderManager.isValidFigureSetForGender(part, sessionDataManager.gender)) figureSets.push(part);
                        }

                        const figureString = avatarRenderManager.getFigureStringWithFigureIds(sessionDataManager.figure, sessionDataManager.gender, figureSets);

                        roomPreviewer.addAvatarIntoRoom(figureString || sessionDataManager.figure, 0);
                        roomPreviewer.zoomIn();
                    } else {
                        // RoomPreviewer only keys its fast path by class/extra,
                        // so force a transactional refresh when stuff data
                        // changes for the same product.
                        roomPreviewer.reset(true);
                        roomPreviewer.addFurnitureIntoRoom(product.productClassId, new Vector3d(90), previewStuffData, product.extraParam);
                        animateFurnitureState = true;
                    }
                    return;
                }
                case ProductTypeEnum.WALL: {
                    if (!product.furnitureData) {
                        roomPreviewer.reset(false);
                        return;
                    }

                    switch (product.furnitureData.specialType) {
                        case FurniCategory.FLOOR:
                            roomPreviewer.reset(true);
                            roomPreviewer.updateObjectRoom(product.extraParam);
                            return;
                        case FurniCategory.WALL_PAPER:
                            roomPreviewer.reset(true);
                            roomPreviewer.updateObjectRoom(null, product.extraParam);
                            return;
                        case FurniCategory.LANDSCAPE: {
                            roomPreviewer.updateObjectRoom(null, null, product.extraParam);

                            const furniData = GetSessionDataManager().getWallItemDataByName('window_double_default');

                            if (furniData) roomPreviewer.addWallItemIntoRoom(furniData.id, new Vector3d(90), furniData.customParams);
                            else roomPreviewer.reset(false);
                            return;
                        }
                        default:
                            // No updateObjectRoom here: dressing the room would draw walls and a
                            // floor over the picture the stage already is.
                            roomPreviewer.addWallItemIntoRoom(product.productClassId, new Vector3d(90), product.extraParam);
                            animateFurnitureState = true;
                            return;
                    }
                }
                case ProductTypeEnum.ROBOT:
                    roomPreviewer.addAvatarIntoRoom(product.extraParam, 0);
                    roomPreviewer.zoomIn();
                    return;
                case ProductTypeEnum.EFFECT:
                    roomPreviewer.addAvatarIntoRoom(GetSessionDataManager().figure, product.productClassId);
                    roomPreviewer.zoomIn();
                    return;
                default:
                    roomPreviewer.reset(false);
                    return;
            }
        };

        populate();
        roomPreviewer.setAutomaticStateChange(animateFurnitureState);

        return releasePreviewer;
    }, [contentRefreshKey, currentOffer, previewStuffData, roomPreviewer, resolution]);

    if (!currentOffer) return null;

    if (currentOffer.pricingModel === Offer.PRICING_MODEL_BUNDLE) {
        return (
            <Column fit className="bg-muted p-2 rounded" overflow="hidden">
                <AutoGrid fullWidth className="nitro-catalog-layout-bundle-grid" columnCount={4}>
                    {currentOffer.products.length > 0 &&
                        currentOffer.products.map((product, index) => {
                            const iconUrl = GetProductIconUrl(product, currentOffer);

                            return (
                                <LayoutGridItem key={index} itemCount={product.productCount}>
                                    {iconUrl && <img alt="" className="nitro-catalog-grid-offer-icon" draggable={false} src={iconUrl} />}
                                </LayoutGridItem>
                            );
                        })}
                </AutoGrid>
            </Column>
        );
    }

    return <LayoutRoomPreviewerView height={height} resolution={resolution} roomPreviewer={roomPreviewer} />;
};
