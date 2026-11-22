import { HabbiconAssetManager, UseHabbiconComposer } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { FaSearch, FaTimes } from 'react-icons/fa';
import { HabbiconEntry, habbiconSpriteStyle, localizeHabbiconName, localizeWithFallback, SendMessageComposer, useHabbiconCatalog } from '../../../../api';

type SelectorSection = {
    id: string;
    title: string;
    entries: HabbiconEntry[];
};

interface ChatInputHabbiconSelectorViewProps {
    catalog: ReturnType<typeof useHabbiconCatalog>;
    onOpenBook: () => void;
    onUsed: (keepOpen: boolean) => void;
}

export const ChatInputHabbiconSelectorView: FC<ChatInputHabbiconSelectorViewProps> = ({ catalog, onOpenBook, onUsed }) => {
    const [search, setSearch] = useState('');

    const sections = useMemo<SelectorSection[]>(() => {
        const query = search.trim().toLowerCase();

        if (query) {
            const matches = catalog.entries.filter(
                (entry) =>
                    localizeHabbiconName(entry).toLowerCase().includes(query) ||
                    entry.nameKey.toLowerCase().includes(query) ||
                    entry.id.toString().includes(query)
            );

            return matches.length ? [{ id: 'search', title: localizeWithFallback('habbicon.search.results', 'Risultati della ricerca'), entries: matches }] : [];
        }

        const next: SelectorSection[] = [];
        const byId = new Map(catalog.entries.map((entry) => [entry.id, entry]));
        const favorites = catalog.favoriteIds.map((id) => byId.get(id)).filter(Boolean) as HabbiconEntry[];
        const recent = catalog.recentIds.map((id) => byId.get(id)).filter(Boolean) as HabbiconEntry[];

        if (favorites.length) next.push({ id: 'favorites', title: localizeWithFallback('habbicons.favourites.title', 'Preferiti'), entries: favorites });
        if (recent.length) next.push({ id: 'recent', title: localizeWithFallback('habbicon.recently.used', 'Usati di recente'), entries: recent });

        for (const set of catalog.sets) {
            if (set.entries.length) next.push({ id: set.id, title: set.title, entries: set.entries });
        }

        return next;
    }, [catalog.entries, catalog.favoriteIds, catalog.recentIds, catalog.sets, search]);

    const applyHabbicon = async (habbiconId: number, keepOpen: boolean) => {
        await HabbiconAssetManager.getInstance().preload();
        SendMessageComposer(new UseHabbiconComposer(habbiconId));
        catalog.noteUsed(habbiconId);
        onUsed(keepOpen);
    };

    return (
        <div className="swf-chat-habbicons">
            <div className="swf-chat-habbicons__bar">
                <div className="ui-input-wrap">
                    <FaSearch className="ui-input-wrap__icon" size={12} />
                    <input
                        className="ui-input"
                        maxLength={24}
                        placeholder={localizeWithFallback('generic.search', 'Cerca')}
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    {search && (
                        <button aria-label={localizeWithFallback('generic.clear', 'Cancella')} className="ui-input-wrap__action" type="button" onClick={() => setSearch('')}>
                            <FaTimes size={10} />
                        </button>
                    )}
                </div>
                <button className="ui-pill ui-pill--sm" type="button" onClick={onOpenBook}>
                    {localizeWithFallback('habbicons.hud.get_more', 'Collezione')}
                </button>
            </div>
            {sections.length > 0 ? (
                <div className="swf-chat-habbicons__sections has-classic-scrollbar">
                    {sections.map((section) => (
                        <section key={section.id}>
                            <span className="ui-eyebrow">{section.title}</span>
                            <div className="habbicon-grid">
                                {section.entries.map((entry) => (
                                    <button
                                        className="habbicon-tile"
                                        key={entry.id}
                                        title={localizeHabbiconName(entry)}
                                        type="button"
                                        onClick={(event) => void applyHabbicon(entry.id, event.shiftKey)}
                                    >
                                        <span style={habbiconSpriteStyle(entry, catalog.baseUrl)} />
                                    </button>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            ) : (
                <span className="ui-note swf-chat-habbicons__empty">{localizeWithFallback('habbicons.no_habbicons', 'Nessun habbicon trovato')}</span>
            )}
        </div>
    );
};
