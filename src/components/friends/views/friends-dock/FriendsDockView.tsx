import { FindNewFriendsMessageComposer, HabboSearchComposer, HabboSearchResultData, HabboSearchResultEvent, RemoveFriendComposer, RoomEngineObjectEvent, RoomObjectCategory, RoomSessionEvent, SendRoomInviteComposer } from '@olympus/renderer';
import { AnimatePresence, motion } from 'framer-motion';
import { FC, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaChevronDown, FaChevronRight, FaChevronUp, FaCog, FaHome, FaPlus, FaRegCommentDots, FaSearch, FaUserPlus, FaUsers } from 'react-icons/fa';
import { CreateLinkEvent, GetRoomSession, GetSessionDataManager, GetUserProfile, MessengerFriend, OpenMessengerChat, SendMessageComposer } from '../../../../api';
import { LayoutAvatarImageView, LayoutRoomThumbnailView } from '../../../../common';
import { useFriendsActions, useFriendsState, useMessageEvent, useMessenger, useNavigatorData, useNitroEvent } from '../../../../hooks';
import { FriendsRemoveConfirmationView } from '../friends-list/FriendsListRemoveConfirmationView';
import { FriendsRoomInviteView } from '../friends-list/FriendsListRoomInviteView';
import { resolveAvatarFigure } from '../friends-list/resolveAvatarFigure';
import { resolveAvatarGender } from '../friends-list/resolveAvatarGender';
import friendSphereIcon from '../../../../assets/images/friends/friend-sphere.png';
import { FriendsDockFriendRow } from './FriendsDockFriendRow';
import { countPendingAlerts, dockText, filterFriendsByName, FriendRoomGroup, FriendsDockShow, FriendsDockTab, groupFriendsByRoom, NO_DOCK_SHOW, realFriends, splitFriendsByPresence } from './friendsDock.helpers';

/* The mockup shows a single row of heads per room; the rest collapses into a "+N" chip. */
const MAX_ROOM_HEADS = 6;

const PANEL_TRANSITION = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 } as const;

const SphereFace: FC<{ onlineCount: number; alertCount: number }> = ({ onlineCount, alertCount }) => (
    <>
        <img className="friends-dock__toggle-icon" src={ friendSphereIcon } alt="" draggable={ false } />
        {onlineCount > 0 && <span className="friends-dock__badge friends-dock__badge--online">{onlineCount}</span>}
        {alertCount > 0 && <span className="friends-dock__badge friends-dock__badge--alert">{alertCount}</span>}
    </>
);

const isFriendInCurrentRoom = (friendId: number) => {
    const session = GetRoomSession();

    if (!session || !session.userDataManager) return false;

    return !!session.userDataManager.getUserData(friendId);
};

