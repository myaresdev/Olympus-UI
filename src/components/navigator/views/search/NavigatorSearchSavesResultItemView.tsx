import { NavigatorDeleteSavedSearchComposer, NavigatorSavedSearch } from '@olympus/renderer';
import { FC, MouseEvent } from 'react';
import { FaBookmark, FaTimes } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { useNavigatorUiStore } from '../../../../hooks';

export interface NavigatorSearchSavesResultItemViewProps {
    search: NavigatorSavedSearch;
}

const savedSearchLabel = (search: NavigatorSavedSearch) => {
    let code = search.code || '';

    if (code.startsWith('${')) code = code.slice(2, code.length - 1);
    if (code.startsWith('category__')) code = code.slice('category__'.length);

    const title = localizeWithFallback('navigator.searchcode.title.' + code, localizeWithFallback(code, search.code || code));

    return search.filter ? `${title} - ${search.filter}` : title;
};

export const NavigatorSearchSavesResultItemView: FC<NavigatorSearchSavesResultItemViewProps> = (props) => {
    const { search = null } = props;
    const title = savedSearchLabel(search);

    const openSearch = () => {
        useNavigatorUiStore.getState().setSearch(search.code, search.filter || '');
        useNavigatorUiStore.getState().show();
    };

    const deleteSearch = (event: MouseEvent) => {
        event.stopPropagation();
        SendMessageComposer(new NavigatorDeleteSavedSearchComposer(search.id));
    };

    return (
        <div className="saved-search-row nitro-navigator-sidebar-item">
            <button type="button" className="saved-search-row__open" title={LocalizeText('navigator.tooltip.open.saved.search')} onClick={openSearch}>
                <span className="nitro-navigator-sidebar-item-icon">
                    <FaBookmark />
                </span>
                <span className="saved-search-row__label nitro-navigator-sidebar-item-label">{title}</span>
            </button>
            <button
                type="button"
                className="saved-search-row__delete"
                aria-label={`${LocalizeText('navigator.tooltip.remove.saved.search')} ${title}`}
                title={LocalizeText('navigator.tooltip.remove.saved.search')}
                onClick={deleteSearch}
            >
                <FaTimes />
            </button>
        </div>
    );
};
