import { AvatarDirectionAngle, GetSessionDataManager } from '@olympus/renderer';
import { ChangeEvent, FC, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaChevronLeft, FaChevronRight, FaSearch } from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { AvatarStagePreviewView } from './AvatarStagePreviewView';
import { AVATAR_PICKER_PAGE_SIZE, AvatarPickerItem, filterPickerItems } from './avatarPicker.helpers';

const DEFAULT_DIRECTION = 4;
// Window 520 less the header and the body padding: the stage fills the left column.
const HERO_HEIGHT = 428;

export interface AvatarPickerAction {
    label: string;
    onClick: () => void;
    disabled?: boolean;
}

export interface AvatarPickerOwnedFilter {
    label: string;
    enabled: boolean;
    onToggle: () => void;
    isOwned: (id: number) => boolean;
}

interface AvatarPickerWindowProps {
    className: string;
    uniqueKey: string;
    title: string;
    items: AvatarPickerItem[];
    loadError?: string;
    selectedId: number;
    onSelect: (id: number) => void;
    activeId: number;
    countLabel: (shown: number, total: number) => string;
    activeBadge: string;
    ownedBadge?: string;
    ownedFilter?: AvatarPickerOwnedFilter;
    previewEffect?: number;
    previewHandItem?: number;
    primary: AvatarPickerAction;
    secondary: AvatarPickerAction;
    onClose: () => void;
    children?: ReactNode;
}

/**
 * One window for picking something to put on the avatar - an effect, a hand
 * item: the avatar on the catalog stage as a full-height picture on the left,
 * with the caption and the actions laid over its foot, a searchable list of
 * cards on the right. Who owns what and what the server
 * reports as active come from the caller.
 */
