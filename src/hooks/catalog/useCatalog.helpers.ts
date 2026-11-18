import { NodeData, RoomControllerLevel, RoomObjectCategory, RoomObjectType } from '@olympus/renderer';
import { BuilderFurniPlaceableStatus, CatalogNode, CatalogPage, CatalogType, ICatalogNode, ICatalogPage, IPurchasableOffer } from '../../api';

/**
 * Pure helpers extracted from `useCatalog.ts`. Each function takes the
 * relevant pieces of state as inputs (instead of closing over them via
 * useCallback) so it can be unit-tested without rendering a React tree.
 *
 * Keep these dependency-free at the React layer: no `useState`, no
 * refs, no `vi.fn`-able side effects beyond what the renderer SDK
 * already exposes (`GetRoomEngine`, etc., which the call sites guard).
 */

/**
 * The catalog has two top-level "types" — the regular catalog and the
 * Builders Club catalog. Anything else maps to NORMAL. Centralising
 * the coercion in one place keeps the switch from drifting between
 * call sites and the message-event handlers.
 */
export const normalizeCatalogType = (type?: string): string => {
    if (type === CatalogType.BUILDER) return CatalogType.BUILDER;

    return CatalogType.NORMAL;
};

export interface CatalogIndexRequestCoordinator {
    request: (catalogType: string) => boolean;
    complete: (catalogType: string) => void;
    reset: () => void;
}

export interface CatalogIndexPrewarmState {
    authenticated: boolean;
    visible: boolean;
    hasIndex: boolean;
    catalogType: string;
}

export interface CatalogIndexPrewarmController {
    update: (state: CatalogIndexPrewarmState) => void;
}

export const createCatalogIndexRequestCoordinator = (
    send: (catalogType: string) => void,
    timeoutMs: number = 10_000,
    now: () => number = Date.now
): CatalogIndexRequestCoordinator => {
    const requestedAt = new Map<string, number>();

    return {
        request: (catalogType) => {
            const requested = requestedAt.get(catalogType);
            const currentTime = now();

            if (requested !== undefined && currentTime - requested < timeoutMs) return false;

            requestedAt.set(catalogType, currentTime);
            send(catalogType);

            return true;
        },
        complete: (catalogType) => requestedAt.delete(catalogType),
        reset: () => requestedAt.clear()
    };
};

export const createCatalogIndexPrewarmController = (request: (catalogType: string) => void): CatalogIndexPrewarmController => {
    let previous: CatalogIndexPrewarmState = {
        authenticated: false,
        visible: false,
        hasIndex: false,
        catalogType: CatalogType.NORMAL
    };

    return {
        update: (state) => {
            if (state.authenticated) {
                const authenticatedNow = !previous.authenticated;
                const openedNow = state.visible && !previous.visible;
                const switchedVisibleCatalog = state.visible && state.catalogType !== previous.catalogType;

                // Opening the catalog is a request the user is waiting on, so it
                // goes out immediately. The login prewarm is not: it lands in the
                // middle of authentication and room entry, and the index packet is
                // large enough — 1700 pages and ~49k offer ids on a full hotel —
                // that parsing it there is felt as a freeze. Wait for an idle
                // moment instead; the catalog is still warm by the time it opens.
                if (openedNow || switchedVisibleCatalog) request(state.catalogType);
                else if (authenticatedNow) scheduleWhenIdle(() => request(state.catalogType));
            }

            previous = state;
        }
    };
};

/** requestIdleCallback where available, a short timeout everywhere else. */
const scheduleWhenIdle = (run: () => void): void => {
    const idle = (globalThis as { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }).requestIdleCallback;

    if (typeof idle === 'function') idle(run, { timeout: 5000 });
    else setTimeout(run, 1000);
};

export const restoreCatalogActivePath = (rootNode: ICatalogNode, activePageId: number): ICatalogNode[] => {
    const target = findNodeById(activePageId, rootNode, rootNode);
    if (!target) return [];

    const path: ICatalogNode[] = [];
    let node: ICatalogNode | null = target;

    while (node && node !== rootNode) {
        path.unshift(node);
        node = node.parent;
    }

    for (const activeNode of path) {
        activeNode.activate();
        activeNode.open();
    }

    return path;
};

export const isCurrentCatalogPageResponse = (requestedPageId: number, responsePageId: number): boolean => requestedPageId === responsePageId;

// Built from the gamedata directory, not from furnidata.url: that one names a file
// with a cache-busting query, so appending to it re-fetched the whole FurnitureData.json
// on every catalog open.
export const getImportedFurnidataUrl = (gamedataUrl: string | null | undefined): string | null => {
    if (!gamedataUrl) return null;

    const base = gamedataUrl.trim().replace(/\/+$/, '');

    return base.length ? `${base}/custom/imported.jsonc` : null;
};


