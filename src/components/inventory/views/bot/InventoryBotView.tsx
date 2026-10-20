import { IRoomSession, RoomPreviewer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaCube } from 'react-icons/fa';
import { attemptBotPlacement, IBotItem, LocalizeText, PREVIEW_FLOOR_ANCHOR, UnseenItemCategory } from '../../../../api';
import { LayoutRoomPreviewerView } from '../../../../common';
import { useInventoryBots, useInventoryUnseenTracker } from '../../../../hooks';
import { InfiniteGrid, NitroButton } from '../../../../layout';
import { InventoryCategoryEmptyView } from '../InventoryCategoryEmptyView';
import { InventoryBotItemView } from './InventoryBotItemView';

export const InventoryBotView: FC<{
    roomSession: IRoomSession;
    roomPreviewer: RoomPreviewer;
}> = (props) => {
    const { roomSession = null, roomPreviewer = null } = props;
    const [isVisible, setIsVisible] = useState(false);
    const { botItems = [], selectedBot = null, activate = null, deactivate = null } = useInventoryBots();
    const { isUnseen = null, removeUnseen = null } = useInventoryUnseenTracker();

    useEffect(() => {
        if (!selectedBot || !roomPreviewer) return;

        const botData = selectedBot.botData;
        roomPreviewer.reset(false);
        roomPreviewer.previewAnchor = PREVIEW_FLOOR_ANCHOR;
        roomPreviewer.centerPreviewObject = false;
        // A pet and a bot are full-height figures: they read at room scale, and the
        // furniture tab leaves this previewer at 2x.
        roomPreviewer.previewCanvasScale = 1;
        roomPreviewer.updateRoomWallsAndFloorVisibility(false, false);
        roomPreviewer.addAvatarIntoRoom(botData.figure, 0);
    }, [roomPreviewer, selectedBot]);

    useEffect(() => {
        if (!selectedBot || !isUnseen(UnseenItemCategory.BOT, selectedBot.botData.id)) return;

        removeUnseen(UnseenItemCategory.BOT, selectedBot.botData.id);
    }, [selectedBot, isUnseen, removeUnseen]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        setIsVisible(true);

        return () => setIsVisible(false);
    }, []);

    if (!botItems || !botItems.length)
        return <InventoryCategoryEmptyView desc={LocalizeText('inventory.empty.bots.desc')} title={LocalizeText('inventory.empty.bots.title')} />;

    return (
        <div className="nitro-inventory-stage grid h-full grid-cols-12 gap-2">
            <div className="nitro-inventory-grid-pane flex flex-col col-span-6 gap-1 overflow-hidden">
                <InfiniteGrid<IBotItem>
                    columnCount={4}
                    estimateSize={110}
                    itemRender={(item) => <InventoryBotItemView botItem={item} />}
                    items={botItems}
                    rowGap={4}
                />
            </div>
            <div className="nitro-inventory-preview-pane flex flex-col col-span-6">
                <div className="nitro-inventory-preview-stage relative flex flex-col">
                    <LayoutRoomPreviewerView height={220} roomPreviewer={roomPreviewer} />
                </div>
                {selectedBot && (
                    <div className="flex flex-col justify-between gap-2 grow">
                        <span className="truncate grow">{selectedBot.botData.name}</span>
                        {!!roomSession && (
                            <NitroButton className="nitro-inventory-btn-place" onClick={(event) => attemptBotPlacement(selectedBot)}>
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