/** Each `friends-dock/show` link counted in `show` opens the drawer, on the tab it names. */
export const FriendsDockView: FC<{ show?: FriendsDockShow }> = ({ show = NO_DOCK_SHOW }) => {
    const { friends = [], onlineFriends = [], offlineFriends = [], requests = [], friendRooms = null, canRequestFriend = null } = useFriendsState();
    const { requestFriend, requestResponse, requestFriendRooms } = useFriendsActions();
    const { visibleThreads = [] } = useMessenger();
    const { navigatorData } = useNavigatorData();
    const [isOpen, setIsOpen] = useState(false);
    const [tab, setTab] = useState<FriendsDockTab>('online');
    const [query, setQuery] = useState('');
    const [hotelResults, setHotelResults] = useState<HabboSearchResultData[]>(null);
    const [isOfflineExpanded, setIsOfflineExpanded] = useState(false);
    const [inviteFriend, setInviteFriend] = useState<MessengerFriend>(null);
    const [removeFriend, setRemoveFriend] = useState<MessengerFriend>(null);
    const [roomTick, setRoomTick] = useState(0);
    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const awaitsRequests = useRef(false);

    const bumpRoom = useCallback(() => setRoomTick((value) => value + 1), []);

    useEffect(() => {
        if (!show.count) return;

        setIsOpen(true);

        if (!show.tab) return;

        setTab(show.tab);

        // A link to all the friends means every one of them: the offline ones stay folded otherwise.
        if (show.tab === 'all') setIsOfflineExpanded(true);
        // On the way in from the site the link can come before the requests have.
        if (show.tab === 'requests') awaitsRequests.current = true;
    }, [show]);

    useNitroEvent<RoomEngineObjectEvent>([RoomEngineObjectEvent.ADDED, RoomEngineObjectEvent.REMOVED], (event) => {
        if (event.category === RoomObjectCategory.UNIT) bumpRoom();
    }, isOpen);
    useNitroEvent<RoomSessionEvent>([RoomSessionEvent.STARTED, RoomSessionEvent.ENDED], bumpRoom, isOpen);

    useEffect(() => {
        if (!isOpen) return;

        const onPointerDown = (event: MouseEvent) => {
            const target = event.target as Node;

            if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
            if ((event.target as HTMLElement).closest?.('.nitro-friends-room-invite')) return;

            setIsOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setIsOpen(false);
        };

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isOpen]);

    useEffect(() => {
        if (requests.length) awaitsRequests.current = false;
        else if (tab === 'requests' && !awaitsRequests.current) setTab('online');
    }, [tab, requests.length]);

    useEffect(() => {
        if (!isOpen || tab !== 'room') return;

        requestFriendRooms();

        const interval = setInterval(requestFriendRooms, 20000);

        return () => clearInterval(interval);
    }, [isOpen, tab, roomTick]);

    useEffect(() => {
        setHotelResults(null);
    }, [query, tab]);

    const onHotelSearchResult = useCallback((event: HabboSearchResultEvent) => {
        const parser = event.getParser();

        setHotelResults([...(parser.friends || []), ...(parser.others || [])]);
    }, []);

    useMessageEvent<HabboSearchResultEvent>(HabboSearchResultEvent, onHotelSearchResult);

    const unreadThreadCount = useMemo(() => visibleThreads.filter((thread) => thread.unreadCount > 0).length, [visibleThreads]);
    const onlineCount = realFriends(onlineFriends).length;
    const totalCount = realFriends(friends).length;
    const alertCount = countPendingAlerts(requests.length, unreadThreadCount);

    const presence = useMemo(() => splitFriendsByPresence(onlineFriends, isFriendInCurrentRoom), [onlineFriends, roomTick]);
    const roomPresence = useMemo(() => (friendRooms ? groupFriendsByRoom(onlineFriends, friendRooms, GetRoomSession()?.roomId ?? -1) : null), [onlineFriends, friendRooms, roomTick]);
    const filteredOnline = useMemo(() => filterFriendsByName(realFriends(onlineFriends), query), [onlineFriends, query]);
    const filteredOffline = useMemo(() => filterFriendsByName(realFriends(offlineFriends), query), [offlineFriends, query]);
    const currentRoomName = navigatorData?.enteredGuestRoom?.roomName ?? '';

    const submitHotelSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const value = query.trim();

        if (!value.length) return;

        setTab('all');
        SendMessageComposer(new HabboSearchComposer(value));
    };

    const sendRoomInvite = (message: string) => {
        if (!inviteFriend || !message || !message.length || message.length > 255) return;

        SendMessageComposer(new SendRoomInviteComposer(message, [inviteFriend.id]));
        setInviteFriend(null);
    };

    const confirmRemoveFriend = () => {
        if (!removeFriend) return;

        SendMessageComposer(new RemoveFriendComposer(removeFriend.id));
        setRemoveFriend(null);
    };

    const renderRows = (list: MessengerFriend[]) => (
        <ul className="friends-dock__list">
            {list.map((friend) => <FriendsDockFriendRow key={friend.id} friend={friend} onInvite={setInviteFriend} onRemove={setRemoveFriend} />)}
        </ul>
    );

    const renderSection = (title: string, list: MessengerFriend[]) => list.length > 0 && (
        <section className="friends-dock__section">
            <h4 className="friends-dock__section-title">{title}</h4>
            {renderRows(list)}
        </section>
    );

    const renderRoomRow = (group: FriendRoomGroup) => {
        const shownFriends = group.friends.slice(0, MAX_ROOM_HEADS);
        const hiddenCount = group.friends.length - shownFriends.length;
        const title = group.isCurrent
            ? `${group.roomName} · ${dockText('friendlist.dock.here', 'questa stanza')} (${group.friends.length})`
            : `${group.roomName} (${group.friends.length})`;

        return (
            <li key={group.roomId} className={`friends-dock__room-row${group.isCurrent ? ' is-current' : ''}`}>
                <LayoutRoomThumbnailView roomId={group.roomId} classNames={['friends-dock__room-thumb']} />
                <div className="friends-dock__row-body">
                    <div className="friends-dock__room-title">
                        <span className="friends-dock__tab-dot" />
                        <span className="friends-dock__room-name">{title}</span>
                    </div>
                    <div className="friends-dock__room-heads">
                        {shownFriends.map((friend) => (
                            <button key={friend.id} type="button" className="friends-dock__room-head" title={friend.name} onClick={() => GetUserProfile(friend.id)}>
                                <LayoutAvatarImageView figure={resolveAvatarFigure(friend.figure, friend.gender)} headOnly direction={2} compactHead compactHeadSize={32} compactHeadPadding={0} />
                                <span className="friends-dock__presence" />
                            </button>
                        ))}
                        {hiddenCount > 0 && <span className="friends-dock__room-more">{`+${hiddenCount}`}</span>}
                    </div>
                </div>
                <button type="button" className="friends-dock__room-go" disabled={group.isCurrent} onClick={() => CreateLinkEvent(`navigator/goto/${group.roomId}`)}>{dockText('friendlist.dock.go', 'Vai')}<FaChevronRight /></button>
            </li>
        );
    };

    /* Polaris and stock Arcturus never answer the custom FriendRooms packet, so
       the older here/away/idle split stays as the fallback until data arrives. */
    const renderRoomTab = () => {
        if (!roomPresence) {
            return (
                <>
                    {renderSection(`${currentRoomName ? `${currentRoomName} · ` : ''}${dockText('friendlist.dock.here', 'questa stanza')} (${presence.here.length})`, presence.here)}
                    {renderSection(`${dockText('friendlist.dock.away', 'In giro')} (${presence.away.length})`, presence.away)}
                    {renderSection(`${dockText('friendlist.dock.idle', 'Nella hall')} (${presence.idle.length})`, presence.idle)}
                    {!presence.here.length && !presence.away.length && !presence.idle.length && (
                        <p className="friends-dock__empty">{dockText('friendlist.dock.empty.room', 'Nessun amico online in questo momento.')}</p>
                    )}
                </>
            );
        }

        return (
            <>
                {roomPresence.rooms.length > 0 && <ul className="friends-dock__list">{roomPresence.rooms.map(renderRoomRow)}</ul>}
                {renderSection(`${dockText('friendlist.dock.idle', 'Nella hall')} (${roomPresence.idle.length})`, roomPresence.idle)}
                {!roomPresence.rooms.length && !roomPresence.idle.length && (
                    <p className="friends-dock__empty">{dockText('friendlist.dock.empty.room', 'Nessun amico online in questo momento.')}</p>
                )}
            </>
        );
    };

    const renderHotelResult = (result: HabboSearchResultData) => {
        const typed = result as HabboSearchResultData & { figureString?: string; figure?: string; gender?: string | number };
        const gender = resolveAvatarGender(typed.gender);
        const figure = resolveAvatarFigure(typed.figureString || typed.figure, gender);
        const isFriend = !!friends.find((friend) => friend.id === result.avatarId);

        return (
            <li key={result.avatarId} className={`friends-dock__row${result.isAvatarOnline ? ' is-online' : ''}`}>
                <button type="button" className="friends-dock__avatar" onClick={() => GetUserProfile(result.avatarId)}>
                    <LayoutAvatarImageView figure={figure} gender={gender} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                    <span className="friends-dock__presence" />
                </button>
                <div className="friends-dock__row-body">
                    <span className="friends-dock__name">{result.avatarName}</span>
                    <span className="friends-dock__motto">{isFriend ? dockText('friendlist.search.friendscaption.single', 'Già tuo amico') : dockText('friendlist.search.otherscaption.single', 'Non ancora amico')}</span>
                </div>
                <div className="friends-dock__actions">
                    {isFriend && <button type="button" className="friends-dock__action" title={dockText('friendlist.tip.chat', 'Messaggio')} onClick={() => OpenMessengerChat(result.avatarId)}><FaRegCommentDots /></button>}
                    {!isFriend && canRequestFriend(result.avatarId) && (
                        <button type="button" className="friends-dock__action friends-dock__action--accent" title={dockText('friendlist.tip.addfriend', 'Aggiungi')} onClick={() => requestFriend(result.avatarId, result.avatarName)}><FaUserPlus /></button>
                    )}
                </div>
            </li>
        );
    };

    return (
        <div ref={rootRef} className={`friends-dock${isOpen ? ' is-open' : ''}`}>
            <button
                type="button"
                className="friends-dock__toggle"
                aria-expanded={isOpen}
                aria-label={dockText('friendlist.friends', 'Amici')}
                onClick={() => setIsOpen((value) => !value)}
            >
                <SphereFace onlineCount={onlineCount} alertCount={alertCount} />
            </button>

            {createPortal(<AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={panelRef}
                        className="friends-dock__panel"
                        initial={{ x: '100%', opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: '100%', opacity: 0 }}
                        transition={PANEL_TRANSITION}
                    >
                        <header className="friends-dock__header">
                            <FaUsers className="friends-dock__header-icon" />
                            <div className="friends-dock__header-text">
                                <h3 className="friends-dock__title">{dockText('friendlist.friends', 'Amici')}</h3>
                                <span className="friends-dock__subtitle">{`${onlineCount} online · ${totalCount} ${dockText('friendlist.dock.total', 'totali')}`}</span>
                            </div>
                            <button type="button" className="friends-dock__add" title={dockText('friend.bar.find.title', 'Trova amici')} onClick={() => SendMessageComposer(new FindNewFriendsMessageComposer())}>
                                <FaPlus />
                            </button>
                        </header>

                        <form className="friends-dock__search" onSubmit={submitHotelSearch}>
                            <FaSearch className="friends-dock__search-icon" />
                            <input
                                className="friends-dock__search-input"
                                maxLength={50}
                                placeholder={dockText('friendlist.dock.search', 'Cerca amici…')}
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                            />
                        </form>

                        <nav className="friends-dock__tabs">
                            <button type="button" className={`friends-dock__tab${tab === 'room' ? ' is-active' : ''}`} onClick={() => setTab('room')}>
                                <FaHome className="friends-dock__tab-glyph" />
                                {dockText('friendlist.dock.tab.room', 'In stanza')}
                            </button>
                            <button type="button" className={`friends-dock__tab${tab === 'online' ? ' is-active' : ''}`} onClick={() => setTab('online')}>
                                <span className="friends-dock__tab-dot" />
                                {dockText('friendlist.dock.tab.online', 'Online')}
                            </button>
                            <button type="button" className={`friends-dock__tab${tab === 'all' ? ' is-active' : ''}`} onClick={() => setTab('all')}>
                                {dockText('friendlist.dock.tab.all', 'Tutti')}
                            </button>
                            <span className="friends-dock__tabs-spacer" />
                            <button type="button" className="friends-dock__tab-icon" title={dockText('friendlist.dock.messages', 'Messaggi')} onClick={() => OpenMessengerChat()}>
                                <FaRegCommentDots />
                                {unreadThreadCount > 0 && <span className="friends-dock__badge friends-dock__badge--alert">{unreadThreadCount}</span>}
                            </button>
                            <button type="button" className={`friends-dock__tab-icon${tab === 'requests' ? ' is-active' : ''}`} disabled={!requests.length} title={dockText('friendlist.tab.friendrequests', 'Richieste di amicizia')} onClick={() => setTab('requests')}>
                                <FaUserPlus />
                                {requests.length > 0 && <span className="friends-dock__badge friends-dock__badge--alert">{requests.length}</span>}
                            </button>
                        </nav>

                        <div className="friends-dock__body">
                            {tab === 'room' && renderRoomTab()}
                            {tab === 'online' && (
                                filteredOnline.length ? renderRows(filteredOnline) : <p className="friends-dock__empty">{dockText('friendlist.dock.empty.online', 'Nessun amico online.')}</p>
                            )}
                            {tab === 'all' && (
                                <>
                                    {renderRows(filteredOnline)}
                                    <section className={`friends-dock__offline${isOfflineExpanded ? ' is-open' : ''}`}>
                                        <button type="button" className="friends-dock__offline-toggle" aria-expanded={isOfflineExpanded} onClick={() => setIsOfflineExpanded((value) => !value)}>
                                            <FaUsers />
                                            <span>{`${dockText('friendlist.friends.offlinecaption', 'Offline')} (${filteredOffline.length})`}</span>
                                            {isOfflineExpanded ? <FaChevronUp /> : <FaChevronDown />}
                                        </button>
                                        {isOfflineExpanded && (
                                            filteredOffline.length ? renderRows(filteredOffline) : <p className="friends-dock__empty">{dockText('friendlist.dock.empty.offline', 'Nessun amico offline.')}</p>
                                        )}
                                    </section>
                                    {hotelResults && (
                                        <section className="friends-dock__section">
                                            <h4 className="friends-dock__section-title">{`${dockText('friendlist.dock.hotel', 'Nell\'hotel')} (${hotelResults.length})`}</h4>
                                            <ul className="friends-dock__list">{hotelResults.map(renderHotelResult)}</ul>
                                        </section>
                                    )}
                                    {!hotelResults && query.trim().length > 0 && (
                                        <p className="friends-dock__hint">{dockText('friendlist.dock.search.hint', 'Premi Invio per cercare in tutto l\'hotel.')}</p>
                                    )}
                                </>
                            )}
                            {tab === 'requests' && (
                                <ul className="friends-dock__list">
                                    {requests.map((request) => (
                                        <li key={request.id} className="friends-dock__row is-online">
                                            <button type="button" className="friends-dock__avatar" onClick={() => GetUserProfile(request.requesterUserId)}>
                                                <LayoutAvatarImageView figure={request.figureString} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                                            </button>
                                            <div className="friends-dock__row-body">
                                                <span className="friends-dock__name">{request.name}</span>
                                                <span className="friends-dock__motto">{dockText('friendlist.dock.request', 'Vuole essere tuo amico')}</span>
                                            </div>
                                            <div className="friends-dock__actions">
                                                <button type="button" className="friends-dock__pill friends-dock__pill--accept" onClick={() => requestResponse(request.id, true)}>{dockText('friendlist.request_accept', 'Accetta')}</button>
                                                <button type="button" className="friends-dock__pill" onClick={() => requestResponse(request.id, false)}>{dockText('friendlist.request_decline', 'Rifiuta')}</button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <footer className="friends-dock__footer">
                            <button type="button" className="friends-dock__footer-link" onClick={() => GetUserProfile(GetSessionDataManager().userId)}>
                                <FaUsers />
                                <span>{dockText('friendlist.dock.groups', 'Gestisci gruppi')}</span>
                            </button>
                            <span className="friends-dock__footer-divider" />
                            <button type="button" className="friends-dock__footer-link" onClick={() => CreateLinkEvent('user-settings/toggle')}>
                                <FaCog />
                                <span>{dockText('friendlist.dock.settings', 'Impostazioni amici')}</span>
                            </button>
                        </footer>
                        { /* Same sphere, now hanging off the panel's left edge: the rail copy hides while open. */ }
                        <button
                            type="button"
                            className="friends-dock__toggle friends-dock__panel-sphere"
                            aria-label={dockText('friendlist.friends', 'Amici')}
                            onClick={() => setIsOpen(false)}
                        >
                            <SphereFace onlineCount={onlineCount} alertCount={alertCount} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>, document.body)}

            {inviteFriend && <FriendsRoomInviteView selectedFriendsIds={[inviteFriend.id]} sendRoomInvite={sendRoomInvite} onCloseClick={() => setInviteFriend(null)} />}
            {removeFriend && (
                <FriendsRemoveConfirmationView
                    selectedFriendsIds={[removeFriend.id]}
                    friends={[removeFriend]}
                    removeFriendsText={dockText('friendlist.removefriendconfirm.userlist', `Vuoi rimuovere dagli amici: ${removeFriend.name}`, ['user_names'], [removeFriend.name])}
                    removeSelectedFriends={confirmRemoveFriend}
                    onCloseClick={() => setRemoveFriend(null)}
                />
            )}
        </div>
    );
};
