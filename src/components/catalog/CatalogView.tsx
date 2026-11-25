import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FaBars, FaCog } from 'react-icons/fa';
import { CatalogType, GetConfigurationValue, LocalizeShortNumber, LocalizeText, SanitizeHtml } from '../../api';
import catalogLogo from '../../assets/images/catalog/catalog-logo.png';
import { LayoutCurrencyIcon, NitroCardContentView, NitroCardHeaderView, NitroCardTabsItemView, NitroCardTabsView, NitroCardView } from '../../common';
import { useCatalogActions, useCatalogData, useCatalogUiState, useHasPermission, usePurse } from '../../hooks';
import { CatalogStudioProvider } from './admin/studio/CatalogStudioProvider';
import { CatalogAdminProvider, useCatalogAdmin } from './CatalogAdminContext';
import { getCatalogHeaderDescription } from './catalogLocalization.helpers';
import { CatalogTabsScroller } from './CatalogTabsScroller';
import { parseCatalogTabLabel, useCatalogWindowWidth } from './useCatalogWindowWidth';
import { CatalogAdminManagerView } from './views/admin/CatalogAdminManagerView';
import { CatalogAdminOfferEditView } from './views/admin/CatalogAdminOfferEditView';
import { CatalogAdminPageEditView } from './views/admin/CatalogAdminPageEditView';
import { CatalogLoadingStateView } from './views/CatalogLoadingStateView';
import { CatalogBuildersClubStatusView } from './views/catalog-header/CatalogBuildersClubStatusView';
import { CatalogIconView } from './views/catalog-icon/CatalogIconView';
import { CatalogGiftView } from './views/gift/CatalogGiftView';
import { CatalogBreadcrumbView } from './views/navigation/CatalogBreadcrumbView';
import { CatalogNavigationView } from './views/navigation/CatalogNavigationView';
import { CatalogSearchView } from './views/page/common/CatalogSearchView';
import { GetCatalogLayout } from './views/page/layout/GetCatalogLayout';
import { MarketplacePostOfferView } from './views/page/layout/marketplace/MarketplacePostOfferView';

