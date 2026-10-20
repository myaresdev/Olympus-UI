import { NavigatorSavedSearch } from '@olympus/renderer';
import { FC } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { useNavigatorData, useNavigatorRoomInfoPopupStore, useNavigatorUiStore } from '../../../hooks';
import { getNavigatorSectionIcon, unwrapTextKey } from '../navigatorIcons';
import { NavigatorSearchSavesResultItemView } from './search/NavigatorSearchSavesResultItemView';

interface SidebarEntry {
    key: string;
    label: string;
    view: string;
    section: string;
}

// Views Arcturus answers by name (NavigatorManager.getRoomsForCategory and the filter map).
const EXPLORE_ENTRIES: SidebarEntry[] = [
    { key: 'popular', label: 'Popular rooms', view: 'hotel_view', section: 'popular' },
    { key: 'highest_score', label: 'Top rated rooms', view: 'highest_score', section: '' },
    { key: 'with_friends', label: 'Rooms where my friends are', view: 'with_friends', section: '' },
    { key: 'official_view', label: 'Official rooms', view: 'official_view', section: '' },
    { key: 'roomads_view', label: 'Events', view: 'roomads_view', section: '' }
];

const MINE_ENTRIES: SidebarEntry[] = [
    { key: 'favorites', label: 'My favourite rooms', view: 'favorites', section: '' },
    { key: 'my', label: 'My rooms', view: 'my', section: '' },
    { key: 'history_freq', label: 'Frequently visited rooms', view: 'history_freq', section: '' },
    { key: 'my_groups', label: 'My group rooms', view: 'my_groups', section: '' },
    { key: 'with_rights', label: 'Rooms where I have rights', view: 'with_rights', section: '' }
];

// Short sidebar captions live in UITexts; the long hotel texts remain the fallback.
const entryLabel = (entry: SidebarEntry) => {
    const code = entry.key === 'official_view' ? 'official' : entry.key === 'roomads_view' ? 'top_promotions' : entry.key;

    return localizeWithFallback('navigator.sidebar.' + entry.key, localizeWithFallback('navigator.searchcode.title.' + code, entry.label));
};

export const NavigatorSidebarView: FC<{ searches: NavigatorSavedSearch[] }> = (props) => {
    const { searches = [] } = props;
    const { categories } = useNavigatorData();
    const currentTabCode = useNavigatorUiStore((state) => state.currentTabCode);
    const currentFilter = useNavigatorUiStore((state) => state.currentFilter);
    const sectionCode = useNavigatorUiStore((state) => state.sectionCode);

    const isActive = (entry: SidebarEntry) => currentTabCode === entry.view && !currentFilter && sectionCode === entry.section;

    const open = (entry: SidebarEntry) => {
        useNavigatorRoomInfoPopupStore.getState().hide();
        useNavigatorUiStore.getState().setSearch(entry.view, '');
        if (entry.section) useNavigatorUiStore.getState().setSection(entry.section);
    };

    const renderEntry = (entry: SidebarEntry) => {
        const Icon = getNavigatorSectionIcon(entry.key === 'popular' ? 'popular' : entry.section || entry.view);
        const active = isActive(entry);

        return (
            <button
                key={entry.key}
                type="button"
                className={`nitro-navigator-sidebar-item${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => open(entry)}
            >
                <span className="nitro-navigator-sidebar-item-icon">
                    <Icon />
                </span>
                <span className="nitro-navigator-sidebar-item-label">{entryLabel(entry)}</span>
            </button>
        );
    };

    // hotel_view lists one block per flat category that has rooms; a category entry narrows the view to its block.
    const categoryEntries: SidebarEntry[] = (categories || [])
        .filter((category) => category.visible && !category.staffOnly)
        .map((category) => {
            const key = unwrapTextKey(category.name);

            return { key: `category-${category.id}`, label: key ? LocalizeText(key) : category.name, view: 'hotel_view', section: category.name };
        });

    return (
        <nav className="nitro-navigator-sidebar" aria-label={localizeWithFallback('navigator.title', 'Navigator')}>
            <div className="nitro-navigator-sidebar-scroll">
                <div className="nitro-navigator-sidebar-group">{EXPLORE_ENTRIES.map(renderEntry)}</div>
                <div className="nitro-navigator-sidebar-group">{MINE_ENTRIES.map(renderEntry)}</div>
                {categoryEntries.length > 0 && (
                    <div className="nitro-navigator-sidebar-group">
                        <span className="nitro-navigator-sidebar-label">{localizeWithFallback('navigator.sidebar.categories', 'Browse by category')}</span>
                        {categoryEntries.map((entry) => {
                            const Icon = getNavigatorSectionIcon(entry.section);
                            const active = isActive(entry);

                            return (
                                <button
                                    key={entry.key}
                                    type="button"
                                    className={`nitro-navigator-sidebar-item${active ? ' is-active' : ''}`}
                                    aria-pressed={active}
                                    onClick={() => open(entry)}
                                >
                                    <span className="nitro-navigator-sidebar-item-icon">
                                        <Icon />
                                    </span>
                                    <span className="nitro-navigator-sidebar-item-label">{entry.label}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
                {searches.length > 0 && (
                    <div className="nitro-navigator-sidebar-group">
                        <span className="nitro-navigator-sidebar-label">{LocalizeText('navigator.quick.links.title')}</span>
                        {searches.map((search) => (
                            <NavigatorSearchSavesResultItemView key={search.id} search={search} />
                        ))}
                    </div>
                )}
            </div>
        </nav>
    );
};
