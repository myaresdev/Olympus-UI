import { GetGramCommentsComposer, GetGramFeedComposer, GetGramPhotosComposer, GetGramProfileComposer, GramCommentComposer, GramCommentsEvent, GramDeleteCommentComposer, GramFeedEvent, GramFollowComposer, GramLikeComposer, GramPhotosEvent, GramProfileEvent, GramPublishPhotoComposer, GramPublishTextComposer, HabboSearchComposer, HabboSearchResultEvent, IGramComment, IGramCommentsData, IGramFeedData, IGramNewPost, IGramPhoto, IGramPost, IGramPostUpdate, IGramProfile } from '@olympus/renderer';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';

export type GramPost = IGramPost;
export type GramComment = IGramComment;
export type GramPhoto = IGramPhoto;
export type GramFeedPage = IGramFeedData;
export type GramCommentsPage = IGramCommentsData;
export type GramPostUpdate = IGramPostUpdate;
export type GramNewPost = IGramNewPost;
export type GramProfile = IGramProfile;

export interface GramUser {
    userId: number;
    username: string;
    figure: string;
    motto: string;
}

export const GRAM_COMMENT_MAX_LENGTH = 160;
export const GRAM_TEXT_MAX_LENGTH = 280;

/** A post without a picture is a text post; the card renders the message in place of the photo. */
export const isGramTextPost = (post: GramPost): boolean => !post.url.length;

/* The author filter of a feed request, mirrored by Gram.java in the plugin: 0 is the whole hotel newest
   first, -1 the home feed (the player, the messenger friends and the followed users), -2 every post by
   popularity (likes + comments), a positive id one user's posts. */
export const GRAM_HOTEL_FEED = 0;
export const GRAM_FRIENDS_FEED = -1;
export const GRAM_EXPLORE_FEED = -2;

/* The feed is served by the Olympus plugin over the game socket (headers 4850-4861): posts are
   camera photos (published from the checkout or picked from the furni the player owns) or texts. */
export const fetchGramFeed = (page: number, userId = GRAM_HOTEL_FEED): Promise<GramFeedPage> =>
    awaitNitroResponse<GramFeedEvent, GramFeedPage>({
        request: () => new GetGramFeedComposer(page, userId),
        parser: GramFeedEvent,
        accept: (event) => (event.getParser().data.page === page) && (event.getParser().data.userId === userId),
        select: (event) => event.getParser().data
    });

const firstFeedPage = (request: () => GramPublishPhotoComposer | GramPublishTextComposer): Promise<GramFeedPage> =>
    awaitNitroResponse<GramFeedEvent, GramFeedPage>({
        request,
        parser: GramFeedEvent,
        accept: (event) => (event.getParser().data.page === 0) && (event.getParser().data.userId === GRAM_FRIENDS_FEED),
        select: (event) => event.getParser().data
    });

/** The camera photos the player owns as furni; the plugin answers with the fresh first page after a publish. */
export const fetchGramPhotos = (): Promise<GramPhoto[]> =>
    awaitNitroResponse<GramPhotosEvent, GramPhoto[]>({
        request: () => new GetGramPhotosComposer(),
        parser: GramPhotosEvent,
        select: (event) => event.getParser().data.photos
    });

export const publishGramPhoto = (itemId: number): Promise<GramFeedPage> => firstFeedPage(() => new GramPublishPhotoComposer(itemId));

export const publishGramText = (message: string): Promise<GramFeedPage> =>
    firstFeedPage(() => new GramPublishTextComposer(message.trim().slice(0, GRAM_TEXT_MAX_LENGTH)));

export const fetchGramComments = (postId: number): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GetGramCommentsComposer(postId),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.postId === postId,
        select: (event) => event.getParser().data
    });

/** The plugin answers with the comment list of the post; the counters arrive separately as GramPostUpdate. */
export const postGramComment = (postId: number, message: string): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GramCommentComposer(postId, message.trim().slice(0, GRAM_COMMENT_MAX_LENGTH)),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.postId === postId,
        select: (event) => event.getParser().data
    });

export const deleteGramComment = (commentId: number, postId: number): Promise<GramCommentsPage> =>
    awaitNitroResponse<GramCommentsEvent, GramCommentsPage>({
        request: () => new GramDeleteCommentComposer(commentId),
        parser: GramCommentsEvent,
        accept: (event) => event.getParser().data.postId === postId,
        select: (event) => event.getParser().data
    });

export const fetchGramProfile = (userId: number): Promise<GramProfile> =>
    awaitNitroResponse<GramProfileEvent, GramProfile>({
        request: () => new GetGramProfileComposer(userId),
        parser: GramProfileEvent,
        accept: (event) => event.getParser().data.userId === userId,
        select: (event) => event.getParser().data
    });

/** The plugin answers with the fresh profile header of the (un)followed user. */
export const followGramUser = (userId: number, follow: boolean): Promise<GramProfile> =>
    awaitNitroResponse<GramProfileEvent, GramProfile>({
        request: () => new GramFollowComposer(userId, follow),
        parser: GramProfileEvent,
        accept: (event) => event.getParser().data.userId === userId,
        select: (event) => event.getParser().data
    });

/** Users whose name starts with the query, through the hotel's own user search (friends first, like the messenger). */
export const searchGramUsers = (query: string): Promise<GramUser[]> => {
    const prefix = query.trim().toLowerCase();

    return awaitNitroResponse<HabboSearchResultEvent, GramUser[]>({
        request: () => new HabboSearchComposer(query.trim()),
        parser: HabboSearchResultEvent,
        timeoutMs: 8_000,
        select: (event) => {
            const parser = event.getParser();

            return [...parser.friends, ...parser.others]
                .filter((entry) => entry.avatarName.toLowerCase().startsWith(prefix))
                .map((entry) => ({ userId: entry.avatarId, username: entry.avatarName, figure: entry.avatarFigure, motto: entry.avatarMotto ?? '' }));
        }
    });
};

/** Fire and forget: the fresh counters come back as GramPostUpdate, which the views subscribe to. */
export const sendGramLike = (postId: number, liked: boolean): void => SendMessageComposer(new GramLikeComposer(postId, liked));

export const applyGramPostUpdate = (posts: GramPost[], update: GramPostUpdate): GramPost[] => {
    if (!posts.some((post) => post.postId === update.postId)) return posts;

    return posts.map((post) => (post.postId === update.postId
        ? { ...post, likeCount: update.likeCount, commentCount: update.commentCount, likedByMe: update.likedByMe }
        : post));
};