const CatalogViewInner: FC<{}> = () => {
    const { rootNode = null, currentPage = null, searchResult = null, isBusy = false, catalogLoadError = null } = useCatalogData();
    const {
        isVisible = false,
        setIsVisible = null,
        navigationHidden = false,
        setNavigationHidden = null,
        activeNodes = [],
        setSearchResult = null,
        currentType = CatalogType.NORMAL
    } = useCatalogUiState();
    const {
        openPageById = null,
        openPageByName = null,
        openPageByOfferId = null,
        activateNode = null,
        openCatalogByType = null,
        toggleCatalogByType = null,
        retryCurrentPage = null
    } = useCatalogActions();
    const catalogAdmin = useCatalogAdmin();
    const adminMode = catalogAdmin?.adminMode ?? false;
    const setAdminMode = catalogAdmin?.setAdminMode ?? (() => {});

    const isMod = useHasPermission('acc_catalogfurni');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { purse = null } = usePurse();
    const displayedCurrencies = GetConfigurationValue<number[]>('system.currency.types', []);
    const activeCatalogNode = activeNodes?.[activeNodes.length - 1] ?? null;
    const buildersClubEnabled = GetConfigurationValue<boolean>('buildersclub.enabled', GetConfigurationValue<boolean>('toolbar.buildersclub.enabled', true));
    // Strip technical suffixes like "(BC)" or "(Hot)" but keep the
    // pageId hint the gameserver appends when the viewer has
    // ACC_CATALOG_IDS - that's a pure-numeric "(6)" trailer.
    const stripSwfTabSuffix = (label: string) => (label || '').replace(/\s*\(\D[^)]*\)\s*$/g, '').trim();
    const getSwfTabLabel = (label: string) => stripSwfTabSuffix(parseCatalogTabLabel(label).name);
    // LocalizeText echoes the key back when the hotel has no text for it, so an
    // unconfigured hotel gets no header copy instead of a raw key.
    const optionalText = (key: string) => {
        const value = LocalizeText(key);

        return value && value !== key ? value : null;
    };
    const headerTitle = LocalizeText('catalog.title');
    const headerSubtitle = optionalText('catalog.header.subtitle');
    const tabsShellRef = useRef<HTMLDivElement>(null);
    const tabsRailRef = useRef<HTMLDivElement>(null);
    // The accent is one thumb that slides under the selected category rather than a
    // fill that jumps from tab to tab. Measured off the rail, so wider labels and the
    // condensed strip are covered too.
    const [tabThumb, setTabThumb] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

    useLayoutEffect(() => {
        const rail = tabsRailRef.current;
        if (!rail) return;

        const place = () => {
            const active = rail.querySelector<HTMLElement>('.nitro-card-tab-item-active:not(.nitro-catalog-admin-tab)');

            if (!active) {
                setTabThumb(null);
                return;
            }

            const next = { left: active.offsetLeft, top: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight };

            setTabThumb((prev) =>
                prev && prev.left === next.left && prev.top === next.top && prev.width === next.width && prev.height === next.height ? prev : next
            );
        };

        place();

        // Only a phone strip overflows, and there it scrolls (CatalogView.css): the chosen category comes back into view.
        const shell = tabsShellRef.current;
        const chosen = rail.querySelector<HTMLElement>('.nitro-card-tab-item-active:not(.nitro-catalog-admin-tab)');

        if (shell && chosen?.scrollIntoView && shell.scrollWidth > shell.clientWidth) chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' });

        if (typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(place);
        observer.observe(rail);

        return () => observer.disconnect();
    }, [isVisible, rootNode, activeCatalogNode?.pageId, adminMode]);

    const visibleRootTabCount = useMemo(() => {
        if (!rootNode?.children?.length) return 0;

        return rootNode.children.filter((child) => {
            if (!child.isVisible) return false;

            return true;
        }).length;
    }, [rootNode]);

    const catalogWindowStyle = useCatalogWindowWidth(
        tabsShellRef,
        isVisible,
        visibleRootTabCount,
        adminMode,
        isMod,
        currentType,
        rootNode?.pageId,
        activeCatalogNode?.pageId
    );

    useEffect(() => {
        const getCatalogTypeFromLink = (type?: string) => {
            switch ((type || '').toLowerCase()) {
                case 'bc':
                case 'builder':
                case 'buildersclub':
                case 'builders_club':
                    return buildersClubEnabled ? CatalogType.BUILDER : CatalogType.NORMAL;
                default:
                    return CatalogType.NORMAL;
            }
        };

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        if (parts.length > 2) {
                            openCatalogByType(getCatalogTypeFromLink(parts[2]));

                            return;
                        }

                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        if (parts.length > 2) {
                            toggleCatalogByType(getCatalogTypeFromLink(parts[2]));

                            return;
                        }

                        setIsVisible((prevValue) => !prevValue);
                        return;
                    case 'open':
                        if (parts.length > 2) {
                            if (parts.length === 4) {
                                switch (parts[2]) {
                                    case 'offerId':
                                        openPageByOfferId(parseInt(parts[3]));
                                        return;
                                }
                            } else {
                                const pageId = Number(parts[2]);

                                if (Number.isInteger(pageId) && pageId > 0) openPageById(pageId);
                                else openPageByName(parts[2]);
                            }
                        } else {
                            setIsVisible(true);
                        }

                        return;
                }
            },
            eventUrlPrefix: 'catalog/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [setIsVisible, openPageById, openPageByOfferId, openPageByName, openCatalogByType, toggleCatalogByType, buildersClubEnabled]);

    return (
        <>
            {isVisible && (
                <NitroCardView
                    classNames={['nitro-catalog-window']}
                    dragStyle={catalogWindowStyle}
                    style={catalogWindowStyle}
                    uniqueKey="catalog"
                >
                    <NitroCardHeaderView
                        className={currentType === CatalogType.BUILDER ? 'builders-club-card-header' : ''}
                        headerText=""
                        onCloseClick={() => setIsVisible(false)}
                    >
                        <div className="nitro-catalog-header-brand">
                            <div className="nitro-catalog-header-icon">
                                <img alt="" className="nitro-catalog-header-logo" draggable={false} src={catalogLogo} />
                            </div>
                            <div className="nitro-catalog-header-copy">
                                <span className="nitro-catalog-header-title">{headerTitle}</span>
                                {headerSubtitle && <span className="nitro-catalog-header-subtitle">{headerSubtitle}</span>}
                            </div>
                        </div>
                        <div className="nitro-catalog-header-search" onMouseDownCapture={(event) => event.stopPropagation()}>
                            <div className="nitro-catalog-search-shell">
                                <CatalogSearchView />
                            </div>
                        </div>
                    </NitroCardHeaderView>
                    <div className="nitro-catalog-mobile-header">
                        {isMod && (
                            <div className="nitro-catalog-mobile-burger">
                                <button className="nitro-catalog-burger-btn" onClick={() => setMobileMenuOpen((value) => !value)}>
                                    <FaBars />
                                </button>
                                {mobileMenuOpen && (
                                    <div className="nitro-catalog-burger-menu">
                                        <button
                                            onClick={() => {
                                                setAdminMode(!adminMode);
                                                setMobileMenuOpen(false);
                                            }}
                                        >
                                            {adminMode ? 'Exit Admin' : 'Admin'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="nitro-catalog-mobile-currency">
                            <div className="nitro-catalog-coin">
                                <span>{LocalizeShortNumber(purse?.credits ?? 0)}</span>
                                <LayoutCurrencyIcon type={-1} />
                            </div>
                            {displayedCurrencies.map((type) => (
                                <div key={type} className="nitro-catalog-coin">
                                    <span>{LocalizeShortNumber(purse?.activityPoints?.get(type) ?? 0)}</span>
                                    <LayoutCurrencyIcon type={type} />
                                </div>
                            ))}
                        </div>
                    </div>
                    <CatalogTabsScroller shellRef={tabsShellRef}>
                        <NitroCardTabsView classNames={['nitro-catalog-tabs-shell']} innerRef={tabsShellRef} justifyContent="start">
                            <div ref={tabsRailRef} className="nitro-catalog-tabs-rail">
                                {tabThumb && (
                                    <span
                                        aria-hidden
                                        className="nitro-catalog-tabs-thumb"
                                        style={{ top: tabThumb.top, width: tabThumb.width, height: tabThumb.height, transform: `translateX(${tabThumb.left}px)` }}
                                    />
                                )}
                                {rootNode &&
                                    rootNode.children.length > 0 &&
                                    rootNode.children.map((child, index) => {
                                        if (!child.isVisible) return null;

                                        // Arcturus appends the page id to staff captions (CatalogPagesListComposer):
                                        // a debugging hint, not a count, so it only shows while editing.
                                        const pageId = parseCatalogTabLabel(child.localization).count;

                                        return (
                                            <NitroCardTabsItemView
                                                key={`${child.pageId}-${child.pageName}-${index}`}
                                                isActive={child.isActive}
                                                title={child.localization}
                                                onClick={() => {
                                                    if (searchResult) setSearchResult(null);

                                                    activateNode(child);
                                                }}
                                            >
                                                <div className="flex items-center gap-2">
                                                    {child.iconId > 0 && (
                                                        <span className="nitro-catalog-tab-icon-well">
                                                            <CatalogIconView icon={child.iconId} className="nitro-catalog-tab-icon" />
                                                        </span>
                                                    )}
                                                    <span className="nitro-catalog-tab-label">{getSwfTabLabel(child.localization)}</span>
                                                    {adminMode && pageId !== null && <span className="nitro-catalog-tab-id">#{pageId}</span>}
                                                </div>
                                            </NitroCardTabsItemView>
                                        );
                                    })}
                                {isMod && (
                                    <NitroCardTabsItemView classNames={['nitro-catalog-admin-tab']} isActive={adminMode} onClick={() => setAdminMode(!adminMode)}>
                                        <FaCog className={`text-[11px] ${adminMode ? 'animate-spin' : ''}`} style={adminMode ? { animationDuration: '3s' } : {}} />
                                    </NitroCardTabsItemView>
                                )}
                            </div>
                        </NitroCardTabsView>
                    </CatalogTabsScroller>
                    <div className={`nitro-catalog-standard-header ${currentType === CatalogType.BUILDER ? 'is-builder' : ''}`}>
                        <div
                            className="nitro-catalog-standard-header-bg"
                            style={currentPage?.localization?.getImage(0) ? { backgroundImage: `url(${currentPage.localization.getImage(0)})` } : undefined}
                        />
                        <div className="nitro-catalog-standard-header-icon">
                            <CatalogIconView icon={activeCatalogNode?.iconId ?? rootNode?.iconId ?? 1} />
                        </div>
                        <div className="nitro-catalog-standard-header-copy">
                            {currentType === CatalogType.BUILDER ? (
                                <CatalogBuildersClubStatusView />
                            ) : (
                                <>
                                    <div className="nitro-catalog-standard-header-title">
                                        {searchResult
                                            ? LocalizeText('catalog.search.header')
                                            : getSwfTabLabel(activeCatalogNode?.localization ?? LocalizeText('catalog.title'))}
                                    </div>
                                    <div
                                        className="nitro-catalog-standard-header-description"
                                        dangerouslySetInnerHTML={{
                                            __html: SanitizeHtml(
                                                searchResult
                                                    ? LocalizeText(
                                                          'catalog.search.results',
                                                          ['count', 'needle'],
                                                          [String(searchResult.offers.length), searchResult.searchValue]
                                                      )
                                                    : getCatalogHeaderDescription(currentPage?.layoutCode, currentPage?.localization)
                                            )
                                        }}
                                    />
                                </>
                            )}
                        </div>
                    </div>
                    <NitroCardContentView classNames={['nitro-catalog-content-shell']}>
                        <div className={`nitro-catalog-stage ${navigationHidden ? 'is-navigation-hidden' : ''}`}>
                            {!navigationHidden && (
                                <div className="nitro-catalog-sidebar">
                                    <div className="nitro-catalog-sidebar-title">
                                        <span>{headerTitle}</span>
                                    </div>
                                    <div className="nitro-catalog-navigation-shell">
                                        {activeNodes && activeNodes.length > 0 && <CatalogNavigationView node={activeNodes[0]} catalogType={currentType} />}
                                    </div>
                                </div>
                            )}
                            <div aria-busy={isBusy} className="nitro-catalog-layout-shell">
                                <div className="nitro-catalog-layout-header-shell">
                                    <CatalogBreadcrumbView />
                                    <div className="nitro-catalog-layout-hero">
                                        {!!currentPage?.localization?.getImage(0) && <img alt="" src={currentPage.localization.getImage(0)} />}
                                    </div>
                                </div>
                                <div className="nitro-catalog-layout-container">{GetCatalogLayout(currentPage, () => setNavigationHidden(true))}</div>
                            </div>
                        </div>
                    </NitroCardContentView>
                    {(isBusy || catalogLoadError) && <CatalogLoadingStateView error={catalogLoadError} onRetry={retryCurrentPage} />}
                </NitroCardView>
            )}
            <CatalogAdminManagerView />
            <CatalogAdminPageEditView />
            <CatalogAdminOfferEditView />
            <CatalogGiftView />
            <MarketplacePostOfferView />
        </>
    );
};

export const CatalogView: FC<{}> = () => {
    const { catalogLocalizationVersion = 0 } = useCatalogData();
    const { isVisible = false } = useCatalogUiState();

    const isCatalogAdmin = useHasPermission('acc_catalogfurni');

    // Opening a studio session is expensive on the server: it loads every
    // catalog item with FOR UPDATE and every items_base id, on the thread
    // serving this client. Tying it to authentication meant every staff login
    // stalled the hotel view — no room list, no catalog — until it finished.
    // The session is only needed once the catalog is actually open.
    return (
        <CatalogStudioProvider active={isCatalogAdmin && isVisible}>
            <CatalogAdminProvider>
                <div className="hidden" data-catalog-localization-version={catalogLocalizationVersion} />
                <CatalogViewInner />
            </CatalogAdminProvider>
        </CatalogStudioProvider>
    );
};
