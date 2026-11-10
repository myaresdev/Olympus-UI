import { AddLinkEventTracker, FollowFriendMessageComposer, GetSessionDataManager, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { GetUserProfile, HotelAppName, localizeWithFallback, LocalizeText, MessengerFriend, MessengerThread, MessengerThreadChat, ReportType, SendMessageComposer, useHabbiconCatalog } from '../../../../api';
import { HabbiconsDmIcon } from '../../../../assets/images/habbicons';
import { DraggableWindow, DraggableWindowPosition, LayoutAvatarImageView } from '../../../../common';
import { useWindowFitZoom } from '../../../../common/card/useWindowFitZoom';
import { inscribedHeadPadding } from '../../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../../common/phone/PearPhoneIcons';
import { PearPhoneShell } from '../../../../common/phone/PearPhoneShell';
import { useFriends, useHelp, useMessenger, useNotification, useTranslation } from '../../../../hooks';
import { requestMessengerNotificationPermission } from '../../../../hooks/friends/messenger/messengerBrowserNotification';
import { HabbiconHubView } from '../../../room/widgets/chat-input/HabbiconHubView';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp, PEAR_PHONE_WINDOW_KEY, usePearPhoneStore } from '../../../../state/pearPhone';
import { isStaffChatIdentity } from '../../staffChatIdentity';
import { StaffChatFrankIconView } from '../../StaffChatFrankIconView';
import { resolveAvatarFigure } from '../friends-list/resolveAvatarFigure';
import { FriendsMessengerHabbiconPickerView } from './FriendsMessengerHabbiconPickerView';
import { FriendsMessengerThreadView, groupMatchesSearch } from './messenger-thread/FriendsMessengerThreadView';

// Circles wide enough for a ~30px head sprite to sit inside them at its own size.
const LIST_HEAD_SIZE = 48;
const THREAD_HEAD_SIZE = 40;
const HABBICON_PREFIX = '\uE000';

type MessengerScreen = 'list' | 'new';

const pad = (value: number) => value.toString().padStart(2, '0');
const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const lastChatMessage = (thread: MessengerThread): MessengerThreadChat | null => {
    for (let groupIndex = thread.groups.length - 1; groupIndex >= 0; groupIndex--) {
        const chats = thread.groups[groupIndex].chats;

        for (let chatIndex = chats.length - 1; chatIndex >= 0; chatIndex--) {
            if (chats[chatIndex].type === MessengerThreadChat.CHAT) return chats[chatIndex];
        }
    }

    return null;
};

// history rows arrive with the age of the message, live ones with age 0
export const chatSentAt = (chat: MessengerThreadChat): number => chat.date.getTime() - chat.secondsSinceSent * 1000;

export const threadSortKey = (thread: MessengerThread): number => {
    const last = lastChatMessage(thread);

    return last ? chatSentAt(last) : thread.lastUpdated.getTime();
};

export const formatListTime = (sentAt: number, now: number = Date.now()): string => {
    const date = new Date(sentAt);
    const today = new Date(now);

    if (isSameDay(date, today)) return `${pad(date.getHours())}:${pad(date.getMinutes())}`;

    const yesterday = new Date(now);

    yesterday.setDate(today.getDate() - 1);

    if (isSameDay(date, yesterday)) return localizeWithFallback('messenger.time.yesterday', 'Ieri');

    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
};

export const previewText = (thread: MessengerThread, ownUserId: number): string => {
    const chat = lastChatMessage(thread);

    if (!chat) return '';

    const body = chat.message.startsWith(HABBICON_PREFIX) ? localizeWithFallback('messenger.preview.habbicon', 'Habbicon') : chat.message;

    return chat.senderId === ownUserId ? localizeWithFallback('messenger.preview.you', 'Tu: %MESSAGE%', ['MESSAGE'], [body]) : body;
};

