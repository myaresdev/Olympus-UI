import { InfiniteGrid } from '@layout/InfiniteGrid';
import { GetSessionDataManager, IRoomSession, RoomPreviewer, Vector3d } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaCube, FaPowerOff, FaSyncAlt, FaTrashAlt } from 'react-icons/fa';
import { attemptItemPlacement, collectOfferCandidates, DispatchUiEvent, FurniCategory, getGroupItemKey, GroupItem, LocalizeText, PREVIEW_FLOOR_ANCHOR, PREVIEW_WALL_ANCHOR, UnseenItemCategory } from '../../../../api';
import { LayoutLimitedEditionCompactPlateView, LayoutRarityLevelView, LayoutRoomPreviewerView } from '../../../../common';
import { CatalogPostMarketplaceOfferEvent } from '../../../../events';
import { useInventoryFurni, useInventoryUnseenTracker } from '../../../../hooks';
import { NitroButton } from '../../../../layout';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryFurnitureDeletePanel } from './InventoryFurnitureDeletePanel';
import { InventoryFurnitureItemView } from './InventoryFurnitureItemView';

const GRID_COLUMNS = 4;

const attemptPlaceMarketplaceOffer = (groupItem: GroupItem) => {
    const item = groupItem.getLastItem();

    if (!item) return false;

    if (!item.sellable) return false;

    const candidates = collectOfferCandidates(item, groupItem.items);

    DispatchUiEvent(new CatalogPostMarketplaceOfferEvent(item, candidates));
};

