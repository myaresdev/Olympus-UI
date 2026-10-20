import { FC } from 'react';
import { FaChevronDown, FaSearch } from 'react-icons/fa';
import { FURNI_MAIN_FILTER, FURNI_TYPE_ANY, FURNI_TYPE_OPTIONS, FurniMainFilter, furniMainFilterKey, furniTypeFilterKey, LocalizeText } from '../../../api';
import { NitroInput } from '../../../layout';

export const BADGE_MAIN_ALL = 'all';
export const BADGE_MAIN_NORMAL = 'normal_badges';
export const BADGE_MAIN_ACHIEVEMENTS = 'achievements';
const BADGE_MAIN_OPTIONS = [BADGE_MAIN_ALL, BADGE_MAIN_NORMAL, BADGE_MAIN_ACHIEVEMENTS];

const TAB_BADGES = 'inventory.badges';
const TAB_FURNITURE = 'inventory.furni';

interface InventoryCategoryFilterViewProps {
    currentTab: string;
    searchValue: string;
    mainFilter: string;
    typeFilter: string;
    onSearchChange: (value: string) => void;
    onMainFilterChange: (value: string) => void;
    onTypeFilterChange: (value: string) => void;
}

const FilterSelect: FC<{ value: string; ariaLabel: string; options: { value: string; label: string }[]; onChange: (value: string) => void }> = ({
    value,
    ariaLabel,
    options,
    onChange
}) => (
    <div className="nitro-inventory-filter-select">
        <select
            className="form-select text-xs rounded px-1 py-0 border border-gray-400 bg-white cursor-pointer"
            aria-label={ariaLabel}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        >
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
        <FaChevronDown className="nitro-inventory-filter-select-icon" />
    </div>
);

export const InventoryCategoryFilterView: FC<InventoryCategoryFilterViewProps> = (props) => {
    const {
        currentTab = null,
        searchValue = '',
        mainFilter = FURNI_MAIN_FILTER.ALL,
        typeFilter = FURNI_TYPE_ANY,
        onSearchChange = null,
        onMainFilterChange = null,
        onTypeFilterChange = null
    } = props;

    const isBadges = currentTab === TAB_BADGES;
    const isFurniture = currentTab === TAB_FURNITURE;
    const typeOptions = FURNI_TYPE_OPTIONS[mainFilter as FurniMainFilter] ?? FURNI_TYPE_OPTIONS.all;

    return (
        <div className={`nitro-inventory-filter-bar flex gap-1 rounded p-1 shrink-0 ${isBadges ? 'is-badges' : ''}`}>
            <div className="nitro-inventory-search relative flex flex-1 items-center">
                <FaSearch className="nitro-inventory-search-icon" />
                <NitroInput
                    className="w-full"
                    placeholder={LocalizeText('catalog.search')}
                    value={searchValue}
                    onChange={(event) => onSearchChange?.(event.target.value)}
                />
                {searchValue && searchValue.length > 0 && (
                    <i className="icon icon-clear absolute cursor-pointer right-1 top-1" onClick={() => onSearchChange?.('')} />
                )}
            </div>
            {isFurniture && (
                <>
                    <FilterSelect
                        value={mainFilter}
                        ariaLabel={LocalizeText('inventory.filter.placement')}
                        options={Object.values(FURNI_MAIN_FILTER).map((id) => ({ value: id, label: LocalizeText(furniMainFilterKey(id)) }))}
                        onChange={(value) => onMainFilterChange?.(value)}
                    />
                    <FilterSelect
                        value={typeFilter}
                        ariaLabel={LocalizeText('inventory.filter.furnitype')}
                        options={typeOptions.map((id) => ({ value: id, label: LocalizeText(furniTypeFilterKey(id)) }))}
                        onChange={(value) => onTypeFilterChange?.(value)}
                    />
                </>
            )}
            {isBadges && (
                <FilterSelect
                    value={mainFilter}
                    ariaLabel={LocalizeText('inventory.badges.filter.all')}
                    options={BADGE_MAIN_OPTIONS.map((id) => ({ value: id, label: LocalizeText(`inventory.badges.filter.${id}`) }))}
                    onChange={(value) => onMainFilterChange?.(value)}
                />
            )}
        </div>
    );
};
