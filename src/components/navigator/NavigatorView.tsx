import {
    AddLinkEventTracker,
    ConvertGlobalRoomIdMessageComposer,
    ForwardToSomeRoomMessageComposer,
    GetCategoriesWithUserCountMessageComposer,
    HabboWebTools,
    ILinkEventTracker,
    LegacyExternalInterface,
    NavigatorInitComposer,
    NavigatorSettingsEvent,
    RemoveLinkEventTracker,
    RoomSessionEvent
} from '@olympus/renderer';
import { FC, useEffect, useRef } from 'react';
import { FaCalendarAlt, FaChevronRight, FaHome, FaUsers } from 'react-icons/fa';
import { CreateLinkEvent, LocalizeText, localizeWithFallback, SendMessageComposer, TryVisitRoom } from '../../api';
import navigatorLogo from '../../assets/images/toolbar/icons/rooms.png';
import { NitroCardHeaderView, NitroCardTabsItemView, NitroCardTabsView, NitroCardView, WidgetErrorBoundary } from '../../common';
import {
    askEntryRoom,
    useMessageEvent,
    useNavigatorData,
    useNavigatorRoomInfoPopupStore,
    useNavigatorSearch,
    useNavigatorUiState,
    useNavigatorUiStore,
    useNitroEvent,
    useOfficialRooms
} from '../../hooks';
import { NAVIGATOR_TAB_ICONS } from './navigatorIcons';
import { NavigatorDoorStateView } from './views/NavigatorDoorStateView';
import { NavigatorRoomCreatorView } from './views/NavigatorRoomCreatorView';
import { NavigatorRoomInfoView } from './views/NavigatorRoomInfoView';
import { NavigatorRoomLinkView } from './views/NavigatorRoomLinkView';
import { NavigatorSidebarView } from './views/NavigatorSidebarView';
import { NavigatorRoomSettingsView } from './views/room-settings/NavigatorRoomSettingsView';
import { NavigatorEmptyStateView } from './views/search/NavigatorEmptyStateView';
import { NavigatorRoomInfoPopupView } from './views/search/NavigatorRoomInfoPopupView';
import { NavigatorSearchResultItemView } from './views/search/NavigatorSearchResultItemView';
import { NavigatorSearchResultView } from './views/search/NavigatorSearchResultView';
import { NavigatorSearchView } from './views/search/NavigatorSearchView';