export const InventoryFurnitureView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
    filteredGroupItems: GroupItem[];
}> = (props) => {
    const { roomSession = null, roomPreviewer = null, filteredGroupItems = [] } = props;
    const [isVisible, setIsVisible] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const { groupItems = [], selectedItem = null, setSelectedItem = null, activate = null, deactivate = null } = useInventoryFurni();
    const { resetItems = null } = useInventoryUnseenTracker();

    useEffect(() => {
        if (!selectedItem || !roomPreviewer) return;

        const furnitureItem = selectedItem.getLastItem();

        if (!furnitureItem) return;

        roomPreviewer.reset(false);

        const isRoomDecoration =
            furnitureItem.category === FurniCategory.WALL_PAPER ||
            furnitureItem.category === FurniCategory.FLOOR ||
            furnitureItem.category === FurniCategory.LANDSCAPE;

        let floorType = '111';
        let wallType = '217';
        let landscapeType = '1.1';

        if (isRoomDecoration) {
            floorType = furnitureItem.category === FurniCategory.FLOOR ? selectedItem.stuffData.getLegacyString() : floorType;
            wallType = furnitureItem.category === FurniCategory.WALL_PAPER ? selectedItem.stuffData.getLegacyString() : wallType;
            landscapeType = furnitureItem.category === FurniCategory.LANDSCAPE ? selectedItem.stuffData.getLegacyString() : landscapeType;

            roomPreviewer.previewAnchor = null;
            roomPreviewer.centerPreviewObject = false;
            roomPreviewer.previewCanvasScale = 1;
            roomPreviewer.updateRoomWallsAndFloorVisibility(true, true);
            roomPreviewer.updateObjectRoom(floorType, wallType, landscapeType);

            if (furnitureItem.category === FurniCategory.LANDSCAPE) {
                const data = GetSessionDataManager().getWallItemDataByName('window_double_default');

                if (data) roomPreviewer.addWallItemIntoRoom(data.id, new Vector3d(90, 0, 0), data.customParams);
            }

            return;
        }

        // Drawn over the stage picture, as in the catalog: no walls, no floor. The anchor
        // only stands in for the first frame; the item is then centred in the stage,
        // since at 2x it is the item that is looked at, not the tile it stands on.
        roomPreviewer.previewAnchor = selectedItem.isWallItem ? PREVIEW_WALL_ANCHOR : PREVIEW_FLOOR_ANCHOR;
        roomPreviewer.centerPreviewObject = true;
        // This stage is 392 wide against the catalog's 576, so at room scale the item sat
        // small in a lot of room. The engine scales the room only, leaving the stage
        // picture at its own resolution.
        roomPreviewer.previewCanvasScale = 2;
        roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);

        if (selectedItem.isWallItem) {
            roomPreviewer.addWallItemIntoRoom(selectedItem.type, new Vector3d(90), furnitureItem.stuffData.getLegacyString());
        } else {
            roomPreviewer.addFurnitureIntoRoom(selectedItem.type, new Vector3d(90), selectedItem.stuffData, furnitureItem.extra.toString());
        }
    }, [roomPreviewer, selectedItem]);

    useEffect(() => {
        setIsDeleting(false);
    }, [selectedItem]);

    useEffect(() => {
        if (!selectedItem || !selectedItem.hasUnseenItems) return;

        resetItems(
            UnseenItemCategory.FURNI,
            selectedItem.items.map((item) => item.id)
        );

        selectedItem.hasUnseenItems = false;
    }, [selectedItem, resetItems]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);

        return () => setIsVisible(false);
    }, []);

    if (!groupItems || !groupItems.length)
        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.desc')} title={LocalizeText('inventory.empty.title')} />;

    return (
        <div className="nitro-inventory-stage grid h-full grid-cols-12 gap-2">
            <div className="nitro-inventory-grid-pane flex flex-col col-span-6 gap-1 overflow-hidden">
                <InfiniteGrid<GroupItem>
                    columnCount={GRID_COLUMNS}
                    columnGap={12}
                    estimateSize={112}
                    itemKey={(item) => getGroupItemKey(item)}
                    rowGap={12}
                    itemRender={(item) => <InventoryFurnitureItemView groupItem={item} isActive={item === selectedItem} onSelect={setSelectedItem} />}
                    items={filteredGroupItems}
                />
            </div>
            <div className="nitro-inventory-preview-pane flex flex-col col-span-6">
                <div className="nitro-inventory-preview-stage relative flex flex-col">
                    <LayoutRoomPreviewerView height={220} roomPreviewer={roomPreviewer} />
                    {selectedItem && (
                        <>
                            <button
                                className="nitro-inventory-preview-btn nitro-inventory-preview-rotate"
                                onClick={() => roomPreviewer?.changeRoomObjectDirection()}
                            >
                                <FaSyncAlt /> Rotate
                            </button>
                            <button
                                className="nitro-inventory-preview-btn nitro-inventory-preview-state"
                                onClick={() => roomPreviewer?.changeRoomObjectState()}
                            >
                                <FaPowerOff /> Toggle State
                            </button>
                        </>
                    )}
                    {selectedItem && !isDeleting && (
                        <NitroButton className="nitro-inventory-preview-delete bg-danger! hover:bg-danger/80! absolute bottom-2 inset-e-2 p-1" onClick={() => setIsDeleting(true)}>
                            <FaTrashAlt className="fa-icon" />
                        </NitroButton>
                    )}
                    {selectedItem && selectedItem.stuffData.isUnique && (
                        <LayoutLimitedEditionCompactPlateView
                            className="top-2 inset-e-2"
                            position="absolute"
                            uniqueNumber={selectedItem.stuffData.uniqueNumber}
                            uniqueSeries={selectedItem.stuffData.uniqueSeries}
                        />
                    )}
                    {selectedItem && selectedItem.stuffData.rarityLevel > -1 && (
                        <LayoutRarityLevelView className="top-2 inset-e-2" level={selectedItem.stuffData.rarityLevel} position="absolute" />
                    )}
                </div>
                {selectedItem && isDeleting && (
                    <div className="nitro-inventory-preview-copy flex flex-col justify-between gap-2 grow">
                        <InventoryFurnitureDeletePanel groupItem={selectedItem} onDone={() => setIsDeleting(false)} />
                    </div>
                )}
                {selectedItem && !isDeleting && (
                    <div className="nitro-inventory-preview-copy flex flex-col justify-between gap-2 grow">
                        <span className="nitro-inventory-item-name text-sm truncate grow">{selectedItem.name}</span>
                        {selectedItem.description && <span className="text-xs truncate">{selectedItem.description}</span>}
                        <div className="flex flex-col gap-1">
                            {!!roomSession && (
                                <NitroButton className="nitro-inventory-btn-place" onClick={(event) => attemptItemPlacement(selectedItem)}>
                                    <FaCube className="nitro-inventory-btn-place-icon" />
                                    {LocalizeText('inventory.furni.placetoroom')}
                                </NitroButton>
                            )}
                            {selectedItem.isSellable && (
                                <NitroButton className="nitro-inventory-btn-sell" onClick={(event) => attemptPlaceMarketplaceOffer(selectedItem)}>
                                    {LocalizeText('inventory.marketplace.sell')}
                                </NitroButton>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