export const AvatarPickerWindow: FC<AvatarPickerWindowProps> = (props) => {
    const {
        className,
        uniqueKey,
        title,
        items,
        loadError = null,
        selectedId,
        onSelect,
        activeId,
        countLabel,
        activeBadge,
        ownedBadge = null,
        ownedFilter = null,
        previewEffect = 0,
        previewHandItem = 0,
        primary,
        secondary,
        onClose,
        children = null
    } = props;
    const [direction, setDirection] = useState<number>(DEFAULT_DIRECTION);
    const [query, setQuery] = useState<string>('');
    const [visibleCount, setVisibleCount] = useState<number>(AVATAR_PICKER_PAGE_SIZE);
    const selectedRowRef = useRef<HTMLButtonElement>(null);

    const session = GetSessionDataManager();
    const figure = session?.figure ?? '';
    const gender = session?.gender ?? 'M';

    const rotateFigure = useCallback((delta: number) => {
        setDirection((prev) => {
            let next = prev + delta;

            if (next < AvatarDirectionAngle.MIN_DIRECTION) next = AvatarDirectionAngle.MAX_DIRECTION;
            if (next > AvatarDirectionAngle.MAX_DIRECTION) next = AvatarDirectionAngle.MIN_DIRECTION;

            return next;
        });
    }, []);

    const filteredItems = useMemo(() => {
        const pool = ownedFilter?.enabled ? items.filter((item) => ownedFilter.isOwned(item.id)) : items;

        return filterPickerItems(pool, query);
    }, [items, query, ownedFilter]);

    const onQueryChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setQuery(event.target.value);
        setVisibleCount(AVATAR_PICKER_PAGE_SIZE);
    }, []);

    const visibleItems = filteredItems.slice(0, visibleCount);
    const hasMore = filteredItems.length > visibleItems.length;
    const selectedItem = selectedId ? items.find((item) => item.id === selectedId) : null;

    const jumpToSelected = useCallback(() => {
        if (!selectedId) return;

        const indexInFiltered = filteredItems.findIndex((item) => item.id === selectedId);
        const indexInAll = items.findIndex((item) => item.id === selectedId);

        if (indexInFiltered === -1) {
            setQuery('');
            if (indexInAll >= visibleCount) setVisibleCount(Math.ceil((indexInAll + 1) / AVATAR_PICKER_PAGE_SIZE) * AVATAR_PICKER_PAGE_SIZE);
        } else if (indexInFiltered >= visibleCount) {
            setVisibleCount(Math.ceil((indexInFiltered + 1) / AVATAR_PICKER_PAGE_SIZE) * AVATAR_PICKER_PAGE_SIZE);
        }

        requestAnimationFrame(() => selectedRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }, [selectedId, filteredItems, items, visibleCount]);

    useEffect(() => {
        setVisibleCount(AVATAR_PICKER_PAGE_SIZE);
    }, [ownedFilter?.enabled]);

    return (
        <NitroCardView className={`avatar-picker-window ${className}`} isResizable={false} uniqueKey={uniqueKey} theme="primary-slim">
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <span className="avatar-picker-header-title">{title}</span>
            </NitroCardHeaderView>
            <NitroCardContentView className="avatar-picker-body">
                <div className="avatar-picker-hero">
                    <AvatarStagePreviewView
                        figure={figure}
                        gender={gender}
                        direction={direction}
                        effect={previewEffect}
                        handItem={previewHandItem}
                        height={HERO_HEIGHT}
                    />
                    <div className="avatar-picker-hero__shade" />
                    <div className="avatar-picker-rotate" role="group" aria-label={localizeWithFallback('generic.rotate', 'Ruota')}>
                        <button
                            type="button"
                            className="avatar-picker-rotate-pill"
                            onClick={() => rotateFigure(1)}
                            aria-label={localizeWithFallback('generic.rotate.left', 'Ruota a sinistra')}
                        >
                            <FaChevronLeft />
                        </button>
                        <button
                            type="button"
                            className="avatar-picker-rotate-pill"
                            onClick={() => rotateFigure(-1)}
                            aria-label={localizeWithFallback('generic.rotate.right', 'Ruota a destra')}
                        >
                            <FaChevronRight />
                        </button>
                    </div>
                    <div className="avatar-picker-hero__foot">
                        <div className={`avatar-picker-caption ${selectedItem ? '' : 'is-empty'}`}>
                            {selectedItem && <span className="avatar-picker-caption__id">#{selectedItem.id}</span>}
                            {selectedItem && selectedItem.id === activeId && <span className="avatar-picker-caption__state">{activeBadge}</span>}
                            <span className="avatar-picker-caption__name">
                                {selectedItem ? selectedItem.name : localizeWithFallback('avatar.picker.pick', 'Scegli dalla lista')}
                            </span>
                        </div>
                        <div className="avatar-picker-actions">
                            <button type="button" className="avatar-picker-action is-primary" disabled={primary.disabled} onClick={primary.onClick}>
                                {primary.label}
                            </button>
                            <button type="button" className="avatar-picker-action" disabled={secondary.disabled} onClick={secondary.onClick}>
                                {secondary.label}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="avatar-picker-main">
                    <label className="avatar-picker-search">
                        <FaSearch />
                        <input type="text" value={query} onChange={onQueryChange} placeholder={localizeWithFallback('generic.search', 'Cerca')} />
                    </label>
                    <div className="avatar-picker-meta">
                        <span className="avatar-picker-count">{countLabel(filteredItems.length, items.length)}</span>
                        {ownedFilter && (
                            <button type="button" className={`avatar-picker-chip ${ownedFilter.enabled ? 'is-on' : ''}`} onClick={ownedFilter.onToggle}>
                                {ownedFilter.label}
                            </button>
                        )}
                        {selectedId > 0 && (
                            <button type="button" className="avatar-picker-chip" onClick={jumpToSelected}>
                                #{selectedId}
                            </button>
                        )}
                    </div>
                    {children}
                    <div className="avatar-picker-list">
                        {loadError && <div className="avatar-picker-empty is-error">{loadError}</div>}
                        {!loadError && !items.length && <div className="avatar-picker-empty">{localizeWithFallback('generic.loading', 'Caricamento…')}</div>}
                        {!!items.length && !filteredItems.length && (
                            <div className="avatar-picker-empty">{localizeWithFallback('generic.search.noresults', 'Nessun risultato')}</div>
                        )}
                        {visibleItems.map((item) => {
                            const isSelected = item.id === selectedId;
                            const isActive = item.id === activeId;
                            const owned = ownedFilter?.isOwned(item.id) ?? false;

                            return (
                                <button
                                    key={item.id}
                                    ref={isSelected ? selectedRowRef : undefined}
                                    type="button"
                                    className={`avatar-picker-row ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                                    onClick={() => onSelect(item.id)}
                                    title={item.name}
                                >
                                    <span className="avatar-picker-row__id">{item.id}</span>
                                    <span className="avatar-picker-row__name">{item.name}</span>
                                    {isActive && <span className="avatar-picker-badge is-active">{activeBadge}</span>}
                                    {!isActive && owned && ownedBadge && <span className="avatar-picker-badge">{ownedBadge}</span>}
                                </button>
                            );
                        })}
                        {hasMore && (
                            <button type="button" className="avatar-picker-more" onClick={() => setVisibleCount((prev) => prev + AVATAR_PICKER_PAGE_SIZE)}>
                                {localizeWithFallback('navigator.show.more', 'Mostra di più')}
                                <span>({filteredItems.length - visibleItems.length})</span>
                            </button>
                        )}
                    </div>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
