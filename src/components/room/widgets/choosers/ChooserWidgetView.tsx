import { FurniturePickupAllComposer } from '@olympus/renderer';
import { FC, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { FaCheck, FaSearch } from 'react-icons/fa';
import { chooserSelectionVisualizer, LocalizeText, RoomObjectItem, SendMessageComposer } from '../../../../api';
import { InfiniteScroll, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useHasPermission } from '../../../../hooks';
import { classNames } from '../../../../layout';

const LIMIT_FURNI_PICKALL = 100;

interface ChooserWidgetViewProps {
    title: string;
    items: RoomObjectItem[];
    selectItem: (item: RoomObjectItem) => void;
    onClose: () => void;
    pickallFurni?: boolean;
    type?: 'furni' | 'users';
}

export const ChooserWidgetView: FC<ChooserWidgetViewProps> = (props) => {
    const { title = null, items = [], selectItem = null, onClose = null, pickallFurni = false, type = 'furni' } = props;
    const [selectedItems, setSelectedItems] = useState<RoomObjectItem[]>([]);
    const [searchValue, setSearchValue] = useState('');
    const [checkAll, setCheckAll] = useState(false);
    const [checkedIds, setCheckedIds] = useState<number[]>([]);
    const canSeeId = useHasPermission('acc_supporttool');

    const ownerNames = useMemo(() => {
        const names = Array.from(new Set(items.map((item) => item.ownerName || 'Unknown')));
        return names.sort();
    }, [items]);

    const [selectedFilter, setSelectedFilter] = useState(() => {
        if (pickallFurni) return 'all';
        return ownerNames.length > 0 ? ownerNames[0] : '';
    });

    useEffect(() => {
        if (!pickallFurni && ownerNames.length > 0 && !selectedFilter) setSelectedFilter(ownerNames[0]);
    }, [pickallFurni, ownerNames, selectedFilter]);

    const checkedId = (id?: number) => {
        if (id) {
            if (isChecked(id)) setCheckedIds(checkedIds.filter((x) => x !== id));
            else if (checkedIds.length < LIMIT_FURNI_PICKALL) setCheckedIds([...checkedIds, id]);
        } else {
            setCheckAll((value) => !value);

            if (!checkAll) {
                const allItems = filteredItems.slice(0, LIMIT_FURNI_PICKALL);
                setCheckedIds(allItems.map((x) => x.id));
                setSelectedItems(allItems);
            } else {
                setCheckedIds([]);
                setSelectedItems([]);
                chooserSelectionVisualizer.clearAll();
            }
        }
    };

    const isChecked = (id: number) => checkedIds.includes(id);

    const onClickPickAll = () => {
        SendMessageComposer(new FurniturePickupAllComposer(...checkedIds));
        setCheckedIds([]);
        setCheckAll(false);
        chooserSelectionVisualizer.clearAll();
        setSelectedItems([]);
    };

    const filteredItems = useMemo(() => {
        const value = searchValue.toLocaleLowerCase();

        return items
            .filter((item) => {
                const matchesSearch = item.name?.toLocaleLowerCase().includes(value);
                const matchesFilter = !pickallFurni
                    ? selectedFilter
                        ? item.ownerName === selectedFilter
                        : true
                    : selectedFilter === 'all' || item.ownerName === selectedFilter;
                return matchesSearch && matchesFilter;
            })
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [items, searchValue, selectedFilter, pickallFurni]);

    const notifySelectionChange = useEffectEvent((items: RoomObjectItem[]) => {
        selectItem(items[items.length - 1]);

        chooserSelectionVisualizer.clearAll();
        items.forEach((item) => {
            if (item.id && item.category) chooserSelectionVisualizer.show(item.id, item.category);
        });
    });

    useEffect(() => {
        if (selectedItems.length === 0) return;

        notifySelectionChange(selectedItems);
    }, [selectedItems]);

    const toggleItemSelection = (item: RoomObjectItem) => {
        setSelectedItems((prev) => {
            if (prev.some((selected) => selected.id === item.id)) {
                chooserSelectionVisualizer.hide(item.id, item.category);
                return prev.filter((selected) => selected.id !== item.id);
            } else {
                return [...prev, item];
            }
        });
    };

    const handleClose = () => {
        chooserSelectionVisualizer.clearAll();
        setSelectedItems([]);
        onClose();
    };

    const ownerLabel = (item: RoomObjectItem): string => {
        const parts: string[] = [];

        if (type === 'furni' && item.ownerName && item.ownerName !== '-') parts.push(item.ownerName);
        if (canSeeId) parts.push(`#${item.id}`);

        return parts.join(' \u00b7 ');
    };

    return (
        <NitroCardView className="ui-flat ui-flat--forms nitro-chooser w-[440px] h-[460px]" theme="primary-slim">
            <NitroCardHeaderView headerText={title + ' (' + filteredItems.length + ')'} onCloseClick={handleClose} />
            <NitroCardContentView overflow="hidden" gap={1}>
                <div className="nitro-chooser__bar">
                    <div className="ui-input-wrap">
                        <FaSearch className="ui-input-wrap__icon" size={12} />
                        <input
                            className="ui-input"
                            type="text"
                            placeholder={LocalizeText('generic.search')}
                            value={searchValue}
                            onChange={(event) => setSearchValue(event.target.value)}
                        />
                    </div>
                    {pickallFurni && (
                        <select className="ui-select" value={selectedFilter} onChange={(event) => setSelectedFilter(event.target.value)}>
                            <option value="all">{LocalizeText('roomsettings.access_rights.anyone')}</option>
                            {ownerNames.map((value) => (
                                <option key={value} value={value}>
                                    {value}
                                </option>
                            ))}
                        </select>
                    )}
                </div>
                {pickallFurni && (
                    <label className="ui-row ui-row--click nitro-chooser__all">
                        <input type="checkbox" checked={checkAll} onChange={() => checkedId()} />
                        <span className="ui-row__grow">{LocalizeText('widget.chooser.checkall')}</span>
                        <span className="nitro-chooser__count">
                            {checkedIds.length}/{LIMIT_FURNI_PICKALL}
                        </span>
                    </label>
                )}
                <div className="nitro-chooser__list">
                    {filteredItems.length > 0 ? (
                        <InfiniteScroll
                            rows={filteredItems}
                            rowRender={(row) => {
                                const selected = selectedItems.some((item) => item.id === row.id);
                                const meta = ownerLabel(row);

                                return (
                                    <div
                                        className={classNames('ui-row ui-row--click nitro-chooser__item', selected && 'is-active')}
                                        onClick={() => {
                                            toggleItemSelection(row);
                                            if (pickallFurni) checkedId(row.id);
                                        }}
                                    >
                                        {pickallFurni && (
                                            <input
                                                type="checkbox"
                                                checked={isChecked(row.id)}
                                                onChange={() => checkedId(row.id)}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleItemSelection(row);
                                                }}
                                            />
                                        )}
                                        <span className="ui-row__copy">
                                            <span className="ui-row__title">{row.name}</span>
                                            {meta && <span className="ui-row__desc">{meta}</span>}
                                        </span>
                                        {selected && <FaCheck className="ui-row__chevron" />}
                                    </div>
                                );
                            }}
                        />
                    ) : (
                        <p className="ui-note nitro-chooser__empty">{LocalizeText('generic.no_results_found')}</p>
                    )}
                </div>
                {pickallFurni && (
                    <button type="button" className="ui-pill ui-pill--accent ui-pill--wide" disabled={!checkedIds.length} onClick={onClickPickAll}>
                        {LocalizeText('widget.chooser.btn.pickall')}
                    </button>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
