import { DeletePetMessageComposer, IRoomSession, RoomPreviewer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaCube, FaTrashAlt } from 'react-icons/fa';
import { attemptPetPlacement, IPetItem, LocalizeText, PREVIEW_FLOOR_ANCHOR, SendMessageComposer, UnseenItemCategory } from '../../../../api';
import { LayoutRoomPreviewerView } from '../../../../common';
import { useInventoryPets, useInventoryUnseenTracker, useNotification } from '../../../../hooks';
import { InfiniteGrid, NitroButton } from '../../../../layout';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryPetItemView } from './InventoryPetItemView';

export const InventoryPetView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
}> = (props) => {
    const { roomSession = null, roomPreviewer = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const { petItems = null, selectedPet = null, activate = null, deactivate = null } = useInventoryPets();
    const { isUnseen = null, removeUnseen = null } = useInventoryUnseenTracker();
    const { showConfirm = null } = useNotification();

    const attemptDeletePet = () => {
        if (!selectedPet?.petData) return;

        showConfirm(
            LocalizeText('inventory.delete.confirm_delete.info', ['furniname', 'amount'], [selectedPet.petData.name, '1']),
            () => SendMessageComposer(new DeletePetMessageComposer(selectedPet.petData.id)),
            null,
            null,
            null,
            LocalizeText('inventory.delete.confirm_delete.title')
        );
    };

    useEffect(() => {
        if (!selectedPet || !roomPreviewer) return;

        const petData = selectedPet.petData;

        roomPreviewer.reset(false);
        roomPreviewer.previewAnchor = PREVIEW_FLOOR_ANCHOR;
        roomPreviewer.centerPreviewObject = false;
        // A pet and a bot are full-height figures: they read at room scale, and the
        // furniture tab leaves this previewer at 2x.
        roomPreviewer.previewCanvasScale = 1;
        roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);
        roomPreviewer.addPetIntoRoom(petData.figureString);
    }, [roomPreviewer, selectedPet]);

    useEffect(() => {
        if (!selectedPet || !isUnseen(UnseenItemCategory.PET, selectedPet.petData.id)) return;

        removeUnseen(UnseenItemCategory.PET, selectedPet.petData.id);
    }, [selectedPet, isUnseen, removeUnseen]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);

        return () => setIsVisible(false);
    }, []);

    if (!petItems || !petItems.length)
        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.pets.desc')} title={LocalizeText('inventory.empty.pets.title')} />;

    return (
        <div className="nitro-inventory-stage grid h-full grid-cols-12 gap-2">
            <div className="nitro-inventory-grid-pane flex flex-col col-span-6 gap-1 overflow-hidden">
                <InfiniteGrid<IPetItem>
                    columnCount={4}
                    columnGap={12}
                    estimateSize={112}
                    rowGap={12}
                    itemRender={(item) => <InventoryPetItemView petItem={item} />}
                    items={petItems}
                />
            </div>
            <div className="nitro-inventory-preview-pane flex flex-col col-span-6">
                <div className="nitro-inventory-preview-stage relative flex flex-col">
                    <LayoutRoomPreviewerView height={220} roomPreviewer={roomPreviewer} />
                    {selectedPet && (
                        <NitroButton className="nitro-inventory-preview-delete bg-danger! hover:bg-danger/80! absolute bottom-2 inset-e-2 p-1" onClick={attemptDeletePet}>
                            <FaTrashAlt className="fa-icon" />
                        </NitroButton>
                    )}
                </div>
                {selectedPet && selectedPet.petData && (
                    <div className="flex flex-col justify-between gap-2 grow">
                        <span className="text-sm truncate grow">{selectedPet.petData.name}</span>
                        {!!roomSession && (
                            <NitroButton className="nitro-inventory-btn-place" onClick={(event) => attemptPetPlacement(selectedPet)}>
                                <FaCube className="nitro-inventory-btn-place-icon" />
                                {LocalizeText('inventory.furni.placetoroom')}
                            </NitroButton>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
