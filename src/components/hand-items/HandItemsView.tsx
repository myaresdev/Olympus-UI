import {
    AddLinkEventTracker,
    GetLocalizationManager,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomObjectVariable,
    RoomUnitDropHandItemComposer,
    RoomUnitHandItemEvent
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { GetOwnRoomObject, GetRoomSession, localizeWithFallback, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../../hooks';
import { AvatarPickerItem, AvatarPickerWindow, fillPlaceholders, handItemsFromTextKeys } from '../avatar-picker';

const HAND_ITEM_COMMAND = ':handitem';

const readOwnHandItem = (): number => GetOwnRoomObject()?.model?.getValue<number>(RoomObjectVariable.FIGURE_CARRY_OBJECT) || 0;

/**
 * Picking something up for one's own hand has no packet of its own in Arcturus:
 * the stock `:handitem N` command is the channel, so taking an item is sent as
 * chat. Putting it down is a regular packet.
 */
export const HandItemsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [selectedId, setSelectedId] = useState<number>(0);
    const [currentId, setCurrentId] = useState<number>(0);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'hand-items/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        const current = readOwnHandItem();

        setCurrentId(current);
        setSelectedId((prev) => prev || current);
    }, [isVisible]);

    useMessageEvent<RoomUnitHandItemEvent>(RoomUnitHandItemEvent, (event) => {
        const parser = event.getParser();

        if (parser.unitId !== GetRoomSession()?.ownRoomIndex) return;

        setCurrentId(parser.handId);
    });

    const items = useMemo<AvatarPickerItem[]>(() => {
        if (!isVisible) return [];

        const texts = GetLocalizationManager();

        return handItemsFromTextKeys(texts.getKeysWithPrefix('handitem'), (key) => texts.getValue(key, false));
    }, [isVisible]);

    const takeSelected = useCallback(() => {
        if (!selectedId) return;

        GetRoomSession()?.sendChatMessage(`${HAND_ITEM_COMMAND} ${selectedId}`, 0, '');
        setIsVisible(false);
    }, [selectedId]);

    const dropCurrent = useCallback(() => {
        SendMessageComposer(new RoomUnitDropHandItemComposer());
        setSelectedId(0);
        setIsVisible(false);
    }, []);

    const onClose = useCallback(() => setIsVisible(false), []);

    if (!isVisible) return null;

    return (
        <AvatarPickerWindow
            className="hand-items-window"
            uniqueKey="hand-items"
            title={localizeWithFallback('hand.items.title', 'Handitem')}
            items={items}
            selectedId={selectedId}
            onSelect={setSelectedId}
            activeId={currentId}
            countLabel={(shown, total) =>
                fillPlaceholders(
                    shown === total
                        ? localizeWithFallback('hand.items.count', '%count% oggetti')
                        : localizeWithFallback('hand.items.count.filtered', '%shown% di %total%'),
                    { count: total, shown, total }
                )
            }
            activeBadge={localizeWithFallback('hand.items.badge.active', 'in mano')}
            previewHandItem={selectedId}
            primary={{ label: localizeWithFallback('hand.items.take', 'Prendi'), disabled: !selectedId, onClick: takeSelected }}
            secondary={{ label: localizeWithFallback('hand.items.drop', 'Lascia'), disabled: !currentId, onClick: dropCurrent }}
            onClose={onClose}
        />
    );
};
