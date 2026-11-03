import { GetGramCommentsComposer, GetGramFeedComposer, GramCommentComposer, GramCommentsEvent, GramDeleteCommentComposer, GramFeedEvent, GramLikeComposer, IGramComment, IGramCommentsData, IGramFeedData, IGramPost, IGramPostUpdate } from '@olympus/renderer';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';

export type GramPost = IGramPost;
export type GramComment = IGramComment;
export type GramFeedPage = IGramFeedData;
export type GramCommentsPage = IGramCommentsData;
export type GramPostUpdate = IGramPostUpdate;

export const GRAM_COMMENT_MAX_LENGTH = 160;

/* The feed is served by the Olympus plugin over the game socket (headers 4850-4857):
   posts are the photos published from the camera, likes and comments are the plugin's own. */
export const fetchGramFeed = (page: number, userId = 0): Promise<GramFeedPage> =>
    awaitNitroResponse<GramFeedEvent, GramFeedPage>({
        request: () => new GetGramFeedComposer(page, userId),
        parser: GramFeedEvent,
        accept: (event) => (event.getParser().data.page === page) && (event.getParser().data.userId === userId),
        select: (event) => event.getParser().data
    });

export const fetchGramComments = (photoId: number): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GetGramCommentsComposer(photoId),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.photoId === photoId,
        select: (event) => event.getParser().data
    });

/** The plugin answers with the comment list of the photo; the counters arrive separately as GramPostUpdate. */
export const postGramComment = (photoId: number, message: string): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GramCommentComposer(photoId, message.trim().slice(0, GRAM_COMMENT_MAX_LENGTH)),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.photoId === photoId,
        select: (event) => event.getParser().data
    });

export const deleteGramComment = (commentId: number, photoId: number): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GramDeleteCommentComposer(commentId),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.photoId === photoId,
        select: (event) => event.getParser().data
    });

/** Fire and forget: the fresh counters come back as GramPostUpdate, which the views subscribe to. */
export const sendGramLike = (photoId: number, liked: boolean): void => SendMessageComposer(new GramLikeComposer(photoId, liked));

export const applyGramPostUpdate = (posts: GramPost[], update: GramPostUpdate): GramPost[] => {
    if (!posts.some((post) => post.photoId === update.photoId)) return posts;

    return posts.map((post) => (post.photoId === update.photoId
        ? { ...post, likeCount: update.likeCount, commentCount: update.commentCount, likedByMe: update.likedByMe }
        : post));
};
