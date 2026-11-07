import { CreateLinkEvent, GetSessionDataManager, GramNewPostEvent, GramPostUpdateEvent } from '@olympus/renderer';
import { FC, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { applyGramPostUpdate, fetchGramFeed, GRAM_FRIENDS_FEED, GramFeedPage, GramPost, GramPostUpdate, LocalizeText, sendGramLike } from '../../../api';
import { DraggableWindow, DraggableWindowPosition, LayoutAvatarImageView } from '../../../common';
import { useWindowFitZoom } from '../../../common/card/useWindowFitZoom';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { PearPhoneShell } from '../../../common/phone/PearPhoneShell';
import { useMessageEvent } from '../../../hooks';
import { closePearPhone, openPearPhoneApp, PEAR_PHONE_WINDOW_KEY, usePearPhoneStore } from '../../../state/pearPhone';
import { GramCommentsView } from './GramCommentsView';
import { GramCreateStep, GramCreateView } from './GramCreateView';
import { GramExploreView } from './GramExploreView';
import { GramPostCard } from './GramPostCard';
import { GramProfileView } from './GramProfileView';
import { gramText } from './gramTexts';

type GramScreen =
    | { kind: 'feed' }
    | { kind: 'explore' }
    | { kind: 'view'; post: GramPost; from: GramScreen }
    | { kind: 'post'; post: GramPost; from: GramScreen }
    | { kind: 'profile'; userId: number; username: string; figure: string }
    | { kind: 'create'; step: GramCreateStep };

type GramTab = 'home' | 'search' | 'me';

interface FeedScroll {
    /** Index of the post filling the belly (one post per screen). */
    index: number;
    /** 0..1 position of the scroll thumb along the track. */
    progress: number;
    /** Share of the whole feed that fits on screen: the thumb height. */
    visible: number;
}

const STORY_HEAD_SIZE = 34;
const STORY_COUNT = 5;
const TAB_HEAD_SIZE = 22;
const MIN_THUMB_PERCENT = 14;
const INITIAL_SCROLL: FeedScroll = { index: 0, progress: 0, visible: 1 };

const measureFeed = (feed: HTMLElement): FeedScroll => {
    const range = feed.scrollHeight - feed.clientHeight;

    return {
        index: feed.clientHeight > 0 ? Math.round(feed.scrollTop / feed.clientHeight) : 0,
        progress: range > 0 ? Math.min(1, feed.scrollTop / range) : 0,
        visible: feed.scrollHeight > 0 ? feed.clientHeight / feed.scrollHeight : 1
    };
};

/** The authors of the loaded page, once each, newest first: the "stories" strip in the neck of the phone. */
const storyAuthors = (posts: GramPost[]): GramPost[] => {
    const seen = new Set<number>();

    return posts.filter((post) => {
        if (seen.has(post.userId)) return false;

        seen.add(post.userId);

        return true;
    }).slice(0, STORY_COUNT);
};

const withCounters = (post: GramPost, update: GramPostUpdate): GramPost =>
    (post.postId === update.postId ? { ...post, likeCount: update.likeCount, commentCount: update.commentCount, likedByMe: update.likedByMe } : post);

/**
 * The "%hotel%gram" phone app: the home feed (the player, the friends and the followed users) one
 * post per screen, the lens (user search + the hotel's posts by popularity), profiles with follows,
 * and the "+" screen to publish. Runs in the shared pear phone like the messenger.
 */
export const GramView: FC = () => {
    const isVisible = usePearPhoneStore((state) => state.app === 'gram');
    const [screen, setScreen] = useState<GramScreen>({ kind: 'feed' });
    const [posts, setPosts] = useState<GramPost[]>(null);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);
    const [failed, setFailed] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [lastUpdate, setLastUpdate] = useState<GramPostUpdate>(null);
    const [scroll, setScroll] = useState<FeedScroll>(INITIAL_SCROLL);
    const phoneRef = useRef<HTMLDivElement>(null);
    const feedRef = useRef<HTMLDivElement>(null);
    const keepPlace = useRef(false);
    const zoom = useWindowFitZoom(phoneRef, isVisible);

    const showFeed = (feed: GramFeedPage) => {
        setPosts(feed.posts);
        setHasMore(feed.hasMore);
        setPage(0);
        setFailed(false);
    };

    const loadFeed = useCallback(async () => {
        setPosts(null);
        setFailed(false);
        setPage(0);

        try {
            showFeed(await fetchGramFeed(0, GRAM_FRIENDS_FEED));
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        setScreen({ kind: 'feed' });
        void loadFeed();
    }, [isVisible, loadFeed]);

    /* a post queued on top while the reader is further down must not shove the screen they are on */
    useLayoutEffect(() => {
        const feed = feedRef.current;

        if (!feed) return;

        if (keepPlace.current) {
            keepPlace.current = false;
            feed.scrollTop += feed.clientHeight;
        }

        setScroll(measureFeed(feed));
    }, [posts, hasMore]);

    useMessageEvent<GramPostUpdateEvent>(GramPostUpdateEvent, (event) => {
        const update = event.getParser().data;

        setLastUpdate(update);
        setPosts((current) => (current ? applyGramPostUpdate(current, update) : current));
        setScreen((current) => ((current.kind === 'post' || current.kind === 'view') ? { ...current, post: withCounters(current.post, update) } : current));
    });

    useMessageEvent<GramNewPostEvent>(GramNewPostEvent, (event) => {
        const { post, inHome } = event.getParser().data;

        if (!inHome) return;

        setPosts((current) => {
            if (!current || current.some((item) => item.postId === post.postId)) return current;

            keepPlace.current = !!feedRef.current && feedRef.current.scrollTop > 0;

            return [post, ...current];
        });
    });

    if (!isVisible) return null;

    const loadMore = async () => {
        if (loadingMore) return;

        const next = page + 1;

        setLoadingMore(true);

        try {
            const feed = await fetchGramFeed(next, GRAM_FRIENDS_FEED);

            setPosts((current) => [...(current ?? []), ...feed.posts]);
            setHasMore(feed.hasMore);
            setPage(next);
        } catch {
            setFailed(true);
        } finally {
            setLoadingMore(false);
        }
    };

    const me = GetSessionDataManager();
    const toggleLike = (post: GramPost) => sendGramLike(post.postId, !post.likedByMe);
    const openComments = (post: GramPost) => setScreen((current) => ({ kind: 'post', post, from: current.kind === 'post' ? current.from : current }));
    const openPost = (post: GramPost) => setScreen((current) => ({ kind: 'view', post, from: current.kind === 'view' ? current.from : current }));
    const openProfile = (user: { userId: number; username: string; figure: string }) => setScreen({ kind: 'profile', userId: user.userId, username: user.username, figure: user.figure });
    const goToRoom = (post: GramPost) => CreateLinkEvent(`navigator/goto/${post.roomId}`);
    const goBack = () => setScreen((current) => {
        if (current.kind === 'post' || current.kind === 'view') return current.from;
        if (current.kind === 'create' && current.step !== 'pick') return { kind: 'create', step: 'pick' };

        return { kind: 'feed' };
    });
    const onPublished = (feed: GramFeedPage) => {
        showFeed(feed);
        setScreen({ kind: 'feed' });
    };
    const tab: GramTab = screen.kind === 'feed' ? 'home'
        : screen.kind === 'explore' ? 'search'
            : (screen.kind === 'profile' && screen.userId === me.userId) ? 'me'
                : null;
    const showTab = (next: GramTab) => {
        if (next === 'me') {
            setScreen({ kind: 'profile', userId: me.userId, username: me.userName, figure: me.figure });

            return;
        }

        if (next === 'search') {
            setScreen({ kind: 'explore' });

            return;
        }

        setScreen({ kind: 'feed' });

        if (failed) void loadFeed();
    };

    const cardActions = { onToggleLike: toggleLike, onOpenComments: openComments, onOpenProfile: openProfile, onGoToRoom: goToRoom };

    const heading = screen.kind === 'feed' ? gramText.title()
        : screen.kind === 'explore' ? gramText.tabSearch()
            : screen.kind === 'profile' ? screen.username
                : screen.kind === 'create' ? (screen.step === 'pick' ? gramText.create() : screen.step === 'photo' ? gramText.pickPhoto() : gramText.createText())
                    : screen.kind === 'view' ? gramText.post()
                        : gramText.comments();
    const stories = screen.kind === 'feed' && posts ? storyAuthors(posts).filter((post) => post.userId !== me.userId) : [];
    const screens = (posts?.length ?? 0) + ((hasMore && !failed) ? 1 : 0);
    const thumbPercent = Math.max(MIN_THUMB_PERCENT, Math.round(scroll.visible * 100));
    const tabs: { key: GramTab; label: string; icon: ReactNode }[] = [
        { key: 'home', label: gramText.tabHome(), icon: <PearPhoneIcons.Home /> },
        { key: 'search', label: gramText.tabSearch(), icon: <PearPhoneIcons.Search /> },
        {
            key: 'me',
            label: gramText.tabMe(),
            icon: (
                <span className="nitro-gram__head nitro-gram__head--tab">
                    <LayoutAvatarImageView figure={me.figure} headOnly={true} compactHead={true} compactHeadSize={TAB_HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(TAB_HEAD_SIZE)} direction={2} />
                </span>
            )
        }
    ];

    return (
        <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
            <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="gram" className="nitro-gram" onHome={() => openPearPhoneApp('home')}>
                <div className="nitro-camera-phone__header nitro-gram__header">
                    {screen.kind === 'feed' ? (
                        <>
                            <button type="button" className="nitro-gram__icon-key" aria-label={gramText.create()} title={gramText.create()} onClick={() => setScreen({ kind: 'create', step: 'pick' })}>
                                <PearPhoneIcons.Plus />
                            </button>
                            <span className="nitro-camera-phone__heading nitro-gram__heading nitro-gram__logo">{heading}</span>
                            <button type="button" className="nitro-gram__icon-key" aria-label={gramText.direct()} title={gramText.direct()} onClick={() => openPearPhoneApp('messenger')}>
                                <PearPhoneIcons.Direct />
                            </button>
                        </>
                    ) : (
                        <>
                            {screen.kind !== 'explore' && (
                                <button type="button" className="nitro-gram__icon-key" aria-label={gramText.back()} title={gramText.back()} onClick={goBack}>
                                    <PearPhoneIcons.Chevron />
                                </button>
                            )}
                            <span className="nitro-camera-phone__heading nitro-gram__heading">{heading}</span>
                        </>
                    )}
                </div>

                {screen.kind === 'feed' && (
                    <div className="nitro-gram__stories">
                        <button type="button" className="nitro-gram__story nitro-gram__story--me" title={gramText.yourStory()} onClick={() => setScreen({ kind: 'create', step: 'pick' })}>
                            <span className="nitro-gram__story-ring nitro-gram__story-ring--me">
                                <span className="nitro-gram__head">
                                    <LayoutAvatarImageView figure={me.figure} headOnly={true} compactHead={true} compactHeadSize={STORY_HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(STORY_HEAD_SIZE)} direction={2} />
                                </span>
                                <span className="nitro-gram__story-add" aria-hidden="true"><PearPhoneIcons.Plus /></span>
                            </span>
                            <span className="nitro-gram__story-name">{gramText.yourStory()}</span>
                        </button>
                        {stories.map((post) => (
                            <button key={post.userId} type="button" className="nitro-gram__story" title={post.username} onClick={() => openProfile(post)}>
                                <span className="nitro-gram__story-ring">
                                    <span className="nitro-gram__head">
                                        <LayoutAvatarImageView figure={post.figure} headOnly={true} compactHead={true} compactHeadSize={STORY_HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(STORY_HEAD_SIZE)} direction={2} />
                                    </span>
                                </span>
                                <span className="nitro-gram__story-name">{post.username}</span>
                            </button>
                        ))}
                    </div>
                )}

                {/* The feed stays mounted behind the other screens: coming back keeps the scroll position and the pictures. */}
                <div ref={feedRef} className="nitro-gram__feed" hidden={screen.kind !== 'feed'} onScroll={(event) => setScroll(measureFeed(event.currentTarget))}>
                    {failed && <div className="nitro-gram__notice">{gramText.error()}</div>}
                    {!failed && posts === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                    {posts !== null && posts.length === 0 && <div className="nitro-gram__notice">{gramText.emptyHome()}</div>}
                    {posts?.map((post) => <GramPostCard key={post.postId} post={post} {...cardActions} />)}
                    {hasMore && !failed && (
                        <div className="nitro-gram__more-slot">
                            <button type="button" className="nitro-gram__more" disabled={loadingMore} onClick={() => void loadMore()}>{gramText.loadMore()}</button>
                        </div>
                    )}
                </div>

                {/* one post per screen: a thin track at the side shows where you are, the chevron under the first post says there is more */}
                {screen.kind === 'feed' && screens > 1 && (
                    <>
                        <div className="nitro-gram__scroll" aria-hidden="true">
                            <span className="nitro-gram__scroll-thumb" style={{ height: `${thumbPercent}%`, top: `${Math.round(scroll.progress * (100 - thumbPercent))}%` }} />
                        </div>
                        <div className={`nitro-gram__hint${scroll.index > 0 ? ' nitro-gram__hint--seen' : ''}`} aria-hidden="true">
                            <PearPhoneIcons.Chevron />
                        </div>
                    </>
                )}

                {screen.kind === 'explore' && (
                    <GramExploreView onOpenPost={openPost} onOpenUser={openProfile} lastUpdate={lastUpdate} />
                )}

                {screen.kind === 'view' && (
                    <div className="nitro-gram__single">
                        <GramPostCard post={screen.post} {...cardActions} />
                    </div>
                )}

                {screen.kind === 'post' && (
                    <GramCommentsView post={screen.post} onToggleLike={toggleLike} onOpenProfile={openProfile} onGoToRoom={goToRoom} />
                )}

                {screen.kind === 'profile' && (
                    <GramProfileView userId={screen.userId} username={screen.username} figure={screen.figure} isMe={screen.userId === me.userId} onOpenPost={openPost} lastUpdate={lastUpdate} />
                )}

                {screen.kind === 'create' && (
                    <GramCreateView step={screen.step} onStep={(step) => setScreen({ kind: 'create', step })} onPublished={onPublished} />
                )}

                <div className="nitro-gram__bottom">
                    <button type="button" className="nitro-camera-phone__round nitro-gram__close" aria-label={LocalizeText('generic.close')} title={LocalizeText('generic.close')} onClick={() => closePearPhone()}>
                        <PearPhoneIcons.Close />
                    </button>
                    <nav className="nitro-gram__tabs">
                        {tabs.map((item) => (
                            <button key={item.key} type="button" className={`nitro-gram__tab${tab === item.key ? ' nitro-gram__tab--active' : ''}`} aria-pressed={tab === item.key} aria-label={item.label} title={item.label} onClick={() => showTab(item.key)}>
                                {item.icon}
                            </button>
                        ))}
                    </nav>
                    {(screen.kind === 'feed' || screen.kind === 'explore' || screen.kind === 'profile') && (
                        <button type="button" className="nitro-camera-phone__round nitro-gram__add" aria-label={gramText.create()} title={gramText.create()} onClick={() => setScreen({ kind: 'create', step: 'pick' })}>
                            <PearPhoneIcons.Plus />
                        </button>
                    )}
                </div>
            </PearPhoneShell>
        </DraggableWindow>
    );
};
