import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback } from '../../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { fetchKlipyPage, KlipyGif, klipyCustomerId, readGifFavourites, toggleGifFavourite, writeGifFavourites } from './chatAttachment.helpers';

interface ChatGifPickerViewProps {
    onClose: () => void;
    onSelect: (gif: KlipyGif) => void;
}

type GifTab = 'popular' | 'favourites';

const SEARCH_DEBOUNCE_MS = 400;

/**
 * Klipy results live in their own grid, in the order the API returns them,
 * loaded straight from the CDN (partner guidelines). Favourites are a
 * per-browser list, never sent anywhere.
 */
export const ChatGifPickerView: FC<ChatGifPickerViewProps> = ({ onClose, onSelect }) => {
    const appKey = GetConfigurationValue<string>('klipy.app.key', '');
    const [tab, setTab] = useState<GifTab>('popular');
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [gifs, setGifs] = useState<KlipyGif[]>([]);
    const [page, setPage] = useState(1);
    const [hasNext, setHasNext] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [favourites, setFavourites] = useState<KlipyGif[]>(() => readGifFavourites());
    const listRef = useRef<HTMLDivElement>(null);
    const customerId = useMemo(() => klipyCustomerId(), []);

    useEffect(() => {
        const handle = window.setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);

        return () => window.clearTimeout(handle);
    }, [query]);

    useEffect(() => {
        setGifs([]);
        setPage(1);
        setHasNext(false);
        setError('');
        listRef.current?.scrollTo({ top: 0 });
    }, [debouncedQuery]);

    useEffect(() => {
        if (!appKey || tab !== 'popular') return;

        const controller = new AbortController();
        const endpoint = debouncedQuery ? 'search' : 'trending';

        setLoading(true);
        setError('');

        fetchKlipyPage(appKey, endpoint, page, customerId, debouncedQuery, '', controller.signal)
            .then((result) => {
                setGifs((previous) =>
                    page === 1 ? result.gifs : [...previous, ...result.gifs.filter((gif) => !previous.some((entry) => entry.id === gif.id))]
                );
                setHasNext(result.hasNext);
            })
            .catch((reason) => {
                if (controller.signal.aborted) return;

                setError(localizeWithFallback('chat.attachments.gif.error', 'Impossibile caricare le GIF, riprova.'));
                console.warn('Klipy request failed', reason);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [appKey, tab, debouncedQuery, page, customerId]);

    const onScroll = useCallback(() => {
        const list = listRef.current;

        if (!list || loading || !hasNext || tab !== 'popular') return;
        if (list.scrollTop + list.clientHeight < list.scrollHeight - 120) return;

        setPage((previous) => previous + 1);
    }, [loading, hasNext, tab]);

    const toggleFavourite = (gif: KlipyGif) => {
        const next = toggleGifFavourite(gif, favourites);

        setFavourites(next);
        writeGifFavourites(next);
    };

    const isFavourite = (gif: KlipyGif) => favourites.some((entry) => entry.id === gif.id);
    const visible = tab === 'popular' ? gifs : favourites;
    const title =
        debouncedQuery && tab === 'popular'
            ? localizeWithFallback('chat.attachments.gif.results', 'Risultati')
            : tab === 'popular'
              ? localizeWithFallback('chat.attachments.gif.popular', 'Popolari')
              : localizeWithFallback('chat.attachments.gif.favourites', 'Preferite');

    return (
        <NitroCardView className="nitro-gif-picker min-w-0 w-[380px]" isResizable={false} uniqueKey="chat-gif-picker">
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <div className="nitro-gif-picker__brand">
                    <div className="nitro-gif-picker__brand-icon" aria-hidden>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="5" width="18" height="14" rx="3" />
                            <circle cx="8.5" cy="10" r="1.5" />
                            <path d="m21 16-5-5-8 8" />
                        </svg>
                    </div>
                    <div className="nitro-gif-picker__brand-copy">
                        <span className="nitro-gif-picker__brand-title">{title}</span>
                        <span className="nitro-gif-picker__brand-subtitle">{localizeWithFallback('chat.attachments.gif.title', 'Invia una GIF')}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <div className="nitro-gif-picker__tabs" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'popular'}
                    className={`nitro-gif-picker__tab${tab === 'popular' ? ' is-active' : ''}`}
                    onClick={() => setTab('popular')}
                >
                    {localizeWithFallback('chat.attachments.gif.popular', 'Popolari')}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'favourites'}
                    className={`nitro-gif-picker__tab${tab === 'favourites' ? ' is-active' : ''}`}
                    onClick={() => setTab('favourites')}
                >
                    {localizeWithFallback('chat.attachments.gif.favourites', 'Preferite')}
                    {favourites.length > 0 && <span className="nitro-gif-picker__tab-count">{favourites.length}</span>}
                </button>
            </div>
            {tab === 'popular' && (
                <div className="nitro-gif-picker__search">
                    <svg
                        className="nitro-gif-picker__search-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        aria-hidden
                    >
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="m20 20-4.2-4.2" />
                    </svg>
                    <input
                        type="text"
                        className="nitro-gif-picker__search-input"
                        placeholder={localizeWithFallback('chat.attachments.gif.search', 'Cerca una GIF…')}
                        value={query}
                        maxLength={60}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                    {query && (
                        <button
                            type="button"
                            className="nitro-gif-picker__search-clear"
                            aria-label={localizeWithFallback('generic.clear', 'Cancella')}
                            onClick={() => setQuery('')}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                                <path d="m6 6 12 12M18 6 6 18" />
                            </svg>
                        </button>
                    )}
                </div>
            )}
            <NitroCardContentView className="nitro-gif-picker__content" overflow="hidden">
                <div ref={listRef} className="nitro-gif-picker__list" onScroll={onScroll}>
                    {visible.length > 0 && (
                        <div className="nitro-gif-picker__grid">
                            {visible.map((gif) => (
                                <div
                                    key={gif.id}
                                    className="nitro-gif-picker__tile"
                                    style={gif.previewWidth && gif.previewHeight ? { aspectRatio: `${gif.previewWidth} / ${gif.previewHeight}` } : undefined}
                                >
                                    <button type="button" className="nitro-gif-picker__tile-button" title={gif.title} onClick={() => onSelect(gif)}>
                                        <img src={gif.previewUrl} alt={gif.title} loading="lazy" decoding="async" />
                                    </button>
                                    <button
                                        type="button"
                                        className={`nitro-gif-picker__star${isFavourite(gif) ? ' is-active' : ''}`}
                                        aria-label={localizeWithFallback('chat.attachments.gif.favourite', 'Preferita')}
                                        aria-pressed={isFavourite(gif)}
                                        onClick={() => toggleFavourite(gif)}
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill={isFavourite(gif) ? 'currentColor' : 'none'}
                                            stroke="currentColor"
                                            strokeWidth={1.8}
                                            strokeLinejoin="round"
                                            aria-hidden
                                        >
                                            <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8Z" />
                                        </svg>
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    {!loading && visible.length === 0 && !error && (
                        <p className="nitro-gif-picker__empty">
                            {tab === 'favourites'
                                ? localizeWithFallback('chat.attachments.gif.favourites.empty', 'Nessuna GIF preferita: usa la stella su una GIF.')
                                : debouncedQuery
                                  ? localizeWithFallback('chat.attachments.gif.noresults', 'Nessuna GIF trovata.')
                                  : localizeWithFallback('chat.attachments.gif.empty', 'Nessuna GIF disponibile.')}
                        </p>
                    )}
                    {error && <p className="nitro-gif-picker__empty">{error}</p>}
                    {loading && <p className="nitro-gif-picker__loading">{localizeWithFallback('generic.loading', 'Caricamento…')}</p>}
                </div>
            </NitroCardContentView>
            <div className="nitro-gif-picker__footer">
                <a href="https://klipy.com/" target="_blank" rel="noreferrer noopener" className="nitro-gif-picker__attribution">
                    Powered by KLIPY
                </a>
            </div>
        </NitroCardView>
    );
};
