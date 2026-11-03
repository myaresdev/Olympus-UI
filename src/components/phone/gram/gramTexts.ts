import { HotelAppName, localizeWithFallback } from '../../../api';

/* Texts of the gram app, with the Italian fallback used until the hotel packs carry the key. */
export const gramText = {
    title: () => localizeWithFallback('gram.phone.title', HotelAppName('gram')),
    loading: () => localizeWithFallback('gram.feed.loading', 'Carico le foto...'),
    empty: () => localizeWithFallback('gram.feed.empty', 'Ancora nessuna foto: scatta e pubblica dalla fotocamera.'),
    emptyProfile: () => localizeWithFallback('gram.profile.empty', 'Nessuna foto pubblicata.'),
    error: () => localizeWithFallback('gram.feed.error', 'Non riesco a caricare le foto, riprova.'),
    loadMore: () => localizeWithFallback('gram.feed.load_more', 'Carica altre'),
    refresh: () => localizeWithFallback('gram.feed.refresh', 'Aggiorna'),
    back: () => localizeWithFallback('gram.back', 'Indietro'),
    like: () => localizeWithFallback('gram.post.like', 'Mi piace'),
    unlike: () => localizeWithFallback('gram.post.unlike', 'Non mi piace piu\''),
    comments: () => localizeWithFallback('gram.post.comments', 'Commenti'),
    noComments: () => localizeWithFallback('gram.comments.empty', 'Nessun commento, scrivi il primo.'),
    commentPlaceholder: () => localizeWithFallback('gram.comments.placeholder', 'Scrivi un commento'),
    send: () => localizeWithFallback('gram.comments.send', 'Invia'),
    deleteComment: () => localizeWithFallback('gram.comments.delete', 'Elimina commento'),
    photos: (count: number) => localizeWithFallback('gram.profile.photos', '%count% foto').replace('%count%', String(count)),
    openProfile: () => localizeWithFallback('gram.post.open_profile', 'Apri il profilo'),
    goToRoom: () => localizeWithFallback('gram.post.go_to_room', 'Vai nella stanza')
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
