import {
    AddLinkEventTracker,
    CreateLinkEvent,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomId,
    RoomObjectCategory,
    RoomObjectType, HabboSearchComposer, HabboSearchResultData, HabboSearchResultEvent } from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaSearch, FaTimes } from 'react-icons/fa';
import { GetRoomSession, ISelectedUser, LocalizeText, SendMessageComposer } from '../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useMessageEvent, useModTools, useNitroEvent, useObjectSelectedEvent, useRoomUserListSnapshot } from '../../hooks';
import { ModToolsChatlogView } from './views/room/ModToolsChatlogView';
import { ModToolsRoomView } from './views/room/ModToolsRoomView';
import { ModToolsTicketsView } from './views/tickets/ModToolsTicketsView';
import { ModToolsUserChatlogView } from './views/user/ModToolsUserChatlogView';
import { ModToolsUserView } from './views/user/ModToolsUserView';

export const ModToolsView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [currentRoomId, setCurrentRoomId] = useState<number>(-1);
    const [selectedUser, setSelectedUser] = useState<ISelectedUser>(null);
    const [isTicketsVisible, setIsTicketsVisible] = useState(false);
    const [userQuery, setUserQuery] = useState('');
    const [userResults, setUserResults] = useState<HabboSearchResultData[]>(null);
    // The search packet is shared with the friend list, so only a search this window
    // started is allowed to fill this list.
    const isSearchingRef = useRef(false);
    const {
        tickets = [],
        openRooms = [],
        openRoomChatlogs = [],
        openUserChatlogs = [],
        openUserInfos = [],
        openRoomInfo = null,
        closeRoomInfo = null,
        toggleRoomInfo = null,
        openRoomChatlog = null,
        closeRoomChatlog = null,
        toggleRoomChatlog = null,
        openUserInfo = null,
        closeUserInfo = null,
        toggleUserInfo = null,
        openUserChatlog = null,
        closeUserChatlog = null,
        toggleUserChatlog = null
    } = useModTools();
    const elementRef = useRef<HTMLButtonElement>(null);
    // Reactive room roster — used to auto-clear the selected user if
    // they leave the room while the panel is open, and to show an
    // online dot on the selected-user button without going through
    // userDataManager imperatively on every render.
    const roomUserList = useRoomUserListSnapshot();
    // Count of OPEN tickets the moderator hasn't picked yet — shown
    // as a badge on the Report Tool button so a new ticket is visible
    // immediately, without forcing the user to click through.
    const openTicketsCount = useMemo(() => tickets.filter((ticket) => ticket && ticket.state === 1).length, [tickets]);
    const isSelectedUserPresent = useMemo(
        () => !!(selectedUser && roomUserList.some((user) => user && user.webID === selectedUser.userId)),
        [selectedUser, roomUserList]
    );

    useNitroEvent<RoomEngineEvent>([RoomEngineEvent.INITIALIZED, RoomEngineEvent.DISPOSED], (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        switch (event.type) {
            case RoomEngineEvent.INITIALIZED:
                setCurrentRoomId(event.roomId);
                return;
            case RoomEngineEvent.DISPOSED:
                setCurrentRoomId(-1);
                return;
        }
    });

    useObjectSelectedEvent((event) => {
        if (event.category !== RoomObjectCategory.UNIT) return;

        const roomSession = GetRoomSession();

        if (!roomSession) return;

        const userData = roomSession.userDataManager.getUserDataByIndex(event.id);

        if (!userData || userData.type !== RoomObjectType.USER) return;

        setSelectedUser({ userId: userData.webID, username: userData.name });
    });

    useMessageEvent<HabboSearchResultEvent>(HabboSearchResultEvent, (event) => {
        if (!isSearchingRef.current) return;

        isSearchingRef.current = false;

        const parser = event.getParser();

        setUserResults([...(parser.friends ?? []), ...(parser.others ?? [])]);
    });

    // Searches as it is typed, with the same 350ms pause the furni editor uses: the name
    // goes out once the typing settles rather than once per keystroke.
    useEffect(() => {
        const name = userQuery.trim();

        if (name.length < 2) {
            setUserResults(null);
            return;
        }

        const handle = window.setTimeout(() => {
            isSearchingRef.current = true;
            SendMessageComposer(new HabboSearchComposer(name));
        }, 350);

        return () => window.clearTimeout(handle);
    }, [userQuery]);

    const pickUser = useCallback((result: HabboSearchResultData) => {
        setSelectedUser({ userId: result.avatarId, username: result.avatarName });
        setUserResults(null);
        setUserQuery('');
    }, []);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                    case 'open-room-info':
                        openRoomInfo(Number(parts[2]));
                        return;
                    case 'close-room-info':
                        closeRoomInfo(Number(parts[2]));
                        return;
                    case 'toggle-room-info':
                        toggleRoomInfo(Number(parts[2]));
                        return;
                    case 'open-room-chatlog':
                        openRoomChatlog(Number(parts[2]));
                        return;
                    case 'close-room-chatlog':
                        closeRoomChatlog(Number(parts[2]));
                        return;
                    case 'toggle-room-chatlog':
                        toggleRoomChatlog(Number(parts[2]));
                        return;
                    case 'open-user-info':
                        openUserInfo(Number(parts[2]));
                        return;
                    case 'close-user-info':
                        closeUserInfo(Number(parts[2]));
                        return;
                    case 'toggle-user-info':
                        toggleUserInfo(Number(parts[2]));
                        return;
                    case 'open-user-chatlog':
                        openUserChatlog(Number(parts[2]));
                        return;
                    case 'close-user-chatlog':
                        closeUserChatlog(Number(parts[2]));
                        return;
                    case 'toggle-user-chatlog':
                        toggleUserChatlog(Number(parts[2]));
                        return;
                }
            },
            eventUrlPrefix: 'mod-tools/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [
        openRoomInfo,
        closeRoomInfo,
        toggleRoomInfo,
        openRoomChatlog,
        closeRoomChatlog,
        toggleRoomChatlog,
        openUserInfo,
        closeUserInfo,
        toggleUserInfo,
        openUserChatlog,
        closeUserChatlog,
        toggleUserChatlog
    ]);

    const isInRoom = currentRoomId > 0;
    const isRoomInfoOpen = isInRoom && openRooms.includes(currentRoomId);
    const isRoomChatlogOpen = isInRoom && openRoomChatlogs.includes(currentRoomId);
    const isUserInfoOpen = selectedUser && openUserInfos.includes(selectedUser.userId);
    const noRoomHint = LocalizeText('modtools.window.no.room');

    return (
        <>
            {isVisible && (
                <NitroCardView
                    className="nitro-mod-tools nitro-mod-tools-window"
                    theme="primary-slim"
                    uniqueKey="mod-tools"
                    windowPosition={DraggableWindowPosition.TOP_LEFT}
                >
                    <NitroCardHeaderView headerText={LocalizeText('modtools.window.title')} onCloseClick={(event) => setIsVisible(false)} />
                    <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                        {/* Room tools */}
                        <div className="nitro-mod-tools__section">
                            <div className="nitro-mod-tools__section-title">{LocalizeText('modtools.window.section.room')}</div>
                            <button
                                type="button"
                                className={`nitro-mod-tools__pill nitro-mod-tools__pill--start${isRoomInfoOpen ? ' is-active' : ''}`}
                                disabled={!isInRoom}
                                title={!isInRoom ? noRoomHint : undefined}
                                onClick={() => CreateLinkEvent(`mod-tools/toggle-room-info/${currentRoomId}`)}
                            >
                                <div className="nitro-icon icon-small-room" />
                                <span>{LocalizeText('modtools.window.tools.room')}</span>
                            </button>
                            <button
                                type="button"
                                className={`nitro-mod-tools__pill nitro-mod-tools__pill--start${isRoomChatlogOpen ? ' is-active' : ''}`}
                                disabled={!isInRoom}
                                ref={elementRef}
                                title={!isInRoom ? noRoomHint : undefined}
                                onClick={() => CreateLinkEvent(`mod-tools/toggle-room-chatlog/${currentRoomId}`)}
                            >
                                <div className="nitro-icon icon-chat-history" />
                                <span>{LocalizeText('modtools.window.tools.chatlog')}</span>
                            </button>
                        </div>

                        {/* Selected user */}
                        <div className="nitro-mod-tools__section">
                            <div className="nitro-mod-tools__section-title">{LocalizeText('modtools.window.section.user')}</div>
                            {selectedUser ? (
                                <div className={`nitro-mod-tools__selected${isSelectedUserPresent ? ' nitro-mod-tools__selected--present' : ''}`}>
                                    <div className="nitro-mod-tools__selected-row">
                                        <span
                                            className={`nitro-mod-tools__dot${isSelectedUserPresent ? ' nitro-mod-tools__dot--ok' : ''}`}
                                            title={
                                                isSelectedUserPresent
                                                    ? LocalizeText('modtools.window.user.in_room')
                                                    : LocalizeText('modtools.window.user.left_room')
                                            }
                                            aria-label={
                                                isSelectedUserPresent
                                                    ? LocalizeText('modtools.userinfo.presence.in_room')
                                                    : LocalizeText('modtools.window.user.left_room')
                                            }
                                        />
                                        <span className="nitro-mod-tools__selected-name">{selectedUser.username}</span>
                                        <button
                                            type="button"
                                            className="nitro-mod-tools__icon-button nitro-mod-tools__icon-button--small nitro-mod-tools__icon-button--danger"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                setSelectedUser(null);
                                            }}
                                            title={LocalizeText('modtools.window.user.clear')}
                                        >
                                            <FaTimes size={10} />
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        className={`nitro-mod-tools__pill nitro-mod-tools__pill--start${isUserInfoOpen ? ' is-active' : ''}`}
                                        onClick={() => CreateLinkEvent(`mod-tools/toggle-user-info/${selectedUser.userId}`)}
                                    >
                                        <div className="nitro-icon icon-user" />
                                        <span>{LocalizeText('modtools.window.user.open_info')}</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="nitro-mod-tools__section">
                                    <div className="nitro-mod-tools__placeholder">
                                        <div className="nitro-icon icon-avatar-anonymous" />
                                        <span>{LocalizeText('modtools.window.select.user')}</span>
                                    </div>
                                    <div className="nitro-mod-tools__search">
                                        <input
                                            type="text"
                                            value={userQuery}
                                            placeholder={LocalizeText('generic.search')}
                                            onChange={(event) => setUserQuery(event.target.value)}
                                        />
                                        <FaSearch className="nitro-mod-tools__search-icon" size={10} />
                                    </div>
                                    {userResults && !userResults.length && <div className="nitro-mod-tools__hint">{LocalizeText('generic.no_results_found')}</div>}
                                    {userResults && userResults.length > 0 && <div className="nitro-mod-tools__results">
                                        {userResults.slice(0, 12).map((result) => <button
                                            key={result.avatarId}
                                            className="nitro-mod-tools__result"
                                            type="button"
                                            onClick={() => pickUser(result)}
                                        >
                                            <span className={`nitro-mod-tools__dot${result.isAvatarOnline ? ' nitro-mod-tools__dot--ok' : ''}`} />
                                            <span>{result.avatarName}</span>
                                        </button>)}
                                    </div>}
                                </div>
                            )}
                        </div>

                        {/* Reports */}
                        <div className="nitro-mod-tools__section">
                            <div className="nitro-mod-tools__section-title">{LocalizeText('modtools.window.section.reports')}</div>
                            <button
                                type="button"
                                className={`nitro-mod-tools__pill nitro-mod-tools__pill--start${isTicketsVisible ? ' is-active' : ''}`}
                                onClick={() => setIsTicketsVisible((prevValue) => !prevValue)}
                            >
                                <div className="nitro-icon icon-tickets" />
                                <span>{LocalizeText('modtools.window.tools.report')}</span>
                                {openTicketsCount > 0 && (
                                    <span
                                        className="nitro-mod-tools__count"
                                        title={LocalizeText(
                                            openTicketsCount === 1 ? 'modtools.window.tickets.open' : 'modtools.window.tickets.open.many',
                                            ['count'],
                                            [openTicketsCount.toString()]
                                        )}
                                    >
                                        {openTicketsCount > 99 ? '99+' : openTicketsCount}
                                    </span>
                                )}
                            </button>
                        </div>
                    </NitroCardContentView>
                </NitroCardView>
            )}
            {openRooms.length > 0 &&
                openRooms.map((roomId) => (
                    <ModToolsRoomView key={roomId} roomId={roomId} onCloseClick={() => CreateLinkEvent(`mod-tools/close-room-info/${roomId}`)} />
                ))}
            {openRoomChatlogs.length > 0 &&
                openRoomChatlogs.map((roomId) => (
                    <ModToolsChatlogView key={roomId} roomId={roomId} onCloseClick={() => CreateLinkEvent(`mod-tools/close-room-chatlog/${roomId}`)} />
                ))}
            {openUserInfos.length > 0 &&
                openUserInfos.map((userId) => (
                    <ModToolsUserView key={userId} userId={userId} onCloseClick={() => CreateLinkEvent(`mod-tools/close-user-info/${userId}`)} />
                ))}
            {openUserChatlogs.length > 0 &&
                openUserChatlogs.map((userId) => (
                    <ModToolsUserChatlogView key={userId} userId={userId} onCloseClick={() => CreateLinkEvent(`mod-tools/close-user-chatlog/${userId}`)} />
                ))}
            {isTicketsVisible && <ModToolsTicketsView onCloseClick={() => setIsTicketsVisible(false)} />}
        </>
    );
};
