import { FC } from 'react';
import { GramPost, isGramTextPost } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { formatGramAge, gramText } from './gramTexts';

const HEAD_SIZE = 28;

export interface GramPostCardProps {
    post: GramPost;
    onToggleLike: (post: GramPost) => void;
    onOpenComments: (post: GramPost) => void;
    onOpenProfile: (post: GramPost) => void;
    onGoToRoom?: (post: GramPost) => void;
    /** The detail screen shows the card without the comments shortcuts: the thread is right below it. */
    detail?: boolean;
}

/** One post the Instagram way: author row, square picture (or the text), icon row, likes, comments link, age. */
export const GramPostCard: FC<GramPostCardProps> = ({ post, onToggleLike, onOpenComments, onOpenProfile, onGoToRoom = null, detail = false }) => {
    const textPost = isGramTextPost(post);
    const canGoToRoom = !!onGoToRoom && post.roomId > 0 && post.roomName.length > 0;

    return (
        <article className={`nitro-gram__post${detail ? ' nitro-gram__post--detail' : ''}${textPost ? ' nitro-gram__post--text' : ''}`} data-post-id={post.postId}>
            <header className="nitro-gram__post-head">
                <button type="button" className="nitro-gram__author" title={gramText.openProfile()} onClick={() => onOpenProfile(post)}>
                    <span className="nitro-gram__head">
                        <LayoutAvatarImageView figure={post.figure} headOnly={true} compactHead={true} compactHeadSize={HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(HEAD_SIZE)} direction={2} />
                    </span>
                    <span className="nitro-gram__author-name">{post.username}</span>
                </button>
                {post.roomName.length > 0 && (canGoToRoom ? (
                    <button type="button" className="nitro-gram__place" title={gramText.goToRoom()} onClick={() => onGoToRoom(post)}>{post.roomName}</button>
                ) : (
                    <span className="nitro-gram__place">{post.roomName}</span>
                ))}
            </header>
            {textPost ? (
                <div className="nitro-gram__text">{post.message}</div>
            ) : (
                <div className="nitro-gram__photo">
                    <img src={post.url} alt="" loading="lazy" draggable={false} />
                </div>
            )}
            <div className="nitro-gram__actions">
                <button
                    type="button"
                    className={`nitro-gram__action${post.likedByMe ? ' nitro-gram__action--liked' : ''}`}
                    aria-pressed={post.likedByMe}
                    aria-label={post.likedByMe ? gramText.unlike() : gramText.like()}
                    title={post.likedByMe ? gramText.unlike() : gramText.like()}
                    onClick={() => onToggleLike(post)}
                >
                    <PearPhoneIcons.Heart filled={post.likedByMe} />
                </button>
                {!detail && (
                    <button type="button" className="nitro-gram__action" aria-label={gramText.comments()} title={gramText.comments()} onClick={() => onOpenComments(post)}>
                        <PearPhoneIcons.Comment />
                    </button>
                )}
            </div>
            <div className="nitro-gram__likes">{gramText.likes(post.likeCount)}</div>
            {!detail && post.commentCount > 0 && (
                <button type="button" className="nitro-gram__link" onClick={() => onOpenComments(post)}>{gramText.allComments(post.commentCount)}</button>
            )}
            {!detail && post.commentCount === 0 && (
                <button type="button" className="nitro-gram__link" onClick={() => onOpenComments(post)}>{gramText.addComment()}</button>
            )}
            <time className="nitro-gram__age" dateTime={new Date(post.timestamp * 1000).toISOString()}>{formatGramAge(post.timestamp)}</time>
        </article>
    );
};
