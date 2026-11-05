import { FC } from 'react';
import { GramPost, isGramTextPost } from '../../../api';
import { gramText } from './gramTexts';

export interface GramPostGridProps {
    posts: GramPost[] | null;
    hasMore: boolean;
    failed: boolean;
    emptyText: string;
    onOpenPost: (post: GramPost) => void;
    onLoadMore: () => void;
}

/** Posts as the three-column grid of thumbnails (texts as small cards) shared by the profile and the explore screen. */
export const GramPostGrid: FC<GramPostGridProps> = ({ posts, hasMore, failed, emptyText, onOpenPost, onLoadMore }) => (
    <div className="nitro-gram__grid">
        {failed && <div className="nitro-gram__notice">{gramText.error()}</div>}
        {!failed && posts === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
        {posts !== null && posts.length === 0 && <div className="nitro-gram__notice">{emptyText}</div>}
        {posts?.map((post) => (
            <button key={post.postId} type="button" className={`nitro-gram__thumb${isGramTextPost(post) ? ' nitro-gram__thumb--text' : ''}`} data-post-id={post.postId} title={gramText.post()} onClick={() => onOpenPost(post)}>
                {isGramTextPost(post) ? <span>{post.message}</span> : <img src={post.url} alt="" loading="lazy" draggable={false} />}
            </button>
        ))}
        {hasMore && !failed && (
            <button type="button" className="nitro-gram__more" onClick={onLoadMore}>{gramText.loadMore()}</button>
        )}
    </div>
);
