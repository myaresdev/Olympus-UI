import { FC, MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { HabbiconEntry, HabbiconSet, habbiconSpriteStyle, localizeHabbiconName, localizeWithFallback } from '../../../../api';
import { HabbiconFavorite, HabbiconsLogo } from '../../../../assets/images/habbicons';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';

type HabbiconHubViewProps = {
    baseUrl: string;
    sets: HabbiconSet[];
    favoriteIds: number[];
    onClose: () => void;
    onToggleFavorite: (habbiconId: number) => void;
};

type TabMode = 'all_sets' | 'owned' | 'favourited';

const TABS: { id: TabMode; key: string; fallback: string }[] = [
    { id: 'all_sets', key: 'habbicon_book.tab.all_sets', fallback: 'Tutti i set' },
    { id: 'owned', key: 'habbicon_book.tab.owned', fallback: 'Posseduti' },
    { id: 'favourited', key: 'habbicon_book.tab.favourited', fallback: 'Preferiti' }
];

export const HabbiconHubView: FC<HabbiconHubViewProps> = ({ baseUrl, sets, favoriteIds, onClose, onToggleFavorite }) => {
    const [tab, setTab] = useState<TabMode>('all_sets');
    const [activeSetId, setActiveSetId] = useState(sets[0]?.id || '');
    const [popupId, setPopupId] = useState(0);
    const popupRef = useRef<HTMLDivElement>(null);
    const ownedCount = sets.reduce((total, set) => total + set.entries.length, 0);
    const completedSets = sets.filter((set) => set.entries.length > 0).length;
    const activeSet = sets.find((set) => set.id === activeSetId) || sets[0];
    const activeTab = TABS.find((entry) => entry.id === tab);
    const entriesById = useMemo(() => new Map(sets.flatMap((set) => set.entries).map((entry) => [entry.id, entry])), [sets]);
    const favoriteEntries = useMemo(() => favoriteIds.map((id) => entriesById.get(id)).filter(Boolean) as HabbiconEntry[], [entriesById, favoriteIds]);

    useEffect(() => {
        if (!sets.some((set) => set.id === activeSetId) && sets[0]) setActiveSetId(sets[0].id);
    }, [activeSetId, sets]);

    useEffect(() => {
        const onDocumentDown = (event: MouseEvent) => {
            if (popupRef.current && !popupRef.current.contains(event.target as Node)) setPopupId(0);
        };

        document.addEventListener('mousedown', onDocumentDown);

        return () => document.removeEventListener('mousedown', onDocumentDown);
    }, []);

    const onTileClick = (event: ReactMouseEvent, habbiconId: number) => {
        event.stopPropagation();
        setPopupId((current) => (current === habbiconId ? 0 : habbiconId));
    };

    const popupEntry = popupId ? entriesById.get(popupId) : null;
    const popupFavorite = popupEntry ? favoriteIds.includes(popupEntry.id) : false;

    const renderTiles = (entries: HabbiconEntry[]) =>
        entries.map((entry) => (
            <button
                className={`habbicon-tile${popupId === entry.id ? ' is-active' : ''}`}
                key={entry.id}
                title={localizeHabbiconName(entry)}
                type="button"
                onClick={(event) => onTileClick(event, entry.id)}
            >
                <span style={habbiconSpriteStyle(entry, baseUrl)} />
                {favoriteIds.includes(entry.id) && <img alt="" className="habbicon-tile__fav" src={HabbiconFavorite} />}
            </button>
        ));

    const renderProgress = (count: number) => (
        <div className="habbicon-hub-window__progress">
            <div className="habbicon-hub-window__bar">
                <span style={{ width: count ? '100%' : '0%' }} />
            </div>
            <strong>
                {count} / {count}
            </strong>
        </div>
    );

    return (
        <NitroCardView
            className="habbicon-hub-window ui-flat ui-flat--brand w-[600px] max-w-[95vw]"
            isResizable={false}
            theme="primary-slim"
            uniqueKey="habbicon-hub"
            windowPosition={DraggableWindowPosition.CENTER}
        >
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <div className="ui-brand">
                    <div className="ui-brand__icon">
                        <img alt="" src={HabbiconsLogo} />
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{localizeWithFallback('habbicon_book.title', 'Collezione Habbicons')}</span>
                        <span className="ui-brand__subtitle">{localizeWithFallback('habbicon_book.subtitle', 'Colleziona i set e usa gli Habbicons nelle stanze.')}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <div className="habbicon-hub-window__tabs" role="tablist">
                {TABS.map((entry) => (
                    <button
                        aria-selected={tab === entry.id}
                        className={`ui-pill${tab === entry.id ? ' is-active' : ''}`}
                        key={entry.id}
                        role="tab"
                        type="button"
                        onClick={() => setTab(entry.id)}
                    >
                        {localizeWithFallback(entry.key, entry.fallback)}
                    </button>
                ))}
            </div>
            <NitroCardContentView>
                <div className="ui-pane habbicon-hub-window__stats">
                    <div className="habbicon-hub-window__stat">
                        <span className="ui-eyebrow">{localizeWithFallback('habbicons.owned.description', 'Habbicons posseduti')}</span>
                        <strong>{ownedCount}</strong>
                    </div>
                    <div className="habbicon-hub-window__stat">
                        <span className="ui-eyebrow">{localizeWithFallback('habbicon_book.sets_completed', 'Set completati')}</span>
                        <strong>{completedSets}</strong>
                    </div>
                    {renderProgress(ownedCount)}
                </div>
                {tab === 'all_sets' && (
                    <div className="habbicon-hub-window__sets">
                        <div className="habbicon-hub-window__rail has-classic-scrollbar">
                            {sets.map((set) => {
                                const icon = set.entries[0];

                                return (
                                    <button
                                        className={`ui-row ui-row--click${set.id === activeSet?.id ? ' is-active' : ''}`}
                                        key={set.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveSetId(set.id);
                                            setPopupId(0);
                                        }}
                                    >
                                        {icon && <span className="habbicon-hub-window__rail-icon" style={habbiconSpriteStyle(icon, baseUrl)} />}
                                        <span className="ui-row__copy">
                                            <span className="ui-row__title">{set.title}</span>
                                            <span className="ui-row__desc">
                                                {set.entries.length} / {set.entries.length}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        {activeSet && (
                            <div className="ui-pane habbicon-hub-window__page">
                                <span className="ui-pane__title">{activeSet.title}</span>
                                {activeSet.description && <span className="ui-note">{activeSet.description}</span>}
                                {renderProgress(activeSet.entries.length)}
                                <div className="habbicon-grid has-classic-scrollbar">{renderTiles(activeSet.entries)}</div>
                            </div>
                        )}
                    </div>
                )}
                {tab !== 'all_sets' && (
                    <div className="ui-pane habbicon-hub-window__tray has-classic-scrollbar">
                        <span className="ui-pane__title">{localizeWithFallback(activeTab.key, activeTab.fallback)}</span>
                        <span className="ui-note">{localizeWithFallback('habbicon_book.tray.summary', 'I tuoi Habbicons, divisi per set.')}</span>
                        {(tab === 'owned' ? sets : [{ id: 'favourited', title: '', description: '', entries: favoriteEntries }]).map(
                            (set) =>
                                set.entries.length > 0 && (
                                    <section key={set.id}>
                                        {set.title && <span className="ui-eyebrow">{set.title}</span>}
                                        <div className="habbicon-grid">{renderTiles(set.entries)}</div>
                                    </section>
                                )
                        )}
                    </div>
                )}
                {popupEntry && (
                    <div className="habbicon-hub-window__popup" ref={popupRef}>
                        <strong>{localizeHabbiconName(popupEntry)}</strong>
                        <button className={`ui-pill ui-pill--sm ${popupFavorite ? 'ui-pill--danger' : 'ui-pill--accent'}`} type="button" onClick={() => onToggleFavorite(popupEntry.id)}>
                            {popupFavorite
                                ? localizeWithFallback('habbicon.favourite.remove', 'Rimuovi dai preferiti')
                                : localizeWithFallback('habbicon.favourite.add', 'Aggiungi ai preferiti')}
                        </button>
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
