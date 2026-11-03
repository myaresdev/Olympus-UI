import { CreateLinkEvent, GramPostUpdateEvent } from '@olympus/renderer';
import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { applyGramPostUpdate, fetchGramFeed, GramPost, GramPostUpdate, LocalizeText, sendGramLike } from '../../../api';
import { DraggableWindow, DraggableWindowPosition } from '../../../common';
import { useWindowFitZoom } from '../../../common/card/useWindowFitZoom';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { PearPhoneShell } from '../../../common/phone/PearPhoneShell';
import { useMessageEvent } from '../../../hooks';
import { closePearPhone, openPearPhoneApp, PEAR_PHONE_WINDOW_KEY, usePearPhoneStore } from '../../../state/pearPhone';
import { GramCommentsView } from './GramCommentsView';
import { GramPostCard } from './GramPostCard';
import { GramProfileView } from './GramProfileView';
import { gramText } from './gramTexts';

type GramScreen =
    | { kind: 'feed' }
    | { kind: 'post'; post: GramPost; from: GramScreen }
    | { kind: 'profile'; userId: number; username: string; figure: string };

/**
 * The "%hotel%gram" phone app: the photos published from the camera as a feed with likes
 * and comments, plus a per-user grid. Runs in the shared pear phone like the messenger.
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
    const phoneRef = useRef<HTMLDivElement>(null);
    const zoom = useWindowFitZoom(phoneRef, isVisible);

    const loadFeed = useCallback(async () => {
        setPosts(null);
        setFailed(false);
        setPage(0);

        try {
            const feed = await fetchGramFeed(0);

            setPosts(feed.posts);
            setHasMore(feed.hasMore);
        } catch {
            setFailed(true);
        }
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        setScreen({ kind: 'feed' });
        void loadFeed();
    }, [isVisible, loadFeed]);

    useMessageEvent<GramPostUpdateEvent>(GramPostUpdateEvent, (event) => {
        const update = event.getParser().data;

        setLastUpdate(update);
        setPosts((current) => (current ? applyGramPostUpdate(current, update) : current));
        setScreen((current) => (current.kind === 'post' && current.post.photoId === update.photoId
            ? { ...current, post: { ...current.post, likeCount: update.likeCount, commentCount: update.commentCount, likedByMe: update.likedByMe } }
            : current));
    });

    if (!isVisible) return null;

    const loadMore = async () => {
        if (loadingMore) return;

        const next = page + 1;

        setLoadingMore(true);

        try {
            const feed = await fetchGramFeed(next);

            setPosts((current) => [...(current ?? []), ...feed.posts]);
            setHasMore(feed.hasMore);
            setPage(next);
        } catch {
            setFailed(true);
        } finally {
            setLoadingMore(false);
        }
    };

    const toggleLike = (post: GramPost) => sendGramLike(post.photoId, !post.likedByMe);
    const openPost = (post: GramPost) => setScreen((current) => ({ kind: 'post', post, from: current.kind === 'post' ? current.from : current }));
    const openProfile = (post: GramPost) => setScreen({ kind: 'profile', userId: post.userId, username: post.username, figure: post.figure });
    const goToRoom = (post: GramPost) => CreateLinkEvent(`navigator/goto/${post.roomId}`);
    const goBack = () => setScreen((current) => (current.kind === 'post' ? current.from : { kind: 'feed' }));

    const cardActions = { onToggleLike: toggleLike, onOpenComments: openPost, onOpenProfile: openProfile, onGoToRoom: goToRoom };

    const heading = screen.kind === 'feed' ? gramText.title() : screen.kind === 'profile' ? screen.username : gramText.comments();

    return (
        <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
            <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="gram" className="nitro-gram" onHome={() => openPearPhoneApp('home')}>
                <div className="nitro-camera-phone__header nitro-gram__header">
                    {screen.kind !== 'feed' && (
                        <button type="button" className="nitro-gram__back" aria-label={gramText.back()} title={gramText.back()} onClick={goBack}>
                            <PearPhoneIcons.Chevron />
                        </button>
                    )}
                    <span className="nitro-camera-phone__heading">{heading}</span>
                    {screen.kind === 'feed' && (
                        <button type="button" className="nitro-gram__refresh" aria-label={gramText.refresh()} title={gramText.refresh()} onClick={() => void loadFeed()}>
                            {gramText.refresh()}
                        </button>
                    )}
                </div>

                {screen.kind === 'feed' && (
                    <div className="nitro-gram__feed has-classic-scrollbar">
                        {failed && <div className="nitro-gram__notice">{gramText.error()}</div>}
                        {!failed && posts === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                        {posts !== null && posts.length === 0 && <div className="nitro-gram__notice">{gramText.empty()}</div>}
                        {posts?.map((post) => <GramPostCard key={post.photoId} post={post} {...cardActions} />)}
                        {hasMore && !failed && (
                            <button type="button" className="nitro-gram__more" disabled={loadingMore} onClick={() => void loadMore()}>{gramText.loadMore()}</button>
                        )}
                    </div>
                )}

                {screen.kind === 'post' && (
                    <GramCommentsView post={screen.post} onToggleLike={toggleLike} onOpenProfile={openProfile} onGoToRoom={goToRoom} />
                )}

                {screen.kind === 'profile' && (
                    <GramProfileView userId={screen.userId} username={screen.username} figure={screen.figure} onOpenPost={openPost} lastUpdate={lastUpdate} />
                )}

                <div className="nitro-gram__bottom">
                    <button type="button" className="nitro-camera-phone__round nitro-gram__close" aria-label={LocalizeText('generic.close')} title={LocalizeText('generic.close')} onClick={() => closePearPhone()}>
                        <PearPhoneIcons.Close />
                    </button>
                </div>
            </PearPhoneShell>
        </DraggableWindow>
    );
};