export const NavigatorView: FC<{}> = () => {
    const { topLevelContext, topLevelContexts, navigatorData, navigatorSearches } = useNavigatorData();
    const { searchResult, isFetching } = useNavigatorSearch();
    const { isOfficialTab, entries: officialRooms } = useOfficialRooms();
    const { isVisible, isCreatorOpen, isRoomInfoOpen, isRoomLinkOpen, needsInit, currentTabCode } = useNavigatorUiState();
    const sectionCode = useNavigatorUiStore((state) => state.sectionCode);
    const elementRef = useRef<HTMLDivElement>(null);

    useNitroEvent<RoomSessionEvent>(RoomSessionEvent.CREATED, () => {
        useNavigatorUiStore.getState().hide();
        useNavigatorUiStore.getState().closeCreator();
        useNavigatorRoomInfoPopupStore.getState().hide();
    });

    useMessageEvent<NavigatorSettingsEvent>(NavigatorSettingsEvent, (event) => {
        const parser = event.getParser();
        useNavigatorUiStore.getState().applyServerSettings({
            openSearches: parser.leftPanelHidden,
            windowX: parser.windowX,
            windowY: parser.windowY,
            windowHeight: parser.windowHeight
        });
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;
                const store = useNavigatorUiStore.getState();
                switch (parts[1]) {
                    case 'show':
                        store.show();
                        return;
                    case 'hide':
                    case 'close':
                        store.hide();
                        return;
                    case 'toggle':
                        store.toggle();
                        return;
                    case 'toggle-room-info':
                        store.toggleRoomInfo();
                        return;
                    case 'toggle-room-link':
                        store.toggleRoomLink();
                        return;
                    case 'goto': {
                        if (parts.length <= 2) return;
                        const target = parts.slice(2).join('/');
                        if (target === 'home') {
                            if (navigatorData.homeRoomId <= 0) return;
                            TryVisitRoom(navigatorData.homeRoomId);
                            return;
                        }
                        if (target === 'random_friending_room') {
                            SendMessageComposer(new ForwardToSomeRoomMessageComposer('random_friending_room'));
                            return;
                        }
                        const roomId = Number.parseInt(target, 10);
                        if (!Number.isNaN(roomId) && String(roomId) === target) {
                            if (!navigatorData.settingsReceived) askEntryRoom();
                            TryVisitRoom(roomId);
                            return;
                        }
                        SendMessageComposer(new ConvertGlobalRoomIdMessageComposer(target));
                        return;
                    }
                    case 'create':
                        store.openCreator();
                        return;
                    case 'search':
                        store.setSearch('hotel_view', parts.slice(2).join('/'));
                        store.show();
                        return;
                    case 'tag':
                        store.setSearch('hotel_view', `tag:${parts.slice(2).join('/')}`);
                        store.show();
                        return;
                    case 'tab':
                        if (parts[2]) store.setTab(parts[2]);
                        store.show();
                        return;
                    case 'me':
                        store.setTab('myworld_view');
                        store.show();
                        return;
                }
            },
            eventUrlPrefix: 'navigator/'
        };
        AddLinkEventTracker(linkTracker);
        return () => RemoveLinkEventTracker(linkTracker);
    }, [navigatorData]);

    useEffect(() => {
        if (!searchResult) return;
        if (elementRef.current) elementRef.current.scrollTop = 0;
        useNavigatorRoomInfoPopupStore.getState().hide();
    }, [searchResult]);

    useEffect(() => {
        if (!isVisible || !needsInit) return;
        SendMessageComposer(new NavigatorInitComposer());
        SendMessageComposer(new GetCategoriesWithUserCountMessageComposer());
        useNavigatorUiStore.getState().markInitDone();
    }, [isVisible, needsInit]);

    useEffect(() => {
        LegacyExternalInterface.addCallback(HabboWebTools.OPENROOM, (k: string) => SendMessageComposer(new ConvertGlobalRoomIdMessageComposer(k)));
    }, []);

    useEffect(() => {
        useNavigatorUiStore.getState().hydrateAirPreferences();
    }, []);

    useEffect(() => {
        if (!isVisible) useNavigatorRoomInfoPopupStore.getState().hide();
    }, [isVisible]);

    const navigatorLabel = localizeWithFallback('navigator.title', 'Navigator');
    // LocalizeText echoes the key back when the hotel has no text for it.
    const headerSubtitle = LocalizeText('navigator.header.subtitle');
    const showSubtitle = headerSubtitle && headerSubtitle !== 'navigator.header.subtitle';
    const showPromote = searchResult?.code === 'roomads_view';

    // The sidebar narrows the browse view to one of its blocks; an unknown block shows them all.
    const showOfficialRooms = isOfficialTab && officialRooms.length > 0;
    const allResults = showOfficialRooms ? [] : (searchResult?.results ?? []);
    const visibleResults =
        sectionCode && allResults.some((result) => result.code === sectionCode) ? allResults.filter((result) => result.code === sectionCode) : allResults;

    const onCreateRoom = () => {
        useNavigatorRoomInfoPopupStore.getState().hide();
        useNavigatorUiStore.getState().openCreator();
    };

    const onRandomRoom = () => {
        useNavigatorRoomInfoPopupStore.getState().hide();
        CreateLinkEvent('navigator/goto/random_friending_room');
        useNavigatorUiStore.getState().hide();
    };

    const onPromoteRoom = () => {
        useNavigatorRoomInfoPopupStore.getState().hide();
        CreateLinkEvent('catalog/open/room_event');
    };

    return (
        <>
            {isVisible && (
                <NitroCardView className="nitro-navigator-window min-w-0 min-h-0 w-[560px] h-[640px]" uniqueKey="navigator">
                    <NitroCardHeaderView headerText="" onCloseClick={() => useNavigatorUiStore.getState().hide()}>
                        <div className="nitro-navigator-header-brand">
                            <div className="nitro-navigator-header-icon">
                                <img alt="" className="nitro-navigator-header-logo" draggable={false} src={navigatorLogo} />
                            </div>
                            <div className="nitro-navigator-header-copy">
                                <span className="nitro-navigator-header-title">{navigatorLabel}</span>
                                {showSubtitle && <span className="nitro-navigator-header-subtitle">{headerSubtitle}</span>}
                            </div>
                        </div>
                    </NitroCardHeaderView>
                    <NitroCardTabsView classNames={['nitro-navigator-tabs-shell']}>
                        {topLevelContexts &&
                            topLevelContexts.map((context) => {
                                const TabIcon = NAVIGATOR_TAB_ICONS[context.code] ?? FaHome;
                                const active = currentTabCode ? currentTabCode === context.code : topLevelContext === context;

                                return (
                                    <NitroCardTabsItemView
                                        key={context.code}
                                        isActive={active}
                                        onClick={() => {
                                            useNavigatorRoomInfoPopupStore.getState().hide();
                                            useNavigatorUiStore.getState().setTab(context.code);
                                        }}
                                    >
                                        <span className="nitro-navigator-tab-icon">
                                            <TabIcon />
                                        </span>
                                        <span className="nitro-navigator-tab-label">{LocalizeText('navigator.toplevelview.' + context.code)}</span>
                                    </NitroCardTabsItemView>
                                );
                            })}
                    </NitroCardTabsView>
                    <div className="nitro-navigator-body">
                        <NavigatorSearchView searchResult={searchResult} />
                        <div className="nitro-navigator-stage">
                            <NavigatorSidebarView searches={navigatorSearches || []} />
                            <main
                                ref={elementRef}
                                className={`nitro-navigator-results${isFetching ? ' is-busy' : ''}`}
                                aria-label={navigatorLabel}
                                aria-busy={isFetching}
                            >
                                {showOfficialRooms && (
                                    <section className="nitro-navigator-official" aria-label={LocalizeText('navigator.official.title')}>
                                        <span className="nitro-navigator-sidebar-label">{LocalizeText('navigator.official.title')}</span>
                                        <div className="nitro-navigator-tiles">
                                            {officialRooms.map((entry) => (
                                                <NavigatorSearchResultItemView
                                                    key={entry.guestRoomData.roomId}
                                                    roomData={entry.guestRoomData}
                                                    thumbnail={true}
                                                />
                                            ))}
                                        </div>
                                    </section>
                                )}
                                {visibleResults.map((result, index) => (
                                    <NavigatorSearchResultView
                                        key={result.code || index}
                                        searchResult={result}
                                        parentCode={searchResult.code}
                                        parentFilter={searchResult.data}
                                        forceOpen={visibleResults.length === 1}
                                        canNarrow={allResults.length > 1 && !sectionCode}
                                        isNarrowed={!!sectionCode && visibleResults.length !== allResults.length}
                                    />
                                ))}
                                {searchResult && !showOfficialRooms && allResults.length === 0 && <NavigatorEmptyStateView code={searchResult.code} />}
                            </main>
                        </div>
                        <div className="nitro-navigator-actions">
                            <button type="button" className="nitro-navigator-action nitro-navigator-action-create" onClick={onCreateRoom}>
                                <span className="nitro-navigator-action-icon">
                                    <FaHome />
                                </span>
                                <span className="nitro-navigator-action-copy">
                                    <span className="nitro-navigator-action-title">{LocalizeText('navigator.createroom.create')}</span>
                                    <span className="nitro-navigator-action-subtitle">
                                        {localizeWithFallback('navigator.createroom.subtitle', 'Bring your ideas to life!')}
                                    </span>
                                </span>
                                <FaChevronRight className="nitro-navigator-action-chevron" />
                            </button>
                            {!showPromote && (
                                <button type="button" className="nitro-navigator-action nitro-navigator-action-random" onClick={onRandomRoom}>
                                    <span className="nitro-navigator-action-icon">
                                        <FaUsers />
                                    </span>
                                    <span className="nitro-navigator-action-copy">
                                        <span className="nitro-navigator-action-title">{LocalizeText('navigator.random.room')}</span>
                                        <span className="nitro-navigator-action-subtitle">
                                            {localizeWithFallback('navigator.random.room.subtitle', 'Random room')}
                                        </span>
                                    </span>
                                    <FaChevronRight className="nitro-navigator-action-chevron" />
                                </button>
                            )}
                            {showPromote && (
                                <button type="button" className="nitro-navigator-action nitro-navigator-action-promote" onClick={onPromoteRoom}>
                                    <span className="nitro-navigator-action-icon">
                                        <FaCalendarAlt />
                                    </span>
                                    <span className="nitro-navigator-action-copy">
                                        <span className="nitro-navigator-action-title">{LocalizeText('navigator.promote.room')}</span>
                                        <span className="nitro-navigator-action-subtitle">
                                            {localizeWithFallback('navigator.promote.room.subtitle', 'Put your room in the spotlight')}
                                        </span>
                                    </span>
                                    <FaChevronRight className="nitro-navigator-action-chevron" />
                                </button>
                            )}
                        </div>
                    </div>
                </NitroCardView>
            )}
            {isCreatorOpen && (
                <WidgetErrorBoundary name="NavigatorRoomCreator">
                    <NavigatorRoomCreatorView />
                </WidgetErrorBoundary>
            )}
            <NavigatorRoomInfoPopupView />
            <WidgetErrorBoundary name="NavigatorDoorState">
                <NavigatorDoorStateView />
            </WidgetErrorBoundary>
            {isRoomInfoOpen && (
                <WidgetErrorBoundary name="NavigatorRoomInfo">
                    <NavigatorRoomInfoView onCloseClick={() => useNavigatorUiStore.getState().setRoomInfoOpen(false)} />
                </WidgetErrorBoundary>
            )}
            {isRoomLinkOpen && (
                <WidgetErrorBoundary name="NavigatorRoomLink">
                    <NavigatorRoomLinkView onCloseClick={() => useNavigatorUiStore.getState().setRoomLinkOpen(false)} />
                </WidgetErrorBoundary>
            )}
            <WidgetErrorBoundary name="NavigatorRoomSettings">
                <NavigatorRoomSettingsView />
            </WidgetErrorBoundary>
        </>
    );
};