export interface CatalogPageRequestCorrelation {
    request: (pageId: number, onTimeout?: (pageId: number) => void, timeoutMs?: number) => void;
    reset: () => void;
    matches: (responsePageId: number) => boolean;
    complete: (responsePageId: number) => boolean;
    isPending: () => boolean;
}

export const createCatalogPageRequestCorrelation = (): CatalogPageRequestCorrelation => {
    let requestedPageId = -1;
    let timeout: ReturnType<typeof setTimeout> | null = null;

    const clearRequest = () => {
        if (timeout) clearTimeout(timeout);

        timeout = null;
        requestedPageId = -1;
    };

    return {
        request: (pageId, onTimeout, timeoutMs = 10000) => {
            clearRequest();
            requestedPageId = pageId;

            if (onTimeout) {
                timeout = setTimeout(() => {
                    const expiredPageId = requestedPageId;

                    clearRequest();
                    onTimeout(expiredPageId);
                }, timeoutMs);
            }
        },
        reset: clearRequest,
        matches: (responsePageId) => isCurrentCatalogPageResponse(requestedPageId, responsePageId),
        complete: (responsePageId) => {
            if (!isCurrentCatalogPageResponse(requestedPageId, responsePageId)) return false;

            clearRequest();

            return true;
        },
        isPending: () => requestedPageId > -1
    };
};

// Arcturus counts the packets of one kind over a window of up to two seconds and silently drops the 12th
// (GameMessageRateLimit), so a screenful of search results asked at once left most tiles without a price.
export const LAZY_OFFER_REQUESTS_PER_WINDOW = 10;
export const LAZY_OFFER_REQUEST_WINDOW_MS = 2000;
export const LAZY_OFFER_RETRY_AFTER_MS = 5000;

export interface LazyOfferRequestQueue {
    request: (offerId: number, send: () => void, first?: boolean) => void;
    keepOnly: (offerIds: Set<number>) => void;
    reset: () => void;
}

