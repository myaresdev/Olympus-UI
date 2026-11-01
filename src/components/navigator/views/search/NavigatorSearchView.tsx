import { NavigatorSearchComposer, NavigatorSearchResultSet } from '@olympus/renderer';
import { FC, FormEvent, useEffect, useState } from 'react';
import { FaPen, FaSearch, FaSyncAlt, FaTimes } from 'react-icons/fa';
import { INavigatorSearchFilter, LocalizeText, SearchFilterOptions, SendMessageComposer } from '../../../../api';
import { useNavigatorData, useNavigatorUiStore } from '../../../../hooks';
import { NavigatorFilterChipsView } from './NavigatorFilterChipsView';

interface NavigatorSearchViewProps {
    searchResult: NavigatorSearchResultSet | null;
}

const buildQuery = (filterIndex: number, value: string) => {
    const searchFilter: INavigatorSearchFilter = SearchFilterOptions[filterIndex] ?? SearchFilterOptions[0];

    return (searchFilter.query ? searchFilter.query + ':' : '') + value;
};

export const NavigatorSearchView: FC<NavigatorSearchViewProps> = (props) => {
    const { searchResult } = props;
    const [searchFilterIndex, setSearchFilterIndex] = useState(0);
    const [inputText, setInputText] = useState('');
    const { topLevelContext } = useNavigatorData();
    const tabCode = useNavigatorUiStore((state) => state.currentTabCode);
    const currentFilter = useNavigatorUiStore((state) => state.currentFilter);
    const placeholder = LocalizeText('navigator.filter.input.placeholder');
    const hasQuery = inputText.length > 0;

    useEffect(() => {
        if (!searchResult) return;

        const split = searchResult.data.split(':');

        let filter: INavigatorSearchFilter = null;
        let value: string = '';

        if (split.length >= 2) {
            const [query, ...rest] = split;

            filter = SearchFilterOptions.find((option) => option.query === query);
            value = rest.join(':');
        } else {
            value = searchResult.data;
        }

        if (!filter) filter = SearchFilterOptions[0];

        setSearchFilterIndex(SearchFilterOptions.findIndex((option) => option === filter));
        setInputText(value);
    }, [searchResult]);

    const submitSearch = (value = inputText) => {
        if (!topLevelContext) return;
        useNavigatorUiStore.getState().setFilter(buildQuery(searchFilterIndex, value));
    };

    const onSubmit = (event: FormEvent) => {
        event.preventDefault();
        submitSearch();
    };

    const refreshSearch = () => {
        if (!tabCode) return;

        const query = currentFilter || buildQuery(searchFilterIndex, inputText);

        // A typed search that was never submitted goes through the store, so its reply matches the filter on screen.
        if (query !== currentFilter) {
            useNavigatorUiStore.getState().setFilter(query);
            return;
        }

        SendMessageComposer(new NavigatorSearchComposer(tabCode, query));
    };

    const clearSearch = () => {
        setInputText('');
        if (currentFilter) useNavigatorUiStore.getState().setFilter('');
    };

    return (
        <form onSubmit={onSubmit} className="nitro-navigator-search">
            <NavigatorFilterChipsView value={searchFilterIndex} onChange={setSearchFilterIndex} />
            <div className={`nitro-navigator-search-field${hasQuery ? '' : ' is-placeholder'}`}>
                <FaSearch className="nitro-navigator-search-icon" />
                <input
                    className="nitro-navigator-search-input"
                    name="q"
                    placeholder={placeholder}
                    type="text"
                    value={inputText}
                    onChange={(event) => setInputText(event.target.value)}
                />
                <button
                    type={hasQuery ? 'button' : 'submit'}
                    className="nitro-navigator-search-clear"
                    aria-label={hasQuery ? LocalizeText('generic.clear') : placeholder}
                    onClick={hasQuery ? clearSearch : undefined}
                >
                    {hasQuery ? <FaTimes /> : <FaPen />}
                </button>
            </div>
            {hasQuery && (
                <button type="button" className="nitro-navigator-search-refresh" aria-label={LocalizeText('generic.refresh')} onClick={refreshSearch}>
                    <FaSyncAlt />
                </button>
            )}
        </form>
    );
};
