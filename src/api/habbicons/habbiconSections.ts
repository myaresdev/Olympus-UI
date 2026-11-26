import { localizeWithFallback } from '../utils/localizeWithFallback';
import { type HabbiconEntry, type HabbiconSet, localizeHabbiconName } from './habbiconCatalog';

export type HabbiconSection = {
    id: string;
    title: string;
    entries: HabbiconEntry[];
};

type HabbiconSectionSource = {
    entries: HabbiconEntry[];
    favoriteIds: number[];
    recentIds: number[];
    sets: HabbiconSet[];
};

/** What a picker lists: the matches while a search is typed, otherwise the favourites, the recent ones and one section per set. */
export const buildHabbiconSections = ({ entries, favoriteIds, recentIds, sets }: HabbiconSectionSource, search: string): HabbiconSection[] => {
    const query = search.trim().toLowerCase();

    if (query) {
        const matches = entries.filter(
            (entry) =>
                localizeHabbiconName(entry).toLowerCase().includes(query) || entry.nameKey.toLowerCase().includes(query) || entry.id.toString().includes(query)
        );

        return matches.length ? [{ id: 'search', title: localizeWithFallback('habbicon.search.results', 'Risultati della ricerca'), entries: matches }] : [];
    }

    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const known = (ids: number[]) => ids.map((id) => byId.get(id)).filter(Boolean) as HabbiconEntry[];
    const favorites = known(favoriteIds);
    const recent = known(recentIds);
    const sections: HabbiconSection[] = [];

    if (favorites.length) sections.push({ id: 'favorites', title: localizeWithFallback('habbicons.favourites.title', 'Preferiti'), entries: favorites });
    if (recent.length) sections.push({ id: 'recent', title: localizeWithFallback('habbicon.recently.used', 'Usati di recente'), entries: recent });

    for (const set of sets) {
        if (set.entries.length) sections.push({ id: set.id, title: set.title, entries: set.entries });
    }

    return sections;
};