export const createLazyOfferRequestQueue = (): LazyOfferRequestQueue => {
    const queued = new Map<number, () => void>();
    const sentAt = new Map<number, number>();
    let windowSends: number[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;

    const clearTimer = () => {
        if (timer) clearTimeout(timer);

        timer = null;
    };

    const drain = () => {
        clearTimer();

        const now = Date.now();

        windowSends = windowSends.filter((time) => now - time < LAZY_OFFER_REQUEST_WINDOW_MS);

        for (const [offerId, send] of queued) {
            if (windowSends.length >= LAZY_OFFER_REQUESTS_PER_WINDOW) break;

            queued.delete(offerId);
            windowSends.push(now);
            sentAt.set(offerId, now);
            send();
        }

        if (queued.size) timer = setTimeout(drain, windowSends[0] + LAZY_OFFER_REQUEST_WINDOW_MS - now);
    };

    return {
        request: (offerId, send, first = false) => {
            const lastSent = sentAt.get(offerId);

            if (lastSent !== undefined && Date.now() - lastSent < LAZY_OFFER_RETRY_AFTER_MS) return;

            if (first) {
                const others = [...queued].filter(([queuedId]) => queuedId !== offerId);

                queued.clear();
                queued.set(offerId, send);
                for (const [queuedId, queuedSend] of others) queued.set(queuedId, queuedSend);
            } else if (!queued.has(offerId)) {
                queued.set(offerId, send);
            }

            drain();
        },
        keepOnly: (offerIds) => {
            for (const offerId of [...queued.keys()]) {
                if (!offerIds.has(offerId)) queued.delete(offerId);
            }

            if (!queued.size) clearTimer();
        },
        // The window is the server's: forgetting it here would let the next burst overrun it.
        reset: () => {
            clearTimer();
            queued.clear();
            sentAt.clear();
        }
    };
};

/**
 * Build the canonical product-key list for a purchasable offer. Used
 * by the resolved-offer cache so the same offer can be looked up by
 * either `productType:id:classId` or `productType:class:className`.
 */
export const getOfferProductKeys = (offer: IPurchasableOffer | null | undefined): string[] => {
    const keys: string[] = [];
    const product = offer?.product;

    if (!product) return keys;

    if (product.productType && product.productClassId >= 0) {
        keys.push(`${product.productType}:id:${product.productClassId}`);
    }

    if (product.productType && product.furnitureData?.className?.length) {
        keys.push(`${product.productType}:class:${product.furnitureData.className}`);
    }

    return keys;
};

export const sharesCatalogProduct = (a: IPurchasableOffer | null | undefined, b: IPurchasableOffer | null | undefined): boolean => {
    const keys = getOfferProductKeys(a);

    return getOfferProductKeys(b).some((key) => keys.includes(key));
};

// Furnidata lets several furni share one offer id (easter11_grasspatch and the 22 easter_c17_* all sell as 14617),
// so a search result is told apart from its neighbours by the product it sells.
export const getCatalogOfferKey = (offer: IPurchasableOffer): string =>
    `${offer.offerId}:${offer.product?.productType ?? ''}:${offer.product?.productClassId ?? ''}`;

export const isSameCatalogOffer = (a: IPurchasableOffer | null | undefined, b: IPurchasableOffer | null | undefined): boolean =>
    !!a && !!b && getCatalogOfferKey(a) === getCatalogOfferKey(b);

export const getCatalogOfferKeys = (offers: IPurchasableOffer[]): string[] => {
    const seen = new Map<string, number>();

    return offers.map((offer) => {
        const key = getCatalogOfferKey(offer);
        const count = seen.get(key) ?? 0;

        seen.set(key, count + 1);

        return count ? `${key}#${count}` : key;
    });
};

/**
 * Depth-first search by pageId. The root is excluded so callers never
 * select the synthetic "root" node by mistake. Recursive but bounded
 * by the tree the server sends (typically 3-4 levels deep).
 */
export const findNodeById = (id: number, node: ICatalogNode | null, rootNode: ICatalogNode | null): ICatalogNode | null => {
    if (!node) return null;
    if (node.pageId === id && node !== rootNode) return node;

    for (const child of node.children) {
        const found = findNodeById(id, child, rootNode);

        if (found) return found;
    }

    return null;
};

/**
 * Depth-first search by pageName. Same exclusion of the root as
 * `findNodeById`.
 */
export const findNodeByName = (name: string, node: ICatalogNode | null, rootNode: ICatalogNode | null): ICatalogNode | null => {
    if (!node) return null;
    if (node.pageName === name && node !== rootNode) return node;

    for (const child of node.children) {
        const found = findNodeByName(name, child, rootNode);

        if (found) return found;
    }

    return null;
};

/**
 * Lookup the list of catalog nodes a given offer appears under. When
 * `onlyVisible` is true the helper falls back to the full list if the
 * filtered subset is empty — matches the original behavior in
 * `getNodesByOfferId(offerId, true)`.
 */
export const getNodesByOfferIdFromMap = (
    offerId: number,
    offersToNodes: Map<number, ICatalogNode[]> | null | undefined,
    onlyVisible: boolean = false
): ICatalogNode[] | null => {
    if (!offersToNodes || !offersToNodes.size) return null;

    if (onlyVisible) {
        const offers = offersToNodes.get(offerId);
        const visible: ICatalogNode[] = [];

        if (offers && offers.length) {
            for (const offer of offers) {
                if (offer.isVisible) visible.push(offer);
            }
        }

        if (visible.length) return visible;
    }

    return offersToNodes.get(offerId) ?? null;
};

/**
 * Turn the server-side NodeData tree into a CatalogNode tree paired
 * with an offerId → nodes index map. Pure (besides the `new
 * CatalogNode` construction).
 *
 * Original lived inline inside the `CatalogPagesListEvent` handler;
 * extracted so the reducer is testable without rendering the hook.
 */
// Arcturus numbers an offer by its catalog row, while furnidata and the page index (offersToNodes) use the offer_id
// column, and the two collide: a page is looked up by the furni's furnidata offer id, never by the offer's own id.
export const getFurnidataOfferId = (offer: IPurchasableOffer | null | undefined): number => {
    const furnitureData = offer?.product?.furnitureData;

    if (!furnitureData) return offer?.offerId ?? -1;

    return furnitureData.rentOfferId > -1 ? furnitureData.rentOfferId : (furnitureData.purchaseOfferId ?? -1);
};

const sellsFurnidataOfferId = (offer: IPurchasableOffer, offerId: number): boolean =>
    (offer.products ?? []).some((product) => {
        const furnitureData = product?.furnitureData;

        return !!furnitureData && (furnitureData.purchaseOfferId === offerId || furnitureData.rentOfferId === offerId);
    });

// A link names a furni by its furnidata offer id and Arcturus hands it back with the page, whose offers are numbered
// by catalog row instead: the tile is found by the furni it sells, sold on its own before sold inside a bundle.
export const findPageOfferByFurnidataOfferId = (offers: IPurchasableOffer[] | null | undefined, offerId: number): IPurchasableOffer | null => {
    if (!offers || offerId < 0) return null;

    const matches = offers.filter((offer) => sellsFurnidataOfferId(offer, offerId));

    return matches.find((offer) => offer.products.length === 1) ?? matches[0] ?? null;
};

/**
 * The catalog page a purchase of this offer names: the offer's own page, or -1 for a search answer, which has none -
 * Arcturus then finds the catalog row by the offer id. The page on screen is not it: the server refuses an offer
 * that is not on the page named.
 */
export const getOfferPurchasePageId = (offer: IPurchasableOffer | null | undefined): number => Math.max(offer?.page?.pageId ?? -1, -1);

/** A gift has no such shortcut in Arcturus: it must name a page that sells the furni. */
export const getOfferGiftPageId = (offer: IPurchasableOffer | null | undefined, offersToNodes: Map<number, ICatalogNode[]> | null | undefined): number => {
    const pageId = getOfferPurchasePageId(offer);

    if (pageId >= 0) return pageId;

    const nodes = getNodesByOfferIdFromMap(getFurnidataOfferId(offer), offersToNodes, true);

    return nodes?.length ? nodes[0].pageId : -1;
};

export const buildCatalogNodeTree = (root: NodeData): { rootNode: ICatalogNode; offersToNodes: Map<number, ICatalogNode[]> } => {
    const offersToNodes: Map<number, ICatalogNode[]> = new Map();

    const walk = (node: NodeData, depth: number, parent: ICatalogNode | null): ICatalogNode => {
        const catalogNode = new CatalogNode(node, depth, parent) as ICatalogNode;

        for (const offerId of catalogNode.offerIds) {
            const existing = offersToNodes.get(offerId);

            if (existing) existing.push(catalogNode);
            else offersToNodes.set(offerId, [catalogNode]);
        }

        for (const child of node.children) catalogNode.addChild(walk(child, depth + 1, catalogNode));

        return catalogNode;
    };

    return { rootNode: walk(root, 0, null), offersToNodes };
};

/**
 * Pure-input version of the placement-status decision. The original
 * `getBuilderFurniPlaceableStatus` closes over a handful of state
 * slices + reads `GetRoomSession()` / `GetRoomEngine()` /
 * `GetSessionDataManager()` directly. Pulling those reads up to the
 * call site (the hook still does them) makes the rest of the
 * decision tree testable in isolation.
 *
 * `roomSession` may be null (user is in the hotel view, not a room).
 * `usersInRoomMinusSelf` is the number of non-moderator, non-self
 * users sharing the room — only consulted when `secondsLeft <= 0`,
 * because the limit-reached / not-in-room paths short-circuit first.
 */
export interface BuilderPlacementStatusInput {
    offer: IPurchasableOffer | null | undefined;
    roomSession: { isGuildRoom: boolean; isRoomOwner: boolean; controllerLevel: number } | null;
    secondsLeft: number;
    furniCount: number;
    furniLimit: number;
    builderPlacementAllowedInCurrentRoom: boolean;
    builderPlacementBlockedByVisitors: boolean;
    /** Count of non-moderator, non-self users in the room. Only consulted when `secondsLeft <= 0`. */
    visitorCount?: number;
}

export const resolveBuilderFurniPlaceableStatus = (input: BuilderPlacementStatusInput): BuilderFurniPlaceableStatus => {
    const {
        offer,
        roomSession,
        secondsLeft,
        furniCount,
        furniLimit,
        builderPlacementAllowedInCurrentRoom,
        builderPlacementBlockedByVisitors,
        visitorCount = 0
    } = input;

    if (!offer) return BuilderFurniPlaceableStatus.MISSING_OFFER;

    if (!roomSession) return BuilderFurniPlaceableStatus.NOT_IN_ROOM;

    const canUseGuildAdminFallback = roomSession.isGuildRoom && roomSession.controllerLevel >= RoomControllerLevel.GUILD_ADMIN && secondsLeft > 0;

    const usesSharedPlacementPool = !roomSession.isRoomOwner && (builderPlacementAllowedInCurrentRoom || canUseGuildAdminFallback);

    if (!roomSession.isRoomOwner && !builderPlacementAllowedInCurrentRoom && !canUseGuildAdminFallback) {
        return BuilderFurniPlaceableStatus.NOT_GROUP_ADMIN;
    }

    if (!usesSharedPlacementPool && (furniCount < 0 || furniCount >= furniLimit)) {
        return BuilderFurniPlaceableStatus.FURNI_LIMIT_REACHED;
    }

    if (secondsLeft <= 0 && builderPlacementBlockedByVisitors) {
        return BuilderFurniPlaceableStatus.VISITORS_IN_ROOM;
    }

    if (secondsLeft <= 0 && visitorCount > 0) {
        return BuilderFurniPlaceableStatus.VISITORS_IN_ROOM;
    }

    return BuilderFurniPlaceableStatus.OKAY;
};

export const replaceCatalogPageOffers = (page: ICatalogPage, offers: IPurchasableOffer[]): CatalogPage => {
    return new CatalogPage(page.pageId, page.layoutCode, page.localization, offers, page.acceptSeasonCurrencyAsCredits, page.mode);
};

// Re-exports for the legacy categories so the call site in useCatalog
// doesn't need to know whether the constant comes from the renderer
// SDK enum or our own copy.
export { RoomControllerLevel, RoomObjectCategory, RoomObjectType };
