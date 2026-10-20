import {
    BadgeInfoEvent,
    GetBadgeInfoComposer,
    GetRoomEngine,
    GetSessionDataManager,
    RoomEngineTriggerWidgetEvent,
    RoomObjectVariable,
    StringDataType
} from '@olympus/renderer';
import { useState } from 'react';
import { LocalizeBadgeDescription, LocalizeBadgeName, LocalizeText, SendMessageComposer } from '../../../../api';
import { useMessageEvent, useNitroEvent } from '../../../events';
import { useNotification } from '../../../notification';
import { useFurniRemovedEvent } from '../../engine';

export const BADGE_RARITY_KEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'unique'] as const;

export const getBadgeRarityKey = (rarityId: number) => BADGE_RARITY_KEYS[Math.min(Math.max(rarityId, 0), BADGE_RARITY_KEYS.length - 1)];

const useFurnitureBadgeDisplayWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [color, setColor] = useState('1');
    const [badgeName, setBadgeName] = useState('');
    const [badgeDesc, setBadgeDesc] = useState('');
    const [date, setDate] = useState('');
    const [senderName, setSenderName] = useState('');
    const [badgeCode, setBadgeCode] = useState('');
    const [ownerCount, setOwnerCount] = useState(-1);
    const [rarityId, setRarityId] = useState(-1);
    const { simpleAlert = null } = useNotification();

    const onClose = () => {
        setObjectId(-1);
        setCategory(-1);
        setColor('1');
        setBadgeName('');
        setBadgeDesc('');
        setDate('');
        setSenderName('');
        setBadgeCode('');
        setOwnerCount(-1);
        setRarityId(-1);
    };

    useNitroEvent<RoomEngineTriggerWidgetEvent>(
        [RoomEngineTriggerWidgetEvent.REQUEST_BADGE_DISPLAY_ENGRAVING, RoomEngineTriggerWidgetEvent.REQUEST_ACHIEVEMENT_RESOLUTION_ENGRAVING],
        (event) => {
            const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

            if (!roomObject) return;

            const stringStuff = new StringDataType();

            stringStuff.initializeFromRoomObjectModel(roomObject.model);

            setObjectId(event.objectId);
            setCategory(event.category);
            setColor('1');
            setBadgeName(LocalizeBadgeName(stringStuff.getValue(1)));
            setBadgeDesc(LocalizeBadgeDescription(stringStuff.getValue(1)));
            setDate(stringStuff.getValue(2));
            setSenderName(stringStuff.getValue(3));
            setBadgeCode(stringStuff.getValue(1));
            setOwnerCount(-1);
            setRarityId(-1);

            if (stringStuff.getValue(1)) SendMessageComposer(new GetBadgeInfoComposer(stringStuff.getValue(1)));
        }
    );

    useMessageEvent<BadgeInfoEvent>(BadgeInfoEvent, (event) => {
        const parser = event.getParser();

        if (!badgeCode || parser.badgeCode !== badgeCode) return;

        setOwnerCount(parser.ownerCount);
        setRarityId(parser.badgeRarityId);
    });

    useNitroEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_ACHIEVEMENT_RESOLUTION_FAILED, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        const ownerId = roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID);

        if (ownerId !== GetSessionDataManager().userId) return;

        simpleAlert(
            `${LocalizeText('resolution.failed.subtitle')} ${LocalizeText('resolution.failed.text')}`,
            null,
            null,
            null,
            LocalizeText('resolution.failed.title')
        );
    });

    useFurniRemovedEvent(objectId !== -1 && category !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        onClose();
    });

    return { objectId, category, color, badgeName, badgeDesc, date, senderName, badgeCode, ownerCount, rarityId, onClose };
};

export const useFurnitureBadgeDisplayWidget = useFurnitureBadgeDisplayWidgetState;
