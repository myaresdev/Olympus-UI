import {
    AddLinkEventTracker,
    BadgePointLimitsEvent,
    GetLocalizationManager,
    GetRoomEngine,
    ILinkEventTracker,
    IRoomSession,
    RemoveLinkEventTracker,
    RoomEngineObjectEvent,
    RoomEngineObjectPlacedEvent,
    RoomPreviewer,
    RoomSessionEvent
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { IconType } from 'react-icons';
import { FaCouch, FaCube, FaPaw, FaRobot, FaStar } from 'react-icons/fa';
import { filterFurnitureGroupItems, FURNI_MAIN_FILTER, FURNI_TYPE_ANY, isObjectMoverRequested, LocalizeBadgeName, LocalizeText, setObjectMoverRequested, UnseenItemCategory } from '../../api';
import previewBackdrop from '../../assets/images/catalog/preview-backdrop.webp';
import inventoryLogo from '../../assets/images/toolbar/icons/inventory.png';
import { NitroCardHeaderView, NitroCardTabsItemView, NitroCardTabsView, NitroCardView } from '../../common';
import {
    useInventoryBadges,
    useInventoryFurni,
    useInventoryPrefixes,
    useInventoryTrade,
    useWiredTrading,
    useInventoryUnseenTracker,
    useMessageEvent,
    useNitroEvent
} from '../../hooks';
import { InventoryBadgeView } from './views/badge/InventoryBadgeView';
import { InventoryBotView } from './views/bot/InventoryBotView';
import { InventoryFurnitureView } from './views/furniture/InventoryFurnitureView';
import { InventoryTradeView } from './views/furniture/InventoryTradeView';
import { InventoryWiredTradeView } from './views/furniture/InventoryWiredTradeView';
import { BADGE_MAIN_ACHIEVEMENTS, BADGE_MAIN_ALL, BADGE_MAIN_NORMAL, InventoryCategoryFilterView } from './views/InventoryCategoryFilterView';
import { InventoryPetView } from './views/pet/InventoryPetView';
import { InventoryPrefixView } from './views/prefix/InventoryPrefixView';

const TAB_FURNITURE: string = 'inventory.furni';
const TAB_BOTS: string = 'inventory.bots';
const TAB_PETS: string = 'inventory.furni.tab.pets';
const TAB_BADGES: string = 'inventory.badges';
const TAB_PREFIXES: string = 'inventory.prefixes';
const TABS = [TAB_FURNITURE, TAB_PETS, TAB_BADGES, TAB_PREFIXES, TAB_BOTS];
const TAB_ICONS: Record<string, IconType> = {
    [TAB_FURNITURE]: FaCouch,
    [TAB_PETS]: FaPaw,
    [TAB_BADGES]: FaStar,
    [TAB_PREFIXES]: FaCube,
    [TAB_BOTS]: FaRobot
};

const TAB_BY_CODE: Record<string, string> = {
    furni: TAB_FURNITURE,
    furniture: TAB_FURNITURE,
    pets: TAB_PETS,
    badges: TAB_BADGES,
    prefixes: TAB_PREFIXES,
    bots: TAB_BOTS
};
const UNSEEN_CATEGORIES = [UnseenItemCategory.FURNI, UnseenItemCategory.PET, UnseenItemCategory.BADGE, UnseenItemCategory.PREFIX, UnseenItemCategory.BOT];

export const InventoryView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [currentTab, setCurrentTab] = useState<string>(TABS[0]);
    const [roomSession, setRoomSession] = useState<IRoomSession>(null);
    const [roomPreviewer, setRoomPreviewer] = useState<RoomPreviewer>(null);
    const [searchValue, setSearchValue] = useState('');
    const [mainFilter, setMainFilter] = useState<string>(FURNI_MAIN_FILTER.ALL);
    const [typeFilter, setTypeFilter] = useState<string>(FURNI_TYPE_ANY);
    const { isTrading = false, stopTrading = null } = useInventoryTrade();
    const { isOpen: isWiredTrading = false } = useWiredTrading();
    const { getCount = null } = useInventoryUnseenTracker();
    const { groupItems = [] } = useInventoryFurni();
    const { badgeCodes = [] } = useInventoryBadges();

    useEffect(() => {
        setSearchValue('');
        setMainFilter(currentTab === TAB_BADGES ? BADGE_MAIN_ALL : FURNI_MAIN_FILTER.ALL);
        setTypeFilter(FURNI_TYPE_ANY);
    }, [currentTab]);

    useEffect(() => {
        setTypeFilter(FURNI_TYPE_ANY);
    }, [mainFilter]);

    const filteredGroupItems = useMemo(() => filterFurnitureGroupItems(groupItems, searchValue, mainFilter, typeFilter), [groupItems, searchValue, mainFilter, typeFilter]);

    const filteredBadgeCodes = useMemo(() => {
        const comparison = searchValue.toLocaleLowerCase().replace(' ', '');

        const achievementBadges = badgeCodes.filter((badge) => badge.startsWith('ACH_'));
        const numberMap: { [key: string]: number } = {};

        achievementBadges.forEach((badge) => {
            const name = badge.split(/[\d]+/)[0];
            const number = Number(badge.replace(name, ''));

            if (numberMap[name] === undefined || number > numberMap[name]) numberMap[name] = number;
        });

        let deduped = Object.keys(numberMap)
            .map((name) => `${name}${numberMap[name]}`)
            .concat(badgeCodes.filter((badge) => !badge.startsWith('ACH_')));

        if (mainFilter === BADGE_MAIN_NORMAL) deduped = deduped.filter((code) => !code.startsWith('ACH_'));
        if (mainFilter === BADGE_MAIN_ACHIEVEMENTS) deduped = deduped.filter((code) => code.startsWith('ACH_'));

        return deduped.filter((badgeCode) => LocalizeBadgeName(badgeCode).toLocaleLowerCase().includes(comparison));
    }, [badgeCodes, searchValue, mainFilter]);

    const onClose = () => {
        if (isTrading) stopTrading();

        setIsVisible(false);
    };

    useNitroEvent<RoomEngineObjectPlacedEvent>(RoomEngineObjectEvent.PLACED, (event) => {
        if (!isObjectMoverRequested()) return;

        setObjectMoverRequested(false);

        if (!event.placedInRoom) setIsVisible(true);
    });

    useNitroEvent<RoomSessionEvent>([RoomSessionEvent.CREATED, RoomSessionEvent.ENDED], (event) => {
        switch (event.type) {
            case RoomSessionEvent.CREATED:
                setRoomSession(event.session);
                return;
            case RoomSessionEvent.ENDED:
                setRoomSession(null);
                setIsVisible(false);
                return;
        }
    });

    useMessageEvent<BadgePointLimitsEvent>(BadgePointLimitsEvent, (event) => {
        const parser = event.getParser();

        for (const data of parser.data) GetLocalizationManager().setBadgePointLimit(data.badgeId, data.limit);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        if (parts[2] && TAB_BY_CODE[parts[2]]) setCurrentTab(TAB_BY_CODE[parts[2]]);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        if (parts[2] && TAB_BY_CODE[parts[2]]) setCurrentTab(TAB_BY_CODE[parts[2]]);
                        return;
                }
            },
            eventUrlPrefix: 'inventory/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        const previewer = new RoomPreviewer(GetRoomEngine(), ++RoomPreviewer.PREVIEW_COUNTER);

        // Same stage as the catalog: a colour makes the previewer lay an opaque sprite
        // under the room, so the box could only ever be black. The picture has to be in
        // the canvas rather than behind it - a furni layer with ink=ADD adds its pixels to
        // what is behind it, and over nothing its black plate comes out opaque.
        previewer.backgroundColor = null;
        previewer.backgroundImageUrl = previewBackdrop;

        setRoomPreviewer(previewer);

        return () => {
            setRoomPreviewer((prevValue) => {
                prevValue.dispose();

                return null;
            });
        };
    }, []);

    useEffect(() => {
        // A wired contract opens its negotiation without anyone asking for the inventory, so the
        // window has to show itself the same way a trade does. Only on the way in: closing the
        // window mid-trade sends the close composer and the trade stays open until the server
        // answers, so a rule keyed on visibility reopened the window the same frame.
        if (isTrading || isWiredTrading) setIsVisible(true);
    }, [isTrading, isWiredTrading]);

    if (!isVisible) return null;

    // LocalizeText echoes the key back when the hotel has no text for it.
    const headerSubtitle = LocalizeText('inventory.header.subtitle');
    const showSubtitle = headerSubtitle && headerSubtitle !== 'inventory.header.subtitle';
    const showFilter = !isTrading && (currentTab === TAB_FURNITURE || currentTab === TAB_BADGES);

    return (
        <NitroCardView
            className="nitro-inventory-window min-w-0 min-h-0 w-[760px] h-[580px]"
            uniqueKey="inventory"
        >
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <div className="nitro-inventory-header-brand">
                    <div className="nitro-inventory-header-icon">
                        <img alt="" className="nitro-inventory-header-logo" draggable={false} src={inventoryLogo} />
                    </div>
                    <div className="nitro-inventory-header-copy">
                        <span className="nitro-inventory-header-title">{LocalizeText('inventory.title')}</span>
                        {showSubtitle && <span className="nitro-inventory-header-subtitle">{headerSubtitle}</span>}
                    </div>
                </div>
            </NitroCardHeaderView>
            {!isTrading && !isWiredTrading && (
                <>
                    <NitroCardTabsView classNames={['nitro-inventory-tabs-shell']}>
                        {TABS.map((name, index) => {
                            const TabIcon = TAB_ICONS[name];

                            return (
                                <NitroCardTabsItemView
                                    key={index}
                                    count={getCount(UNSEEN_CATEGORIES[index])}
                                    isActive={currentTab === name}
                                    onClick={(event) => setCurrentTab(name)}
                                >
                                    <span className="nitro-inventory-tab-icon">
                                        <TabIcon />
                                    </span>
                                    <span className="nitro-inventory-tab-label">{LocalizeText(name)}</span>
                                </NitroCardTabsItemView>
                            );
                        })}
                    </NitroCardTabsView>
                    <div className="nitro-inventory-body flex flex-col overflow-hidden p-2 h-full gap-2">
                        {showFilter && (
                            <InventoryCategoryFilterView
                                currentTab={currentTab}
                                mainFilter={mainFilter}
                                typeFilter={typeFilter}
                                searchValue={searchValue}
                                onMainFilterChange={setMainFilter}
                                onTypeFilterChange={setTypeFilter}
                                onSearchChange={setSearchValue}
                            />
                        )}
                        <div className="flex-1 overflow-hidden">
                            {currentTab === TAB_FURNITURE && (
                                <InventoryFurnitureView filteredGroupItems={filteredGroupItems} roomPreviewer={roomPreviewer} roomSession={roomSession} />
                            )}
                            {currentTab === TAB_PETS && <InventoryPetView roomPreviewer={roomPreviewer} roomSession={roomSession} />}
                            {currentTab === TAB_BADGES && <InventoryBadgeView filteredBadgeCodes={filteredBadgeCodes} />}
                            {currentTab === TAB_PREFIXES && <InventoryPrefixView />}
                            {currentTab === TAB_BOTS && <InventoryBotView roomPreviewer={roomPreviewer} roomSession={roomSession} />}
                        </div>
                    </div>
                </>
            )}
            {isTrading && (
                <div className="nitro-inventory-body flex flex-col overflow-hidden p-2 h-full">
                    <InventoryTradeView cancelTrade={stopTrading} />
                </div>
            )}
            {!isTrading && isWiredTrading && (
                <div className="nitro-inventory-body flex flex-col overflow-hidden p-2 h-full">
                    <InventoryWiredTradeView />
                </div>
            )}
        </NitroCardView>
    );
};
