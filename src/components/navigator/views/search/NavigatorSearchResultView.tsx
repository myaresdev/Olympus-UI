import { NavigatorSearchResultList, NavigatorSearchSaveComposer } from '@olympus/renderer';
import { FC } from 'react';
import { FaArrowLeft, FaArrowRight, FaChevronDown, FaChevronRight, FaList, FaThLarge } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback, NavigatorSearchResultViewDisplayMode, SendMessageComposer } from '../../../../api';
import { LayoutSearchSavesView } from '../../../../common';
import { useNavigatorData, useNavigatorUiStore } from '../../../../hooks';
import { getNavigatorSectionIcon } from '../../navigatorIcons';
import { NavigatorSearchResultItemView } from './NavigatorSearchResultItemView';

export interface NavigatorSearchResultViewProps {
    searchResult: NavigatorSearchResultList;
    parentCode?: string;
    parentFilter?: string;
    forceOpen?: boolean;
    /** Several blocks are on screen: "see all" narrows the view to this one. */
    canNarrow?: boolean;
    /** This block is the only one shown because the user narrowed to it. */
    isNarrowed?: boolean;
}

const isEventView = (code: string) => code === 'roomads_view' || code === 'new_ads' || code.startsWith('eventcategory__');

export const NavigatorSearchResultView: FC<NavigatorSearchResultViewProps> = (props) => {
    const { searchResult = null, parentCode = '', parentFilter = '', forceOpen = false, canNarrow = false, isNarrowed = false } = props;
    const { topLevelContext } = useNavigatorData();
    const isExtended = useNavigatorUiStore((state) => {
        if (forceOpen && !state.collapsedResultCodes.includes(searchResult.code)) return true;

        return state.expandedResultCodes.includes(searchResult.code) || (!state.collapsedResultCodes.includes(searchResult.code) && !searchResult.closed);
    });
    const displayMode = useNavigatorUiStore((state) => state.resultViewModes[searchResult.code] ?? searchResult.mode);

    const getResultTitle = () => {
        const name = searchResult.code;

        if (!name || !name.length) return searchResult.data;
        if (name.startsWith('${')) return LocalizeText(name.slice(2, name.length - 1));

        return localizeWithFallback('navigator.searchcode.title.' + name, searchResult.data || name);
    };

    const toggleDisplayMode = () => {
        const nextMode =
            displayMode === NavigatorSearchResultViewDisplayMode.LIST
                ? NavigatorSearchResultViewDisplayMode.THUMBNAILS
                : NavigatorSearchResultViewDisplayMode.LIST;

        useNavigatorUiStore.getState().setResultViewMode(searchResult.code, nextMode);
    };

    const showMore = () => {
        if (searchResult.action == 1) {
            useNavigatorUiStore.getState().setSearch(searchResult.code, parentFilter);
            return;
        }
        if (searchResult.action == 2 && topLevelContext) useNavigatorUiStore.getState().setSearch(topLevelContext.code, '');
    };

    const seeAll = () => {
        if (searchResult.action == 1) {
            showMore();
            return;
        }
        useNavigatorUiStore.getState().setSection(searchResult.code);
    };

    const isTileMode = displayMode >= NavigatorSearchResultViewDisplayMode.THUMBNAILS;
    const resultTitle = getResultTitle();
    const listViewLabel = localizeWithFallback('navigator.viewmode.list', 'Show rooms as a list');
    const tileViewLabel = localizeWithFallback('navigator.viewmode.tiles', 'Show rooms as tiles');
    const hideSave = parentCode === 'official_view' || searchResult.code === 'official_view';
    const eventTitle = isEventView(searchResult.code) || isEventView(parentCode);
    const showSeeAll = searchResult.action == 1 || canNarrow;
    const showBack = searchResult.action == 2 || isNarrowed;
    const Icon = getNavigatorSectionIcon(searchResult.code);

    return (
        <section className={`nitro-navigator-section${isExtended ? '' : ' is-collapsed'}`}>
            <header className="nitro-navigator-section-header">
                <button
                    type="button"
                    className="nitro-navigator-section-toggle"
                    aria-label={resultTitle}
                    aria-expanded={isExtended}
                    onClick={() => useNavigatorUiStore.getState().setResultCollapsed(searchResult.code, isExtended)}
                >
                    <span className="nitro-navigator-section-icon">
                        <Icon />
                    </span>
                    <span className="nitro-navigator-section-title">{resultTitle}</span>
                    <span className="nitro-navigator-section-caret">{isExtended ? <FaChevronDown /> : <FaChevronRight />}</span>
                </button>
                <div className="nitro-navigator-section-controls">
                    {displayMode === NavigatorSearchResultViewDisplayMode.LIST && (
                        <button type="button" className="nitro-navigator-icon-button" aria-label={tileViewLabel} title={tileViewLabel} onClick={toggleDisplayMode}>
                            <FaThLarge />
                        </button>
                    )}
                    {isTileMode && (
                        <button type="button" className="nitro-navigator-icon-button" aria-label={listViewLabel} title={listViewLabel} onClick={toggleDisplayMode}>
                            <FaList />
                        </button>
                    )}
                    {!hideSave && (
                        <LayoutSearchSavesView
                            title={LocalizeText('navigator.tooltip.add.saved.search')}
                            onClick={() => SendMessageComposer(new NavigatorSearchSaveComposer(searchResult.code, parentFilter))}
                        />
                    )}
                    {showBack && (
                        <button
                            type="button"
                            className="nitro-navigator-section-link"
                            onClick={isNarrowed && searchResult.action != 2 ? () => useNavigatorUiStore.getState().setSection('') : showMore}
                        >
                            <FaArrowLeft />
                            <span>{LocalizeText('navigator.back')}</span>
                        </button>
                    )}
                    {!showBack && showSeeAll && (
                        <button type="button" className="nitro-navigator-section-link" onClick={seeAll}>
                            <span>{localizeWithFallback('navigator.more.rooms', 'See all')}</span>
                            <FaArrowRight />
                        </button>
                    )}
                </div>
            </header>
            {isExtended && (
                <div className={isTileMode ? 'nitro-navigator-tiles' : 'nitro-navigator-rows'}>
                    {searchResult.rooms.map((room, index) => (
                        <NavigatorSearchResultItemView
                            key={room.roomId || index}
                            roomData={room}
                            thumbnail={isTileMode}
                            eventTitle={eventTitle}
                            stripe={isTileMode ? Math.floor(index / 3) % 2 === 1 : index % 2 === 1}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};
