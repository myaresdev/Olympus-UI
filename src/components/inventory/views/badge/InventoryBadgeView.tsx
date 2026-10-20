import { CreateLinkEvent, DeleteBadgeMessageComposer } from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { FaPaintBrush, FaPencilAlt, FaTrashAlt } from 'react-icons/fa';
import {
    deleteCustomBadge,
    ensureCustomBadgeTexts,
    fetchCustomBadges,
    GetConfigurationValue,
    isCustomBadgeCode,
    LocalizeBadgeName,
    LocalizeText,
    refreshCustomBadgeTexts,
    SendMessageComposer,
    UnseenItemCategory
} from '../../../../api';
import { LayoutBadgeImageView } from '../../../../common';
import { useInventoryBadges, useInventoryUnseenTracker, useNotification } from '../../../../hooks';
import { classNames, InfiniteGrid, NitroButton } from '../../../../layout';
import { InventoryBadgeItemView } from './InventoryBadgeItemView';

// The badge tab keys are not in every UITexts set; fall back to English.
const badgeText = (key: string, fallback: string) => {
    const text = LocalizeText(key);

    return text !== key ? text : fallback;
};

const ActiveBadgeSlot: FC<{
    slotIndex: number;
    badgeCode?: string;
    onDropBadge: (badgeCode: string, slotIndex: number, sourceSlot?: number) => void;
    onRemoveBadge: (badgeCode: string) => void;
    onDragStartFromSlot: (event: React.DragEvent, badgeCode: string, slotIndex: number) => void;
    onSelectBadge: (badgeCode: string) => void;
    isSelected: boolean;
}> = ({ slotIndex, badgeCode, onDropBadge, onRemoveBadge, onDragStartFromSlot, onSelectBadge, isSelected }) => {
    const [isDragOver, setIsDragOver] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [justDropped, setJustDropped] = useState(false);

    const onDragOver = useCallback((event: React.DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setIsDragOver(true);
    }, []);

    const onDragLeave = useCallback(() => setIsDragOver(false), []);

    const onDrop = useCallback(
        (event: React.DragEvent) => {
            event.preventDefault();
            setIsDragOver(false);

            const droppedBadgeCode = event.dataTransfer.getData('badgeCode');
            const sourceSlotStr = event.dataTransfer.getData('activeSlot');
            const sourceSlot = sourceSlotStr !== '' ? parseInt(sourceSlotStr) : undefined;

            if (droppedBadgeCode) {
                onDropBadge(droppedBadgeCode, slotIndex, sourceSlot);
                setJustDropped(true);
                setTimeout(() => setJustDropped(false), 300);
            }
        },
        [slotIndex, onDropBadge]
    );

    const onDragStart = useCallback(
        (event: React.DragEvent) => {
            if (!badgeCode) return;
            onDragStartFromSlot(event, badgeCode, slotIndex);
            setIsDragging(true);
        },
        [badgeCode, slotIndex, onDragStartFromSlot]
    );

    const onDragEnd = useCallback(() => setIsDragging(false), []);

    return (
        <div
            className={classNames(
                'nitro-inventory-badge-slot',
                badgeCode ? 'cursor-grab active:cursor-grabbing' : 'is-empty cursor-default',
                isDragging && 'is-dragging',
                isDragOver && 'is-drag-over animate-pulse-glow',
                justDropped && 'animate-drop-settle',
                isSelected && badgeCode && 'is-selected'
            )}
            draggable={!!badgeCode}
            onDragEnd={onDragEnd}
            onDragLeave={onDragLeave}
            onDragOver={onDragOver}
            onDragStart={onDragStart}
            onDrop={onDrop}
            onMouseDown={() => badgeCode && onSelectBadge(badgeCode)}
        >
            {badgeCode ? <LayoutBadgeImageView badgeCode={badgeCode} /> : <span className="nitro-inventory-badge-slot-index">{slotIndex + 1}</span>}
        </div>
    );
};

