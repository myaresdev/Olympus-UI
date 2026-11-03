import { FC, useEffect, useState } from 'react';
import { applyGramPostUpdate, fetchGramFeed, GramPost, GramPostUpdate, isGramTextPost } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { gramText } from './gramTexts';

const HEAD_SIZE = 48;

export interface GramProfileViewProps {
    userId: number;
    username: string;
    figure: string;
    onOpenPost: (post: GramPost) => void;
    /** Counter pushes from the plugin, forwarded by the parent so the grid stays in sync. */
    lastUpdate: GramPostUpdate | null;
}

/** A user's posts as a three-column grid (texts as small cards); tapping one opens the post with its comments. */
export const GramProfileView: FC<GramProfileViewProps> = ({ userId, username, figure, onOpenPost, lastUpdate }) => {
    const [posts, setPosts] = useState<GramPost[]>(null);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let disposed = false;

        setPosts(null);
        setPage(0);
        setFailed(false);
        fetchGramFeed(0, userId)
            .then((feed) => {
                if (disposed) return;

                setPosts(feed.posts);
                setHasMore(feed.hasMore);
            })
            .catch(() => { if (!disposed) setFailed(true); });

        return () => { disposed = true; };
    }, [userId]);

    useEffect(() => {
        if (!lastUpdate) return;

        setPosts((current) => (current ? applyGramPostUpdate(current, lastUpdate) : current));
    }, [lastUpdate]);

    const loadMore = async () => {
        const next = page + 1;

        try {
            const feed = await fetchGramFeed(next, userId);

            setPosts((current) => [...(current ?? []), ...feed.posts]);
            setHasMore(feed.hasMore);
            setPage(next);
        } catch {
            setFailed(true);
        }
    };

    return (
        <div className="nitro-gram__profile">
            <div className="nitro-gram__profile-head">
                <span className="nitro-gram__head nitro-gram__head--large">
                    <LayoutAvatarImageView figure={figure} headOnly={true} compactHead={true} compactHeadSize={HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(HEAD_SIZE)} direction={2} />
                </span>
                <div className="nitro-gram__profile-meta">
                    <span className="nitro-gram__profile-name">{username}</span>
                    {posts !== null && <span className="nitro-gram__profile-count">{gramText.posts(posts.length)}{hasMore ? '+' : ''}</span>}
                </div>
            </div>
            <div className="nitro-gram__grid has-classic-scrollbar">
                {failed && <div className="nitro-gram__notice">{gramText.error()}</div>}
                {!failed && posts === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                {posts !== null && posts.length === 0 && <div className="nitro-gram__notice">{gramText.emptyProfile()}</div>}
                {posts?.map((post) => (
                    <button key={post.postId} type="button" className={`nitro-gram__thumb${isGramTextPost(post) ? ' nitro-gram__thumb--text' : ''}`} data-post-id={post.postId} title={gramText.comments()} onClick={() => onOpenPost(post)}>
                        {isGramTextPost(post) ? <span>{post.message}</span> : <img src={post.url} alt="" loading="lazy" draggable={false} />}
                    </button>
                ))}
                {hasMore && !failed && (
                    <button type="button" className="nitro-gram__more" onClick={() => void loadMore()}>{gramText.loadMore()}</button>
                )}
            </div>
        </div>
    );
};
