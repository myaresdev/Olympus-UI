export const CATALOG_GRID_VIRTUALIZATION_THRESHOLD = 90;

export const shouldVirtualizeCatalogOffers = (offerCount: number, adminMode: boolean): boolean =>
    !adminMode && offerCount > CATALOG_GRID_VIRTUALIZATION_THRESHOLD;

type VerticalEdges = { top: number; bottom: number };

export const getScrollTopRevealingTile = (scrollTop: number, viewport: VerticalEdges, tile: VerticalEdges): number => {
    if (tile.top < viewport.top) return scrollTop - (viewport.top - tile.top);
    if (tile.bottom > viewport.bottom) return scrollTop + (tile.bottom - viewport.bottom);

    return scrollTop;
};