export const InventoryBadgeView: FC<{ filteredBadgeCodes?: string[] }> = (props) => {
    const { filteredBadgeCodes = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const {
        badgeCodes = [],
        activeBadgeCodes = [],
        selectedBadgeCode = null,
        isWearingBadge = null,
        canWearBadges = null,
        toggleBadge = null,
        getBadgeId = null,
        setBadgeAtSlot = null,
        removeBadge = null,
        reorderBadges = null,
        setSelectedBadgeCode = null,
        activate = null,
        deactivate = null
    } = useInventoryBadges();
    const { isUnseen = null, removeUnseen = null } = useInventoryUnseenTracker();
    const { showConfirm = null } = useNotification();
    const [isDragOverInventory, setIsDragOverInventory] = useState(false);
    const [isDraggingFromActive, setIsDraggingFromActive] = useState(false);

    const maxSlots = useMemo(() => GetConfigurationValue<number>('user.badges.max.slots', 5), []);

    const [ownCustomBadgeIds, setOwnCustomBadgeIds] = useState<Set<string>>(() => new Set());
    const [filter, setFilter] = useState<'all' | 'custom'>('all');

    const refreshOwnCustomBadges = useCallback(async () => {
        try {
            const data = await fetchCustomBadges();
            setOwnCustomBadgeIds(new Set((data.badges ?? []).map((b) => b.badgeId)));
        } catch {
            setOwnCustomBadgeIds(new Set());
        }
    }, []);

    useEffect(() => {
        refreshOwnCustomBadges();
    }, [refreshOwnCustomBadges]);
    useEffect(() => {
        ensureCustomBadgeTexts();
    }, []);

    const baseCodes = filteredBadgeCodes !== null ? filteredBadgeCodes : badgeCodes;
    const customCount = useMemo(() => baseCodes.filter((c) => isCustomBadgeCode(c)).length, [baseCodes]);
    const displayCodes = useMemo(() => (filter === 'custom' ? baseCodes.filter((c) => isCustomBadgeCode(c)) : baseCodes), [baseCodes, filter]);

    const isOwnCustomBadge = (code: string | null) => !!code && isCustomBadgeCode(code) && ownCustomBadgeIds.has(code);

    const handleEditCustom = useCallback(() => {
        if (!selectedBadgeCode) return;
        CreateLinkEvent(`badge-creator/edit/${selectedBadgeCode}`);
    }, [selectedBadgeCode]);

    const handleDeleteCustom = useCallback(() => {
        if (!selectedBadgeCode) return;
        const target = selectedBadgeCode;
        showConfirm(
            LocalizeText('inventory.delete.confirm_delete.info', ['furniname', 'amount'], [LocalizeBadgeName(target), '1']),
            async () => {
                try {
                    await deleteCustomBadge(target);
                    await refreshOwnCustomBadges();
                    refreshCustomBadgeTexts();
                } catch {
                    /* error already surfaced server-side */
                }
            },
            null,
            null,
            null,
            LocalizeText('inventory.delete.confirm_delete.title')
        );
    }, [selectedBadgeCode, showConfirm, refreshOwnCustomBadges]);

    const attemptDeleteBadge = () => {
        if (!selectedBadgeCode) return;

        showConfirm(
            LocalizeText('inventory.delete.confirm_delete.info', ['furniname', 'amount'], [LocalizeBadgeName(selectedBadgeCode), '1']),
            () => SendMessageComposer(new DeleteBadgeMessageComposer(selectedBadgeCode)),
            null,
            null,
            null,
            LocalizeText('inventory.delete.confirm_delete.title')
        );
    };

    const handleDropOnSlot = useCallback(
        (badgeCode: string, slotIndex: number, sourceSlot?: number) => {
            if (sourceSlot !== undefined) {
                reorderBadges(sourceSlot, slotIndex);
            } else {
                setBadgeAtSlot(badgeCode, slotIndex);
            }
        },
        [setBadgeAtSlot, reorderBadges]
    );

    const handleDragStartFromSlot = useCallback((event: React.DragEvent, badgeCode: string, slotIndex: number) => {
        event.dataTransfer.setData('badgeCode', badgeCode);
        event.dataTransfer.setData('activeSlot', slotIndex.toString());
        event.dataTransfer.setData('source', 'active');
        event.dataTransfer.effectAllowed = 'move';

        const badgeUrl = GetConfigurationValue<string>('badge.asset.url').replace('%badgename%', badgeCode);
        const img = new Image();
        img.src = badgeUrl;
        event.dataTransfer.setDragImage(img, 20, 20);
    }, []);

    const handleRemoveBadge = useCallback(
        (badgeCode: string) => {
            removeBadge(badgeCode);
        },
        [removeBadge]
    );

    // Handle drop on inventory area (remove from active)
    const onInventoryDragOver = useCallback((event: React.DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        const fromActive = event.dataTransfer.types.includes('activeslot');
        setIsDraggingFromActive(fromActive);
        setIsDragOverInventory(true);
    }, []);

    const onInventoryDragLeave = useCallback(() => {
        setIsDragOverInventory(false);
        setIsDraggingFromActive(false);
    }, []);

    const onInventoryDrop = useCallback(
        (event: React.DragEvent) => {
            event.preventDefault();
            setIsDragOverInventory(false);
            setIsDraggingFromActive(false);

            const badgeCode = event.dataTransfer.getData('badgeCode');
            const source = event.dataTransfer.getData('source');

            if (source === 'active' && badgeCode) {
                removeBadge(badgeCode);
            }
        },
        [removeBadge]
    );

    useEffect(() => {
        if (!selectedBadgeCode || !isUnseen(UnseenItemCategory.BADGE, getBadgeId(selectedBadgeCode))) return;

        removeUnseen(UnseenItemCategory.BADGE, getBadgeId(selectedBadgeCode));
    }, [selectedBadgeCode, isUnseen, removeUnseen, getBadgeId]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);

        return () => setIsVisible(false);
    }, []);

    return (
        <div className="nitro-inventory-stage grid h-full grid-cols-12 gap-2">
            <div
                className={classNames(
                    'nitro-inventory-grid-pane relative flex flex-col col-span-6 gap-1 overflow-hidden',
                    isDragOverInventory && isDraggingFromActive && 'is-drop-remove animate-pulse-glow-red',
                    isDragOverInventory && !isDraggingFromActive && 'is-drop-keep'
                )}
                onDragLeave={onInventoryDragLeave}
                onDragOver={onInventoryDragOver}
                onDrop={onInventoryDrop}
            >
                {isDragOverInventory && isDraggingFromActive && (
                    <div className="nitro-inventory-badge-drop-hint absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none">
                        <FaTrashAlt className="text-2xl mb-1" />
                        <span className="text-xs font-medium">{LocalizeText('inventory.badges.clearbadge')}</span>
                    </div>
                )}
                <div className="nitro-inventory-badge-filter">
                    <button type="button" className={classNames('nitro-inventory-chip', filter === 'all' && 'is-active')} onClick={() => setFilter('all')}>
                        {badgeText('inventory.badges.tab.all', 'All')} ({baseCodes.length})
                    </button>
                    <button type="button" className={classNames('nitro-inventory-chip', filter === 'custom' && 'is-active')} onClick={() => setFilter('custom')}>
                        {badgeText('inventory.badges.tab.custom', 'Custom')} ({customCount})
                    </button>
                    <button
                        type="button"
                        className="nitro-inventory-chip nitro-inventory-chip-create"
                        onClick={() => CreateLinkEvent('badge-creator/show')}
                        title={badgeText('inventory.badges.create', 'Open badge creator')}
                    >
                        <FaPaintBrush className="fa-icon text-[10px]" />
                        <span>{badgeText('inventory.badges.create', 'Create')}</span>
                    </button>
                </div>
                <InfiniteGrid<string>
                    columnCount={4}
                    columnGap={12}
                    estimateSize={112}
                    rowGap={12}
                    itemRender={(item) => <InventoryBadgeItemView badgeCode={item} />}
                    items={displayCodes.filter((code) => !isWearingBadge(code))}
                />
            </div>
            <div className="nitro-inventory-preview-pane flex flex-col justify-between col-span-6">
                <div className="flex flex-col gap-2 overflow-hidden">
                    <span className="nitro-inventory-badge-section-title truncate">{LocalizeText('inventory.badges.activebadges')}</span>
                    <div className="nitro-inventory-badge-slots">
                        {Array.from({ length: maxSlots }).map((_, index) => (
                            <ActiveBadgeSlot
                                key={index}
                                badgeCode={activeBadgeCodes[index]}
                                isSelected={selectedBadgeCode === activeBadgeCodes[index] && !!activeBadgeCodes[index]}
                                slotIndex={index}
                                onDropBadge={handleDropOnSlot}
                                onDragStartFromSlot={handleDragStartFromSlot}
                                onRemoveBadge={handleRemoveBadge}
                                onSelectBadge={setSelectedBadgeCode}
                            />
                        ))}
                    </div>
                </div>
                {!!selectedBadgeCode && (
                    <div className="nitro-inventory-preview-copy flex flex-col gap-2">
                        <div className="nitro-inventory-item-name nitro-inventory-badge-selected flex items-center gap-2">
                            <LayoutBadgeImageView shrink badgeCode={selectedBadgeCode} />
                            <span className="truncate grow">{LocalizeBadgeName(selectedBadgeCode)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <NitroButton
                                className={classNames('grow', isWearingBadge(selectedBadgeCode) ? 'nitro-inventory-btn-sell' : 'nitro-inventory-btn-place')}
                                disabled={!isWearingBadge(selectedBadgeCode) && !canWearBadges()}
                                onClick={(event) => toggleBadge(selectedBadgeCode)}
                            >
                                {LocalizeText(isWearingBadge(selectedBadgeCode) ? 'inventory.badges.clearbadge' : 'inventory.badges.wearbadge')}
                            </NitroButton>
                            {isOwnCustomBadge(selectedBadgeCode) && (
                                <NitroButton className="nitro-inventory-badge-action" title={badgeText('inventory.badges.edit', 'Edit')} onClick={handleEditCustom}>
                                    <FaPencilAlt className="fa-icon" />
                                </NitroButton>
                            )}
                            {!isWearingBadge(selectedBadgeCode) && (
                                <NitroButton
                                    className="nitro-inventory-badge-action is-danger bg-danger! hover:bg-danger/80!"
                                    onClick={isOwnCustomBadge(selectedBadgeCode) ? handleDeleteCustom : attemptDeleteBadge}
                                >
                                    <FaTrashAlt className="fa-icon" />
                                </NitroButton>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
