import { FC, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { deleteGramComment, fetchGramComments, GRAM_COMMENT_MAX_LENGTH, GramComment, GramPost, postGramComment } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { GramPostCard, GramPostCardProps } from './GramPostCard';
import { formatGramAge, gramText } from './gramTexts';

const HEAD_SIZE = 28;

export type GramCommentsViewProps = Omit<GramPostCardProps, 'detail' | 'onOpenComments'>;

/** One post with its comments: the card on top, the thread below, the compose row on the phone base beside the close key. */
export const GramCommentsView: FC<GramCommentsViewProps> = ({ post, ...cardProps }) => {
    const [comments, setComments] = useState<GramComment[]>(null);
    const [failed, setFailed] = useState(false);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let disposed = false;

        setComments(null);
        setFailed(false);
        fetchGramComments(post.photoId)
            .then((page) => { if (!disposed) setComments(page.comments); })
            .catch(() => { if (!disposed) setFailed(true); });

        return () => { disposed = true; };
    }, [post.photoId]);

    useEffect(() => {
        const list = listRef.current;

        if (list) list.scrollTop = list.scrollHeight;
    }, [comments?.length]);

    const send = async () => {
        const message = text.trim();

        if (!message.length || sending) return;

        setSending(true);

        try {
            const page = await postGramComment(post.photoId, message);

            setComments(page.comments);
            setText('');
        } catch {
            setFailed(true);
        } finally {
            setSending(false);
        }
    };

    const remove = async (comment: GramComment) => {
        try {
            const page = await deleteGramComment(comment.id, post.photoId);

            setComments(page.comments);
        } catch {
            setFailed(true);
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        void send();
    };

    return (
        <>
            <div className="nitro-gram__detail">
                <GramPostCard post={post} detail onOpenComments={() => undefined} {...cardProps} />
                <div ref={listRef} className="nitro-gram__comments">
                    {failed && <div className="nitro-gram__notice">{gramText.error()}</div>}
                    {!failed && comments === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                    {comments !== null && comments.length === 0 && <div className="nitro-gram__notice">{gramText.noComments()}</div>}
                    {comments?.map((comment) => (
                        <div key={comment.id} className="nitro-gram__comment" data-comment-id={comment.id}>
                            <span className="nitro-gram__head nitro-gram__head--small">
                                <LayoutAvatarImageView figure={comment.figure} headOnly={true} compactHead={true} compactHeadSize={HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(HEAD_SIZE)} direction={2} />
                            </span>
                            <div className="nitro-gram__comment-body">
                                <span className="nitro-gram__comment-author">{comment.username}</span>
                                <span className="nitro-gram__comment-text">{comment.message}</span>
                                <span className="nitro-gram__age">{formatGramAge(comment.timestamp)}</span>
                            </div>
                            {comment.canDelete && (
                                <button type="button" className="nitro-gram__comment-delete" aria-label={gramText.deleteComment()} title={gramText.deleteComment()} onClick={() => void remove(comment)}>
                                    <PearPhoneIcons.Trash />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            <div className="nitro-gram__compose-bar">
                <div className="nitro-messenger-phone__compose nitro-gram__compose" data-no-drag="true">
                    <input
                        className="nitro-messenger-phone__input"
                        type="text"
                        maxLength={GRAM_COMMENT_MAX_LENGTH}
                        placeholder={gramText.commentPlaceholder()}
                        aria-label={gramText.commentPlaceholder()}
                        value={text}
                        disabled={sending}
                        onChange={(event) => setText(event.target.value)}
                        onKeyDown={onKeyDown}
                    />
                    <button type="button" className="nitro-messenger-phone__send" aria-label={gramText.send()} title={gramText.send()} disabled={!text.trim().length || sending} onClick={() => void send()}>
                        <PearPhoneIcons.Send />
                    </button>
                </div>
            </div>
        </>
    );
};
