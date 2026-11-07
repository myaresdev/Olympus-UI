import { HotelAppName, localizeWithFallback } from '../../../api';

const count = (key: string, fallback: string, value: number) => localizeWithFallback(key, fallback).replace('%count%', String(value));

/* Texts of the gram app, with the Italian fallback used until the hotel packs carry the key. */
export const gramText = {
    title: () => localizeWithFallback('gram.phone.title', HotelAppName('gram')),
    yourStory: () => localizeWithFallback('gram.story.mine', 'La tua storia'),
    direct: () => localizeWithFallback('gram.header.direct', 'Messaggi'),
    loading: () => localizeWithFallback('gram.feed.loading', 'Carico i post...'),
    empty: () => localizeWithFallback('gram.feed.empty', 'Ancora nessun post: tocca + per pubblicare il primo.'),
    emptyHome: () => localizeWithFallback('gram.feed.home.empty', 'Nessun post da chi segui: cerca qualcuno con la lente o pubblica il primo.'),
    tabHome: () => localizeWithFallback('gram.tab.home', 'Home'),
    tabSearch: () => localizeWithFallback('gram.tab.search', 'Cerca'),
    tabMe: () => localizeWithFallback('gram.tab.me', 'Il mio profilo'),
    searchPlaceholder: () => localizeWithFallback('gram.search.placeholder', 'Cerca utenti'),
    searchEmpty: () => localizeWithFallback('gram.search.empty', 'Nessun utente con questo nome.'),
    explore: () => localizeWithFallback('gram.explore.title', 'Popolari in hotel'),
    followers: (value: number) => count(value === 1 ? 'gram.profile.followers.one' : 'gram.profile.followers', value === 1 ? '%count% follower' : '%count% follower', value),
    following: (value: number) => count('gram.profile.following', '%count% seguiti', value),
    follow: () => localizeWithFallback('gram.profile.follow', 'Segui'),
    unfollow: () => localizeWithFallback('gram.profile.unfollow', 'Segui gi\u00e0'),
    message: () => localizeWithFallback('gram.profile.message', 'Messaggio'),
    post: () => localizeWithFallback('gram.post.title', 'Post'),
    emptyProfile: () => localizeWithFallback('gram.profile.empty', 'Nessun post pubblicato.'),
    error: () => localizeWithFallback('gram.feed.error', 'Non riesco a caricare i post, riprova.'),
    loadMore: () => localizeWithFallback('gram.feed.load_more', 'Carica altri'),
    back: () => localizeWithFallback('gram.back', 'Indietro'),
    like: () => localizeWithFallback('gram.post.like', 'Mi piace'),
    unlike: () => localizeWithFallback('gram.post.unlike', 'Non mi piace piu\''),
    likes: (value: number) => count(value === 1 ? 'gram.post.likes.one' : 'gram.post.likes', value === 1 ? '%count% mi piace' : '%count% mi piace', value),
    comments: () => localizeWithFallback('gram.post.comments', 'Commenti'),
    allComments: (value: number) => count(value === 1 ? 'gram.post.all_comments.one' : 'gram.post.all_comments', value === 1 ? 'Vedi %count% commento' : 'Vedi tutti i %count% commenti', value),
    addComment: () => localizeWithFallback('gram.post.add_comment', 'Aggiungi un commento...'),
    noComments: () => localizeWithFallback('gram.comments.empty', 'Nessun commento, scrivi il primo.'),
    commentPlaceholder: () => localizeWithFallback('gram.comments.placeholder', 'Scrivi un commento'),
    send: () => localizeWithFallback('gram.comments.send', 'Invia'),
    deleteComment: () => localizeWithFallback('gram.comments.delete', 'Elimina commento'),
    posts: (value: number) => count(value === 1 ? 'gram.profile.posts.one' : 'gram.profile.posts', value === 1 ? '%count% post' : '%count% post', value),
    openProfile: () => localizeWithFallback('gram.post.open_profile', 'Apri il profilo'),
    goToRoom: () => localizeWithFallback('gram.post.go_to_room', 'Vai nella stanza'),
    create: () => localizeWithFallback('gram.create.title', 'Nuovo post'),
    createPhoto: () => localizeWithFallback('gram.create.photo', 'Foto scattata in hotel'),
    createPhotoHint: () => localizeWithFallback('gram.create.photo.hint', 'Una delle foto che hai comprato con la fotocamera'),
    createText: () => localizeWithFallback('gram.create.text', 'Post di testo'),
    createTextHint: () => localizeWithFallback('gram.create.text.hint', 'Due righe per dire qualcosa all\'hotel'),
    pickPhoto: () => localizeWithFallback('gram.create.pick_photo', 'Scegli una foto'),
    noPhotos: () => localizeWithFallback('gram.create.no_photos', 'Non hai foto: scattane una con la fotocamera e comprala.'),
    textPlaceholder: () => localizeWithFallback('gram.create.text.placeholder', 'Cosa succede in hotel?'),
    publish: () => localizeWithFallback('gram.create.publish', 'Pubblica'),
    publishFailed: () => localizeWithFallback('gram.create.failed', 'Non sono riuscito a pubblicare, riprova.'),
    cameraPublish: () => localizeWithFallback('gram.camera.publish', 'Pubblica su %app%').replace('%app%', HotelAppName('gram'))
};

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

/** Relative age for recent posts, short date beyond a week. */
export const formatGramAge = (timestamp: number, now = Math.floor(Date.now() / 1000)): string => {
    const age = Math.max(0, now - timestamp);

    if (age < MINUTE) return localizeWithFallback('gram.age.now', 'adesso');
    if (age < HOUR) return localizeWithFallback('gram.age.minutes', '%n% min').replace('%n%', String(Math.floor(age / MINUTE)));
    if (age < DAY) return localizeWithFallback('gram.age.hours', '%n% h').replace('%n%', String(Math.floor(age / HOUR)));
    if (age < 7 * DAY) return localizeWithFallback('gram.age.days', '%n% g').replace('%n%', String(Math.floor(age / DAY)));

    return new Date(timestamp * 1000).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
};
