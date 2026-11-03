import { FC } from 'react';
import { GramPost } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { formatGramAge, gramText } from './gramTexts';

const HEAD_SIZE = 36;

export interface GramPostCardProps {
    post: GramPost;
    onToggleLike: (post: GramPost) => void;
    onOpenComments: (post: GramPost) => void;
    onOpenProfile: (post: GramPost) => void;
    onGoToRoom?: (post: GramPost) => void;
    /** The detail screen shows the card without the comments shortcut: the comments are right below it. */
    detail?: boolean;
}

export const GramPostCard: FC<GramPostCardProps> = ({ post, onToggleLike, onOpenComments, onOpenProfile, onGoToRoom = null, detail = false }) => (
    <article className={`nitro-gram__post${detail ? ' nitro-gram__post--detail' : ''}`} data-photo-id={post.photoId}>
        <header className="nitro-gram__post-head">
            <button type="button" className="nitro-gram__author" title={gramText.openProfile()} onClick={() => onOpenProfile(post)}>
                <span className="nitro-gram__head">
                    <LayoutAvatarImageView figure={post.figure} headOnly={true} compactHead={true} compactHeadSize={HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(HEAD_SIZE)} direction={2} />
                </span>
                <span className="nitro-gram__author-name">{post.username}</span>
            </button>
            {post.roomName.length > 0 && (
                onGoToRoom && post.roomId > 0 ? (
                    <button type="button" className="nitro-gram__room" title={gramText.goToRoom()} onClick={() => onGoToRoom(post)}>{post.roomName}</button>
                ) : (
                    <span className="nitro-gram__room">{post.roomName}</span>
                )
            )}
        </header>
        <div className="nitro-gram__photo">
            <img src={post.url} alt="" loading="lazy" draggable={false} />
        </div>
        <footer className="nitro-gram__post-foot">
            <button
                type="button"
                className={`nitro-gram__action${post.likedByMe ? ' nitro-gram__action--liked' : ''}`}
                aria-pressed={post.likedByMe}
                aria-label={post.likedByMe ? gramText.unlike() : gramText.like()}
                title={post.likedByMe ? gramText.unlike() : gramText.like()}
                onClick={() => onToggleLike(post)}
            >
                <PearPhoneIcons.Heart filled={post.likedByMe} />
                <span>{post.likeCount}</span>
            </button>
            {!detail && (
                <button type="button" className="nitro-gram__action" aria-label={gramText.comments()} title={gramText.comments()} onClick={() => onOpenComments(post)}>
                    <PearPhoneIcons.Comment />
                    <span>{post.commentCount}</span>
                </button>
            )}
            <time className="nitro-gram__age" dateTime={new Date(post.timestamp * 1000).toISOString()}>{formatGramAge(post.timestamp)}</time>
        </footer>
    </article>
);
