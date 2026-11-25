import { GetSessionDataManager, HabboSearchComposer, HabboSearchResultData, HabboSearchResultEvent, SendRoomInviteComposer } from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { FaLocationArrow, FaPaperPlane, FaRegCommentDots } from 'react-icons/fa';
import { GetRoomSession, GetUserProfile, MessengerFriend, OpenMessengerChat, SendMessageComposer } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { useFriendsActions, useFriendsState, useMessageEvent } from '../../../hooks';
import { resolveAvatarFigure } from '../../friends/views/friends-list/resolveAvatarFigure';
import { resolveAvatarGender } from '../../friends/views/friends-list/resolveAvatarGender';
import { FriendRoomGroup, filterFriendsByName, groupFriendsByRoom, realFriends } from '../../friends/views/friends-dock/friendsDock.helpers';
import { mobileSheetText } from './mobileSheetItems';

const ROOMS_REFRESH_MS = 20000;
const HOTEL_SEARCH_DELAY_MS = 350;

type SearchResult = HabboSearchResultData & { figureString?: string; avatarFigure?: string; figure?: string; gender?: string | number; avatarGender?: string | number };

/* The whole friends list inline: who is online and where, pending requests, the
   offline ones, and the same search box also asks the hotel for people to add. */
export const MobileSheetSocial: FC<{ onAction: () => void }> = ({ onAction }) => {
    const { onlineFriends = [], offlineFriends = [], requests = [], friendRooms = null, sentRequests = [], canRequestFriend, getFriend } = useFriendsState();
    const { requestFriendRooms, followFriend, requestResponse, requestFriend } = useFriendsActions();
    const [query, setQuery] = useState('');
    const [strangers, setStrangers] = useState<SearchResult[] | null>(null);
    const [inviting, setInviting] = useState<MessengerFriend | null>(null);
    const [inviteText, setInviteText] = useState('');
    const currentRoomId = GetRoomSession()?.roomId ?? -1;

    /* The hotel echoes the searcher and existing friends among the "others". */
    useMessageEvent<HabboSearchResultEvent>(HabboSearchResultEvent, (event) =>
        setStrangers((event.getParser().others ?? []).filter((result) => result.avatarId !== GetSessionDataManager().userId && !getFriend(result.avatarId))));

    useEffect(() => {
        const value = query.trim();

        setStrangers(null);

        if (!value.length) return;

        const timer = setTimeout(() => SendMessageComposer(new HabboSearchComposer(value)), HOTEL_SEARCH_DELAY_MS);

        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        requestFriendRooms();

        const interval = setInterval(requestFriendRooms, ROOMS_REFRESH_MS);

        return () => clearInterval(interval);
    }, []);

    const roomOf = useMemo(() => {
        const map = new Map<number, FriendRoomGroup>();

        if (!friendRooms) return map;

        for (const group of groupFriendsByRoom(onlineFriends, friendRooms, currentRoomId).rooms) {
            for (const friend of group.friends) map.set(friend.id, group);
        }

        return map;
    }, [onlineFriends, friendRooms, currentRoomId]);

    const online = useMemo(() => filterFriendsByName(realFriends(onlineFriends), query), [onlineFriends, query]);
    const offline = useMemo(() => filterFriendsByName(realFriends(offlineFriends), query), [offlineFriends, query]);

    const act = (action: () => void) => {
        onAction();
        action();
    };

    /* The desktop dock opens a card for the message; under the sheet it would be
       hidden, so the field unfolds under the friend's row instead. */
    const toggleInvite = (friend: MessengerFriend) => {
        setInviteText('');
        setInviting((current) => ((current?.id === friend.id) ? null : friend));
    };

    const sendInvite = () => {
        const message = inviteText.trim();

        if (!inviting || !message.length || message.length > 255) return;

        act(() => SendMessageComposer(new SendRoomInviteComposer(message, [inviting.id])));
    };

    const whereIs = (friend: MessengerFriend, room: FriendRoomGroup | undefined) => {
        if (!friend.online) return mobileSheetText('mobile.sheet.friends.offline', 'Offline');
        if (!room) return mobileSheetText('friendlist.dock.idle', 'Nella hall');

        return room.isCurrent ? mobileSheetText('friendlist.dock.here', 'questa stanza') : room.roomName;
    };

    const renderStranger = (result: SearchResult) => {
        const gender = resolveAvatarGender(result.avatarGender ?? result.gender);
        const figure = resolveAvatarFigure(result.figureString || result.avatarFigure || result.figure, gender);
        const sent = sentRequests.includes(result.avatarId);

        return (
            <li key={result.avatarId} className={`mobile-sheet__friend ${result.isAvatarOnline ? 'is-online' : ''}`}>
                <button type="button" className="mobile-sheet__friend-main" onClick={() => act(() => GetUserProfile(result.avatarId))}>
                    <span className="mobile-sheet__friend-head">
                        <LayoutAvatarImageView figure={figure} gender={gender} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                    </span>
                    <span className="mobile-sheet__friend-text">
                        <span className="mobile-sheet__friend-name">{result.avatarName}</span>
                        <span className="mobile-sheet__friend-where">{mobileSheetText(result.isAvatarOnline ? 'mobile.sheet.friends.online' : 'mobile.sheet.friends.offline', result.isAvatarOnline ? 'Online' : 'Offline')}</span>
                    </span>
                </button>
                {sent && <span className="mobile-sheet__friend-go is-muted">{mobileSheetText('mobile.sheet.find_friends.sent', 'Inviata')}</span>}
                {!sent && canRequestFriend(result.avatarId) && (
                    <button type="button" className="mobile-sheet__friend-go" onClick={() => requestFriend(result.avatarId, result.avatarName)}>
                        {mobileSheetText('mobile.sheet.find_friends.add', 'Aggiungi')}
                    </button>
                )}
            </li>
        );
    };

    const renderFriend = (friend: MessengerFriend) => {
        const room = roomOf.get(friend.id);
        const canFollow = friend.online && friend.followingAllowed && !room?.isCurrent;
        const canInvite = friend.online && currentRoomId > 0 && !room?.isCurrent;
        const isInviting = inviting?.id === friend.id;

        return (
            <li key={friend.id} className={`mobile-sheet__friend ${friend.online ? 'is-online' : ''} ${isInviting ? 'is-inviting' : ''}`}>
                <div className="mobile-sheet__friend-main">
                    <button type="button" className="mobile-sheet__friend-head" aria-label={mobileSheetText('friendlist.tip.profile', 'Profilo')} onClick={() => act(() => GetUserProfile(friend.id))}>
                        <LayoutAvatarImageView figure={resolveAvatarFigure(friend.figure, friend.gender)} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                    </button>
                    <span className="mobile-sheet__friend-text">
                        <span className="mobile-sheet__friend-name">{friend.name}</span>
                        <span className="mobile-sheet__friend-where">{whereIs(friend, room)}</span>
                    </span>
                </div>
                <div className="mobile-sheet__friend-actions">
                    <button type="button" className="mobile-sheet__friend-act" aria-label={mobileSheetText('friendlist.tip.chat', 'Messaggio')} onClick={() => act(() => OpenMessengerChat(friend.id))}>
                        <FaRegCommentDots />
                    </button>
                    {friend.online && (
                        <button type="button" className="mobile-sheet__friend-act" disabled={!canFollow} aria-label={mobileSheetText('mobile.sheet.friends.follow', 'Segui')} onClick={() => canFollow && act(() => followFriend(friend))}>
                            <FaLocationArrow />
                        </button>
                    )}
                    {canInvite && (
                        <button type="button" className={`mobile-sheet__friend-act ${isInviting ? 'is-active' : ''}`} aria-label={mobileSheetText('mobile.sheet.friends.invite', 'Invita')} onClick={() => toggleInvite(friend)}>
                            <FaPaperPlane />
                        </button>
                    )}
                </div>
                {isInviting && (
                    <form className="mobile-sheet__friend-invite" onSubmit={(event) => { event.preventDefault(); sendInvite(); }}>
                        <input
                            className="mobile-sheet__search"
                            type="text"
                            maxLength={255}
                            autoFocus
                            placeholder={mobileSheetText('mobile.sheet.friends.invite_hint', 'Messaggio di invito…')}
                            value={inviteText}
                            onChange={(event) => setInviteText(event.target.value)}
                        />
                        <button type="submit" className="mobile-sheet__friend-go" disabled={!inviteText.trim().length}>
                            {mobileSheetText('mobile.sheet.friends.invite_send', 'Invia')}
                        </button>
                    </form>
                )}
            </li>
        );
    };

    return (
        <div className="mobile-sheet__social">
            <input
                className="mobile-sheet__search"
                type="search"
                maxLength={50}
                placeholder={mobileSheetText('mobile.sheet.friends.search', 'Cerca amici…')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
            />
            {requests.length > 0 && !query && (
                <section className="mobile-sheet__section">
                    <h4 className="mobile-sheet__section-title">{`${mobileSheetText('mobile.sheet.friends.requests', 'Richieste')} (${requests.length})`}</h4>
                    <ul className="mobile-sheet__friends">
                        {requests.map((request) => (
                            <li key={request.id} className="mobile-sheet__friend is-online">
                                <span className="mobile-sheet__friend-main">
                                    <span className="mobile-sheet__friend-head">
                                        <LayoutAvatarImageView figure={request.figureString} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                                    </span>
                                    <span className="mobile-sheet__friend-text">
                                        <span className="mobile-sheet__friend-name">{request.name}</span>
                                        <span className="mobile-sheet__friend-where">{mobileSheetText('friendlist.dock.request', 'Vuole essere tuo amico')}</span>
                                    </span>
                                </span>
                                <button type="button" className="mobile-sheet__friend-go" onClick={() => requestResponse(request.id, true)}>{mobileSheetText('mobile.sheet.friends.accept', 'Accetta')}</button>
                                <button type="button" className="mobile-sheet__friend-go is-muted" onClick={() => requestResponse(request.id, false)}>{mobileSheetText('mobile.sheet.friends.decline', 'Rifiuta')}</button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            <section className="mobile-sheet__section">
                <h4 className="mobile-sheet__section-title">{`${mobileSheetText('mobile.sheet.friends.online', 'Online')} (${online.length})`}</h4>
                {online.length ? <ul className="mobile-sheet__friends">{online.map(renderFriend)}</ul> : <p className="mobile-sheet__empty">{mobileSheetText('mobile.sheet.friends.none', 'Nessun amico online')}</p>}
            </section>
            {offline.length > 0 && (
                <section className="mobile-sheet__section">
                    <h4 className="mobile-sheet__section-title">{`${mobileSheetText('mobile.sheet.friends.offline', 'Offline')} (${offline.length})`}</h4>
                    <ul className="mobile-sheet__friends">{offline.map(renderFriend)}</ul>
                </section>
            )}
            <section className="mobile-sheet__section">
                <h4 className="mobile-sheet__section-title">{`${mobileSheetText('mobile.sheet.find_friends', 'Trova amici')}${strangers?.length ? ` (${strangers.length})` : ''}`}</h4>
                {!query.trim() && <p className="mobile-sheet__empty">{mobileSheetText('mobile.sheet.find_friends.hint', 'Scrivi un nome qui sopra per cercare nell\'hotel')}</p>}
                {query.trim() && !strangers && <p className="mobile-sheet__empty">{mobileSheetText('mobile.sheet.find_friends.searching', 'Cerco…')}</p>}
                {query.trim() && strangers && !strangers.length && <p className="mobile-sheet__empty">{mobileSheetText('mobile.sheet.find_friends.none', 'Nessun utente trovato')}</p>}
                {query.trim() && strangers && strangers.length > 0 && <ul className="mobile-sheet__friends">{strangers.map(renderStranger)}</ul>}
            </section>
        </div>
    );
};
