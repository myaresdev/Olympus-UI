import { FC } from 'react';
import { GramPost, isGramTextPost } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { formatGramAge, gramText } from './gramTexts';

const HEAD_SIZE = 28;
const DETAIL_HEAD_SIZE = 24;

export interface GramPostCardProps {
    post: GramPost;
    onToggleLike: (post: GramPost) => void;
    onOpenComments: (post: GramPost) => void;
    onOpenProfile: (post: GramPost) => void;
    onGoToRoom?: (post: GramPost) => void;
    /** The detail screen shows the card as a strip (thumbnail + meta) so the thread below keeps the room. */
    detail?: boolean;
}

/**
 * One post as a grid of four areas: author row, media (square picture or the text), the action
 * rail and the caption line. The feed fills a screen per post with the rail beside the picture,
 * the detail folds the same areas into a thumbnail strip.
 */
export const GramPostCard: FC<GramPostCardProps> = ({ post, onToggleLike, onOpenComments, onOpenProfile, onGoToRoom = null, detail = false }) => {
    const textPost = isGramTextPost(post);
    const canGoToRoom = !!onGoToRoom && post.roomId > 0 && post.roomName.length > 0;
    const headSize = detail ? DETAIL_HEAD_SIZE : HEAD_SIZE;

    return (
        <article className={`nitro-gram__post${detail ? ' nitro-gram__post--detail' : ''}${textPost ? ' nitro-gram__post--text' : ''}`} data-post-id={post.postId}>
            <header className="nitro-gram__post-head">
                <button type="button" className="nitro-gram__author" title={gramText.openProfile()} onClick={() => onOpenProfile(post)}>
                    <span className={`nitro-gram__head${detail ? ' nitro-gram__head--small' : ''}`}>
                        <LayoutAvatarImageView figure={post.figure} headOnly={true} compactHead={true} compactHeadSize={headSize} compactHeadPadding={inscribedHeadPadding(headSize)} direction={2} />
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
                <div className="nitro-gram__media nitro-gram__text"><span>{post.message}</span></div>
            ) : (
                <div className="nitro-gram__media nitro-gram__photo">
                    <img src={post.url} alt="" loading={detail ? 'eager' : 'lazy'} draggable={false} />
                </div>
            )}
            <div className="nitro-gram__rail">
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
            <div className="nitro-gram__caption">
                <span className="nitro-gram__likes">{gramText.likes(post.likeCount)}</span>
                {!detail && (
                    <button type="button" className="nitro-gram__link" onClick={() => onOpenComments(post)}>
                        {post.commentCount > 0 ? gramText.allComments(post.commentCount) : gramText.addComment()}
                    </button>
                )}
                <time className="nitro-gram__age" dateTime={new Date(post.timestamp * 1000).toISOString()}>{formatGramAge(post.timestamp)}</time>
            </div>
        </article>
    );
};