export const FriendsMessengerView: FC<{}> = (props) => {
    // one pear phone for every app: the messenger is visible while it holds the phone
    const isVisible = usePearPhoneStore((state) => state.app === 'messenger');
    const [lastThreadId, setLastThreadId] = useState(-1);
    const [screen, setScreen] = useState<MessengerScreen>('list');
    const [messageText, setMessageText] = useState('');
    const [isHabbiconPickerVisible, setIsHabbiconPickerVisible] = useState(false);
    const [isHabbiconHubVisible, setIsHabbiconHubVisible] = useState(false);
    const habbiconCatalog = useHabbiconCatalog();
    const [searchText, setSearchText] = useState('');
    const {
        visibleThreads = [],
        activeThread = null,
        getMessageThread = null,
        sendMessage = null,
        deleteMessage = null,
        clearConversation = null,
        setActiveThreadId = null,
        typingUserIds = [],
        sendTypingStatus = null
    } = useMessenger();
    const { getFriend = null, onlineFriends = [], offlineFriends = [] } = useFriends();
    const { report = null } = useHelp();
    const { showConfirm = null } = useNotification();
    const { settings, translateOutgoing } = useTranslation();
    const phoneRef = useRef<HTMLDivElement>(null);
    const messagesBox = useRef<HTMLDivElement>(null);
    const isTypingRef = useRef<boolean>(false);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
    const zoom = useWindowFitZoom(phoneRef, isVisible);

    const stopTyping = () => {
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = null;
        }

        if (isTypingRef.current && activeThread && activeThread.participant && activeThread.participant.id > 0) {
            sendTypingStatus(activeThread.participant.id, false);
        }

        isTypingRef.current = false;
    };

    const handleInputChange = (value: string) => {
        setMessageText(value);

        const peerId = activeThread && activeThread.participant ? activeThread.participant.id : 0;

        if (peerId <= 0) return;

        if (!value.length) {
            stopTyping();
            return;
        }

        if (!isTypingRef.current) {
            sendTypingStatus(peerId, true);
            isTypingRef.current = true;
        }

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => stopTyping(), 4000);
    };

    const openThread = (thread: MessengerThread) => {
        setSearchText('');
        setScreen('list');
        setActiveThreadId(thread.threadId);
    };

    const openFriendThread = (friend: MessengerFriend) => {
        const thread = getMessageThread(friend.id);

        if (thread) openThread(thread);
    };

    const backToList = () => {
        setSearchText('');
        setLastThreadId(-1);
        setActiveThreadId(-1);
        setScreen('list');
    };

    const switchScreen = (next: MessengerScreen) => {
        setSearchText('');
        setScreen(next);
    };

    const followFriend = () => activeThread && activeThread.participant && SendMessageComposer(new FollowFriendMessageComposer(activeThread.participant.id));
    const openProfile = () => activeThread && activeThread.participant && GetUserProfile(activeThread.participant.id);
    const confirmClearConversation = () => {
        if (!activeThread || !clearConversation) return;

        const thread = activeThread;

        showConfirm?.(
            LocalizeText('messenger.clear_conversation.confirm', ['FRIEND_NAME'], [thread.participant.name]),
            () => clearConversation(thread),
            null,
            LocalizeText('messenger.clear_conversation'),
            null,
            LocalizeText('messenger.clear_conversation')
        );
    };

    const send = async () => {
        if (!activeThread || !messageText.length) return;

        stopTyping();

        const trimmedText = messageText.trimStart();
        const shouldTranslateOutgoing = settings.enabled && !!trimmedText.length && trimmedText.charAt(0) !== ':';

        if (!shouldTranslateOutgoing) {
            sendMessage(activeThread, GetSessionDataManager().userId, messageText);
            setMessageText('');
            return;
        }

        const translation = await translateOutgoing(messageText);

        if (translation && translation.translatedText?.length && translation.translatedText.length <= 255) {
            sendMessage(activeThread, GetSessionDataManager().userId, translation.translatedText, 0, null, undefined, translation);
            setMessageText('');
            return;
        }

        sendMessage(activeThread, GetSessionDataManager().userId, messageText);

        setMessageText('');
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') return;

        void send();
    };

    const sendHabbicon = (habbiconId: number, keepOpen = false) => {
        if (!activeThread || habbiconId <= 0) return;

        sendMessage(activeThread, GetSessionDataManager().userId, `${HABBICON_PREFIX}${habbiconId}`);
        if (!keepOpen) setIsHabbiconPickerVisible(false);
    };

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length === 2) {
                    if (parts[1] === 'open') {
                        openPearPhoneApp('messenger');

                        return;
                    }

                    if (parts[1] === 'toggle') {
                        if (getPearPhoneApp() === 'messenger') closePearPhone();
                        else openPearPhoneApp('messenger');

                        return;
                    }

                    const participantId = parseInt(parts[1]);
                    const friend = getFriend(participantId);
                    if (!friend) return;

                    // Staff Chat (participantId -1) and direct chats resolve the same
                    // way — one path, so both open in the same messenger window.
                    const thread = getMessageThread(participantId);

                    if (!thread) return;

                    openThread(thread);
                    openPearPhoneApp('messenger');
                }
            },
            eventUrlPrefix: 'friends-messenger/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [getFriend, getMessageThread, setActiveThreadId]);

    useEffect(() => {
        if (isVisible) requestMessengerNotificationPermission();
    }, [isVisible]);

    useEffect(() => {
        if (!isVisible || !activeThread) return;
        if (!messagesBox.current) return;

        messagesBox.current.scrollTop = messagesBox.current.scrollHeight;
    }, [isVisible, activeThread]);

    useEffect(() => {
        return () => {
            stopTyping();
        };
    }, [activeThread]);

    // the phone reopens on the chat it was closed on; otherwise it lands on the list
    useEffect(() => {
        if (isVisible && !activeThread && lastThreadId > 0) {
            setActiveThreadId(lastThreadId);

            return;
        }

        if (!isVisible && activeThread) {
            setLastThreadId(activeThread.threadId);
            setActiveThreadId(-1);
        }
    }, [isVisible, activeThread, lastThreadId, setActiveThreadId]);

    const searchQuery = searchText.trim().toLowerCase();
    // a thread matches on the friend's name or on any message of the conversation
    const filteredThreads = useMemo(
        () =>
            (!searchQuery ? visibleThreads : visibleThreads.filter((thread) => thread.participant.name.toLowerCase().includes(searchQuery) || thread.groups.some((group) => group.userId && groupMatchesSearch(group, searchQuery))))
                .slice()
                .sort((a, b) => threadSortKey(b) - threadSortKey(a)),
        [visibleThreads, searchQuery]
    );
    const filteredFriends = useMemo(() => {
        const friends = [...onlineFriends, ...offlineFriends];

        return !searchQuery ? friends : friends.filter((friend) => friend.name.toLowerCase().includes(searchQuery));
    }, [onlineFriends, offlineFriends, searchQuery]);

    if (!isVisible) return null;

    const liveFriend = (participant: MessengerFriend) => (participant.id > 0 ? getFriend(participant.id) : null);
    const isOnline = (participant: MessengerFriend) => !!liveFriend(participant)?.online;

    const renderHead = (participant: MessengerFriend, size: number) => {
        const friend = liveFriend(participant);

        return isStaffChatIdentity(participant) ? (
            <StaffChatFrankIconView size={size} className="staff-chat-frank" />
        ) : (
            <LayoutAvatarImageView
                figure={resolveAvatarFigure(friend?.figure || participant.figure, friend?.gender ?? participant.gender)}
                headOnly={true}
                compactHead={true}
                compactHeadSize={size}
                compactHeadPadding={inscribedHeadPadding(size)}
                direction={participant.id < 0 ? 3 : 2}
            />
        );
    };

    const ownUserId = GetSessionDataManager().userId;
    const isPeerTyping = !!activeThread && activeThread.participant && activeThread.participant.id > 0 && typingUserIds.indexOf(activeThread.participant.id) >= 0;
    const presenceText = (participant: MessengerFriend) => (isOnline(participant) ? localizeWithFallback('messenger.status.online', 'Online') : localizeWithFallback('messenger.status.offline', 'Offline'));
    const searchPlaceholder = activeThread
        ? localizeWithFallback('messenger.search.placeholder.messages', 'Cerca nei messaggi')
        : screen === 'new'
          ? localizeWithFallback('messenger.search.placeholder.friends', 'Cerca un amico')
          : localizeWithFallback('messenger.search.placeholder', 'Cerca un amico o un messaggio');

    return (
        <>
            <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
                <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="messenger" className="nitro-messenger-phone" onHome={() => openPearPhoneApp('home')}>
                    <div className="nitro-camera-phone__header nitro-messenger-phone__header">
                        <span className="nitro-camera-phone__heading">{localizeWithFallback('messenger.phone.title', HotelAppName('messenger'))}</span>
                    </div>
                    <div className="nitro-messenger-phone__search">
                        <PearPhoneIcons.Search />
                        <input
                            className="nitro-messenger-phone__search-input"
                            type="text"
                            maxLength={64}
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            value={searchText}
                            onChange={(event) => setSearchText(event.target.value)}
                        />
                        {searchText.length > 0 && (
                            <button type="button" className="nitro-messenger-phone__search-clear" aria-label={LocalizeText('generic.clear')} onClick={() => setSearchText('')}>
                                <PearPhoneIcons.Close />
                            </button>
                        )}
                    </div>

                    {!activeThread && screen === 'list' && (
                        <>
                            <div className="nitro-messenger-phone__toolbar">
                                <span className="nitro-messenger-phone__toolbar-title">{localizeWithFallback('messenger.list.title', 'Chat')}</span>
                                <button type="button" className="nitro-messenger-phone__new-chat" data-action="new-chat" onClick={() => switchScreen('new')}>
                                    <PearPhoneIcons.Pencil />
                                    <span>{localizeWithFallback('messenger.new_chat', 'Nuova chat')}</span>
                                </button>
                            </div>
                            <div className="nitro-messenger-phone__list has-classic-scrollbar">
                                {filteredThreads.map((thread) => {
                                    const last = lastChatMessage(thread);

                                    return (
                                        <button
                                            key={thread.threadId}
                                            type="button"
                                            data-participant-id={thread.participant.id}
                                            className={`nitro-messenger-phone__row${thread.unread ? ' nitro-messenger-phone__row--unread' : ''}`}
                                            onClick={() => openThread(thread)}
                                        >
                                            <div className="nitro-messenger-phone__row-head">
                                                {renderHead(thread.participant, LIST_HEAD_SIZE)}
                                                {isOnline(thread.participant) && <span className="nitro-messenger-phone__presence" />}
                                            </div>
                                            <div className="nitro-messenger-phone__row-body">
                                                <div className="nitro-messenger-phone__row-line">
                                                    <span className="nitro-messenger-phone__row-name">{thread.participant.name}</span>
                                                    {last && <span className="nitro-messenger-phone__row-time">{formatListTime(chatSentAt(last))}</span>}
                                                </div>
                                                <div className="nitro-messenger-phone__row-line">
                                                    <span className="nitro-messenger-phone__row-preview">{previewText(thread, ownUserId)}</span>
                                                    {thread.unreadCount > 0 && <span className="nitro-messenger-phone__badge">{thread.unreadCount}</span>}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                                {!filteredThreads.length && (
                                    <div className="nitro-messenger-phone__empty">
                                        {searchQuery
                                            ? localizeWithFallback('messenger.search.no_messages', 'Nessun messaggio trovato')
                                            : localizeWithFallback('messenger.list.empty', 'Nessuna chat: tocca «Nuova chat» per scrivere a un amico.')}
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {!activeThread && screen === 'new' && (
                        <>
                            <div className="nitro-messenger-phone__toolbar">
                                <button type="button" className="nitro-messenger-phone__back" data-action="back" aria-label={localizeWithFallback('messenger.back', 'Indietro')} onClick={() => switchScreen('list')}>
                                    <PearPhoneIcons.Chevron />
                                </button>
                                <span className="nitro-messenger-phone__toolbar-title">{localizeWithFallback('messenger.new_chat', 'Nuova chat')}</span>
                            </div>
                            <div className="nitro-messenger-phone__list has-classic-scrollbar">
                                {filteredFriends.map((friend) => (
                                    <button key={friend.id} type="button" data-friend-id={friend.id} className="nitro-messenger-phone__row" onClick={() => openFriendThread(friend)}>
                                        <div className="nitro-messenger-phone__row-head">
                                            {renderHead(friend, LIST_HEAD_SIZE)}
                                            {friend.online && <span className="nitro-messenger-phone__presence" />}
                                        </div>
                                        <div className="nitro-messenger-phone__row-body">
                                            <div className="nitro-messenger-phone__row-line">
                                                <span className="nitro-messenger-phone__row-name">{friend.name}</span>
                                            </div>
                                            <div className="nitro-messenger-phone__row-line">
                                                <span className={`nitro-messenger-phone__row-preview${friend.online ? ' nitro-messenger-phone__row-preview--online' : ''}`}>
                                                    {friend.online ? localizeWithFallback('messenger.status.online', 'Online') : localizeWithFallback('messenger.status.offline', 'Offline')}
                                                </span>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                                {!filteredFriends.length && <div className="nitro-messenger-phone__empty">{localizeWithFallback('messenger.new_chat.empty', 'Nessun amico trovato')}</div>}
                            </div>
                        </>
                    )}

                    {activeThread && (
                        <>
                            <div className="nitro-messenger-phone__thread">
                                <button type="button" className="nitro-messenger-phone__back" data-action="back" aria-label={localizeWithFallback('messenger.back', 'Indietro')} onClick={backToList}>
                                    <PearPhoneIcons.Chevron />
                                </button>
                                <div className="nitro-messenger-phone__thread-head">{renderHead(activeThread.participant, THREAD_HEAD_SIZE)}</div>
                                <div className="nitro-messenger-phone__thread-text">
                                    <span className="nitro-messenger-phone__thread-name">{activeThread.participant.name}</span>
                                    {activeThread.participant.id > 0 && (
                                        <span className={`nitro-messenger-phone__thread-status${isPeerTyping ? ' nitro-messenger-phone__thread-status--typing' : ''}`}>
                                            {isPeerTyping ? LocalizeText('messenger.typing', ['FRIEND_NAME'], [activeThread.participant.name]) : presenceText(activeThread.participant)}
                                        </span>
                                    )}
                                </div>
                                {activeThread.participant.id > 0 && (
                                    <div className="nitro-messenger-phone__actions">
                                        <button
                                            type="button"
                                            className="nitro-messenger-phone__action"
                                            aria-label={LocalizeText('friendlist.tip.follow')}
                                            title={LocalizeText('friendlist.tip.follow')}
                                            onClick={followFriend}
                                        >
                                            <PearPhoneIcons.Follow />
                                        </button>
                                        <button
                                            type="button"
                                            className="nitro-messenger-phone__action"
                                            aria-label={LocalizeText('infostand.profile.link.tooltip')}
                                            title={LocalizeText('infostand.profile.link.tooltip')}
                                            onClick={openProfile}
                                        >
                                            <PearPhoneIcons.User />
                                        </button>
                                        <button
                                            type="button"
                                            className="nitro-messenger-phone__action nitro-messenger-phone__action--danger"
                                            aria-label={LocalizeText('messenger.clear_conversation')}
                                            title={LocalizeText('messenger.clear_conversation')}
                                            onClick={confirmClearConversation}
                                        >
                                            <PearPhoneIcons.Trash />
                                        </button>
                                        <button
                                            type="button"
                                            className="nitro-messenger-phone__action nitro-messenger-phone__action--danger"
                                            aria-label={LocalizeText('messenger.window.button.report')}
                                            title={LocalizeText('messenger.window.button.report')}
                                            onClick={() => report(ReportType.IM, { reportedUserId: activeThread.participant.id })}
                                        >
                                            <PearPhoneIcons.Flag />
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div ref={messagesBox} className="nitro-messenger-phone__messages has-classic-scrollbar">
                                <FriendsMessengerThreadView thread={activeThread} filter={searchQuery} onDeleteMessage={deleteMessage} />
                            </div>

                            {isHabbiconPickerVisible && (
                                <FriendsMessengerHabbiconPickerView
                                    onClose={() => setIsHabbiconPickerVisible(false)}
                                    onOpenHub={() => {
                                        setIsHabbiconPickerVisible(false);
                                        setIsHabbiconHubVisible(true);
                                    }}
                                    onSelect={sendHabbicon}
                                />
                            )}
                        </>
                    )}
                    <div className="nitro-messenger-phone__bottom">
                        <button type="button" className="nitro-camera-phone__round nitro-messenger-phone__close" aria-label={LocalizeText('generic.close')} title={LocalizeText('generic.close')} onClick={() => closePearPhone()}>
                            <PearPhoneIcons.Close />
                        </button>
                        {activeThread && (
                            <div className="nitro-messenger-phone__compose" data-no-drag="true">
                                <input
                                    className="nitro-messenger-phone__input"
                                    maxLength={255}
                                    placeholder={LocalizeText('messenger.window.input.default', ['FRIEND_NAME'], [activeThread.participant.name])}
                                    type="text"
                                    value={messageText}
                                    onChange={(event) => handleInputChange(event.target.value)}
                                    onKeyDown={onKeyDown}
                                />
                                <button
                                    type="button"
                                    className="nitro-messenger-phone__habbicon"
                                    aria-label={LocalizeText('messenger.habbicons.tooltip')}
                                    title={LocalizeText('messenger.habbicons.tooltip')}
                                    onClick={() => setIsHabbiconPickerVisible((value) => !value)}
                                >
                                    <img alt="" src={HabbiconsDmIcon} />
                                </button>
                                <button
                                    type="button"
                                    className="nitro-messenger-phone__send"
                                    aria-label={LocalizeText('widgets.chatinput.say')}
                                    title={LocalizeText('widgets.chatinput.say')}
                                    disabled={!messageText.length}
                                    onClick={() => void send()}
                                >
                                    <PearPhoneIcons.Send />
                                </button>
                            </div>
                        )}
                    </div>
                </PearPhoneShell>
            </DraggableWindow>
            {isHabbiconHubVisible && habbiconCatalog.baseUrl && (
                <HabbiconHubView
                    baseUrl={habbiconCatalog.baseUrl}
                    favoriteIds={habbiconCatalog.favoriteIds}
                    sets={habbiconCatalog.sets}
                    onClose={() => setIsHabbiconHubVisible(false)}
                    onToggleFavorite={habbiconCatalog.toggleFavorite}
                />
            )}
        </>
    );
};
