import { AddLinkEventTracker, FollowFriendMessageComposer, GetSessionDataManager, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { GetUserProfile, HotelAppName, localizeWithFallback, LocalizeText, ReportType, SendMessageComposer, useHabbiconCatalog } from '../../../../api';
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

/* the thread strip sits where the pear starts to widen: six 36px heads fit between the arrows */
const MESSENGER_VISIBLE_AVATARS = 6;
// Circles wide enough for a ~30px head sprite to sit inside them at its own size.
const TAB_HEAD_SIZE = 44;
const THREAD_HEAD_SIZE = 44;

export const FriendsMessengerView: FC<{}> = (props) => {
    // one pear phone for every app: the messenger is visible while it holds the phone
    const isVisible = usePearPhoneStore((state) => state.app === 'messenger');
    const [lastThreadId, setLastThreadId] = useState(-1);
    const [messageText, setMessageText] = useState('');
    const [isHabbiconPickerVisible, setIsHabbiconPickerVisible] = useState(false);
    const [isHabbiconHubVisible, setIsHabbiconHubVisible] = useState(false);
    const habbiconCatalog = useHabbiconCatalog();
    const [avatarStartIndex, setAvatarStartIndex] = useState(0);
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
    const { getFriend = null } = useFriends();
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

        sendMessage(activeThread, GetSessionDataManager().userId, `\uE000${habbiconId}`);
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

                    setActiveThreadId(thread.threadId);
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

    useEffect(() => {
        if (isVisible && !activeThread) {
            if (lastThreadId > 0) {
                setActiveThreadId(lastThreadId);
            } else {
                if (visibleThreads.length > 0) setActiveThreadId(visibleThreads[0].threadId);
            }

            return;
        }

        if (!isVisible && activeThread) {
            setLastThreadId(activeThread.threadId);
            setActiveThreadId(-1);
        }
    }, [isVisible, activeThread, lastThreadId, visibleThreads, setActiveThreadId]);

    const searchQuery = searchText.trim().toLowerCase();
    // a thread matches on the friend's name or on any message of the conversation
    const filteredThreads = useMemo(
        () => (!searchQuery ? visibleThreads : visibleThreads.filter((thread) => thread.participant.name.toLowerCase().includes(searchQuery) || thread.groups.some((group) => group.userId && groupMatchesSearch(group, searchQuery)))),
        [visibleThreads, searchQuery]
    );

    useEffect(() => {
        const maximumStart = Math.max(0, filteredThreads.length - MESSENGER_VISIBLE_AVATARS);
        const activeIndex = activeThread ? filteredThreads.findIndex((thread) => thread.threadId === activeThread.threadId) : -1;

        setAvatarStartIndex((current) => {
            const clamped = Math.min(current, maximumStart);

            if (activeIndex < 0) return clamped;
            if (activeIndex < clamped) return activeIndex;
            if (activeIndex >= clamped + MESSENGER_VISIBLE_AVATARS) return Math.min(activeIndex - MESSENGER_VISIBLE_AVATARS + 1, maximumStart);

            return clamped;
        });
    }, [activeThread, filteredThreads]);

    const maximumAvatarStart = Math.max(0, filteredThreads.length - MESSENGER_VISIBLE_AVATARS);
    const displayedThreads = filteredThreads.slice(avatarStartIndex, avatarStartIndex + MESSENGER_VISIBLE_AVATARS);
    const scrollAvatars = (direction: -1 | 1) => setAvatarStartIndex((current) => Math.max(0, Math.min(maximumAvatarStart, current + direction)));

    if (!isVisible) return null;

    const threadFigure = (thread: (typeof visibleThreads)[number]) => {
        const liveFriend = thread.participant.id > 0 ? getFriend(thread.participant.id) : null;

        return resolveAvatarFigure(liveFriend?.figure || thread.participant.figure, liveFriend?.gender ?? thread.participant.gender);
    };

    const renderHead = (thread: (typeof visibleThreads)[number], size: number) =>
        isStaffChatIdentity(thread.participant) ? (
            <StaffChatFrankIconView size={size} className="staff-chat-frank" />
        ) : (
            <LayoutAvatarImageView
                figure={threadFigure(thread)}
                headOnly={true}
                compactHead={true}
                compactHeadSize={size}
                compactHeadPadding={inscribedHeadPadding(size)}
                direction={thread.participant.id < 0 ? 3 : 2}
            />
        );

    const isPeerTyping = !!activeThread && activeThread.participant && activeThread.participant.id > 0 && typingUserIds.indexOf(activeThread.participant.id) >= 0;

    return (
        <>
            <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
                <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="messenger" className="nitro-messenger-phone" onHome={() => openPearPhoneApp('home')}>
                    <div className="nitro-camera-phone__header nitro-messenger-phone__header">
                        <span className="nitro-camera-phone__heading">{localizeWithFallback('messenger.phone.title', HotelAppName('messenger'))}</span>
                        <span className="nitro-camera-phone__subheading">({visibleThreads.length})</span>
                    </div>
                    <div className="nitro-messenger-phone__search">
                        <PearPhoneIcons.Search />
                        <input
                            className="nitro-messenger-phone__search-input"
                            type="text"
                            maxLength={64}
                            placeholder={localizeWithFallback('messenger.search.placeholder', 'Cerca un amico o un messaggio')}
                            aria-label={localizeWithFallback('messenger.search.placeholder', 'Cerca un amico o un messaggio')}
                            value={searchText}
                            onChange={(event) => setSearchText(event.target.value)}
                        />
                        {searchText.length > 0 && (
                            <button type="button" className="nitro-messenger-phone__search-clear" aria-label={LocalizeText('generic.clear')} onClick={() => setSearchText('')}>
                                <PearPhoneIcons.Close />
                            </button>
                        )}
                    </div>
                    <div className="nitro-messenger-phone__tabs">
                        <button
                            type="button"
                            className="nitro-messenger-phone__arrow nitro-messenger-phone__arrow--prev"
                            data-action="scroll-left"
                            aria-label={LocalizeText('generic.previous')}
                            disabled={avatarStartIndex === 0}
                            onClick={() => scrollAvatars(-1)}
                        >
                            <PearPhoneIcons.Chevron />
                        </button>
                        <div className="nitro-messenger-phone__strip">
                            {displayedThreads.map((thread) => (
                                <button
                                    key={thread.threadId}
                                    type="button"
                                    data-participant-id={thread.participant.id}
                                    className={`nitro-messenger-phone__tab${activeThread === thread ? ' nitro-messenger-phone__tab--active' : ''}${thread.unread ? ' nitro-messenger-phone__tab--unread' : ''}`}
                                    aria-label={thread.participant.name}
                                    aria-selected={activeThread === thread}
                                    title={thread.participant.name}
                                    onClick={() => setActiveThreadId(thread.threadId)}
                                >
                                    {renderHead(thread, TAB_HEAD_SIZE)}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            className="nitro-messenger-phone__arrow nitro-messenger-phone__arrow--next"
                            data-action="scroll-right"
                            aria-label={LocalizeText('generic.next')}
                            disabled={avatarStartIndex >= maximumAvatarStart}
                            onClick={() => scrollAvatars(1)}
                        >
                            <PearPhoneIcons.Chevron />
                        </button>
                    </div>

                    {activeThread && (
                        <>
                            <div className="nitro-messenger-phone__thread">
                                <div className="nitro-messenger-phone__thread-head">{renderHead(activeThread, THREAD_HEAD_SIZE)}</div>
                                <span className="nitro-messenger-phone__thread-name">
                                    {LocalizeText('messenger.window.separator', ['FRIEND_NAME'], [activeThread.participant.name])}
                                </span>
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

                            {isPeerTyping && (
                                <div className="nitro-messenger-phone__typing messenger-typing-indicator">
                                    {LocalizeText('messenger.typing', ['FRIEND_NAME'], [activeThread.participant.name])}
                                </div>
                            )}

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
                    {!activeThread && (
                        <div className="nitro-messenger-phone__empty">
                            {localizeWithFallback('messenger.phone.empty', 'Nessuna chat aperta: scegli un amico dalla lista per iniziare.')}
                        </div>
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
