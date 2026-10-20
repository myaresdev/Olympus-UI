import { NavigatorSearchComposer, NavigatorSearchEvent, NavigatorSearchResultList, RoomDataParser } from '@olympus/renderer';
import { FC, FormEvent, useEffect, useMemo, useState } from 'react';
import { LocalizeText, localizeWithFallback, SendMessageComposer, TryVisitRoom } from '../../../api';
import { LayoutRoomThumbnailView } from '../../../common';
import { useMessageEvent, useNavigatorData } from '../../../hooks';
import { getNavigatorSectionIcon, unwrapTextKey } from '../../navigator/navigatorIcons';
import { mobileSheetText } from './mobileSheetItems';
import { MobileSheetScroller } from './MobileSheetScroller';

type NavSection = { key: string; label: string; view: string; section: string };

const REFRESH_MS = 15000;

// Same views the desktop sidebar offers; Arcturus answers them by name. The first
// three are what a phone reaches without scrolling: popular, own rooms, official.
export const SECTIONS: NavSection[] = [
    { key: 'popular', label: 'Stanze popolari', view: 'hotel_view', section: 'popular' },
    { key: 'my', label: 'Le mie stanze', view: 'my', section: '' },
    { key: 'official_view', label: 'Stanze ufficiali', view: 'official_view', section: '' },
    { key: 'highest_score', label: 'Le più votate', view: 'highest_score', section: '' },
    { key: 'with_friends', label: 'Dove sono i miei amici', view: 'with_friends', section: '' },
    { key: 'roomads_view', label: 'Eventi', view: 'roomads_view', section: '' },
    { key: 'favorites', label: 'I miei preferiti', view: 'favorites', section: '' },
    { key: 'history_freq', label: 'Stanze recenti', view: 'history_freq', section: '' },
    { key: 'my_groups', label: 'I miei gruppi', view: 'my_groups', section: '' },
    { key: 'with_rights', label: 'Dove ho i diritti', view: 'with_rights', section: '' }
];

const sectionLabel = (entry: NavSection) => localizeWithFallback('navigator.sidebar.' + entry.key, entry.label);

const listTitle = (list: NavigatorSearchResultList) => {
    const code = list.code;

    if (!code) return list.data;
    if (code.startsWith('${')) return LocalizeText(code.slice(2, -1));

    return localizeWithFallback('navigator.searchcode.title.' + code, list.data || code);
};

// hotel_view answers one block per category; a section narrows it to its own block when present.
export const narrowResults = (results: NavigatorSearchResultList[], section: string) =>
    section && results.some((list) => list.code === section) ? results.filter((list) => list.code === section) : results;

/* The whole navigator, inline: sections as pills, a free search, result blocks of
   room cards. Local state only, so the desktop window keeps its own tab and filter. */
export const MobileSheetNavigator: FC<{ onVisit: () => void }> = ({ onVisit }) => {
    const { categories } = useNavigatorData();
    const [active, setActive] = useState<NavSection>(SECTIONS[0]);
    const [draft, setDraft] = useState('');
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<NavigatorSearchResultList[] | null>(null);

    const request = useMemo(() => (query ? { code: 'hotel_view', filter: query } : { code: active.view, filter: '' }), [active, query]);

    const sections = useMemo<NavSection[]>(() => {
        const fromCategories = (categories || [])
            .filter((category) => category.visible && !category.staffOnly)
            .map((category) => {
                const key = unwrapTextKey(category.name);

                return { key: `category-${category.id}`, label: key ? LocalizeText(key) : category.name, view: 'hotel_view', section: category.name };
            });

        return [...SECTIONS, ...fromCategories];
    }, [categories]);

    useEffect(() => {
        setResults(null);

        const send = () => SendMessageComposer(new NavigatorSearchComposer(request.code, request.filter));
        const timer = setInterval(send, REFRESH_MS);

        send();

        return () => clearInterval(timer);
    }, [request]);

    useMessageEvent<NavigatorSearchEvent>(NavigatorSearchEvent, (event) => {
        const result = event.getParser()?.result;

        if (!result || result.code !== request.code || (result.data ?? '') !== request.filter) return;

        setResults(result.results);
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setQuery(draft.trim());
    };

    const clear = () => {
        setDraft('');
        setQuery('');
    };

    const pick = (entry: NavSection) => {
        clear();
        setActive(entry);
    };

    const visit = (room: RoomDataParser) => {
        onVisit();
        TryVisitRoom(room.roomId);
    };

    const visible = results ? narrowResults(results, query ? '' : active.section).filter((list) => list.rooms.length > 0) : null;

    return (
        <div className="mobile-sheet__nav">
            <form className="mobile-sheet__nav-search" onSubmit={submit}>
                <input
                    type="search"
                    className="mobile-sheet__search"
                    placeholder={localizeWithFallback('navigator.filter.input.placeholder', 'Cerca stanze, proprietari, tag…')}
                    value={draft}
                    enterKeyHint="search"
                    onChange={(event) => setDraft(event.target.value)}
                />
                {query && (
                    <button type="button" className="mobile-sheet__nav-clear" onClick={clear}>
                        {mobileSheetText('generic.cancel', 'Annulla')}
                    </button>
                )}
            </form>
            {!query && (
                <MobileSheetScroller className="mobile-sheet__nav-sections-scroller" trackClassName="mobile-sheet__nav-sections" trackProps={{ role: 'tablist' }}>
                    {sections.map((entry) => {
                        const Icon = getNavigatorSectionIcon(entry.section || entry.view);
                        const isActive = entry.key === active.key;

                        return (
                            <button
                                key={entry.key}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                className={`mobile-sheet__nav-section ${isActive ? 'is-active' : ''}`}
                                onClick={() => pick(entry)}
                            >
                                <Icon />
                                <span>{sectionLabel(entry)}</span>
                            </button>
                        );
                    })}
                </MobileSheetScroller>
            )}
            {!visible && <p className="mobile-sheet__empty">{mobileSheetText('generic.loading', 'Caricamento...')}</p>}
            {visible && !visible.length && <p className="mobile-sheet__empty">{mobileSheetText('mobile.sheet.rooms.none', 'Nessuna stanza')}</p>}
            {visible?.map((list) => (
                <section key={list.code || list.data} className="mobile-sheet__section">
                    <h3 className="mobile-sheet__section-title">
                        {listTitle(list)} · {list.rooms.length}
                    </h3>
                    <div className="mobile-sheet__nav-rooms">
                        {list.rooms.map((room) => (
                            <button key={room.roomId} type="button" className="mobile-sheet__room" onClick={() => visit(room)}>
                                <LayoutRoomThumbnailView className="mobile-sheet__room-thumb" customUrl={room.officialRoomPicRef} roomId={room.roomId} smooth={true} />
                                <span className="mobile-sheet__room-name">{room.roomName}</span>
                                <span className="mobile-sheet__room-users">{room.userCount}</span>
                            </button>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
};
