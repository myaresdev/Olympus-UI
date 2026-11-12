import { ColorConverter, IRoomAmbient, NitroAdjustmentFilter, RoomAmbientEvent, RoomBackgroundColorEvent, RoomEngineDimmerStateEvent, RoomEngineEvent, RoomId } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import {
    applyRoomGrade,
    moodlightTint,
    normalizeRoomAmbient,
    resolveRoomGrade,
    ROOM_AMBIENT_NEUTRAL_COLOR,
    ROOM_AMBIENT_SCHEDULE,
    RoomWidgetUpdateAmbientPreviewEvent
} from '../../api';
import { useMessageEvent, useNitroEvent, useUiEvent } from '../events';
import { syncHotelClock, useHotelMinuteOfDay } from './useHotelMinuteOfDay';

/**
 * Colours the whole room through its adjustment filter. The room ambient (4837,
 * or the one the floorplan editor is previewing) is the base; a moodlight that is
 * switched on replaces it for as long as it stays on.
 */
export const useRoomAmbient = (roomFilter: NitroAdjustmentFilter): void => {
    const [moodlightColor, setMoodlightColor] = useState(ROOM_AMBIENT_NEUTRAL_COLOR);
    const [dimmerOn, setDimmerOn] = useState(false);
    const [roomAmbient, setRoomAmbient] = useState<IRoomAmbient>(null);
    const [preview, setPreview] = useState<{ ambient: IRoomAmbient; minute: number }>(null);

    const ambient = preview?.ambient ?? roomAmbient;
    const pinnedMinute = preview?.minute ?? null;
    const moodlight = moodlightTint(dimmerOn, moodlightColor);
    const hotelMinute = useHotelMinuteOfDay(!!roomFilter && moodlight === null && pinnedMinute === null && !!ambient?.enabled && ambient.mode === ROOM_AMBIENT_SCHEDULE);

    useNitroEvent<RoomBackgroundColorEvent>(RoomBackgroundColorEvent.ROOM_COLOR, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        let color = 0x000000;
        let brightness = 0xff;

        if (!event.bgOnly) {
            color = event.color;
            brightness = event.brightness;
        }

        setMoodlightColor(ColorConverter.hslToRGB((ColorConverter.rgbToHSL(color) & 0xffff00) + brightness));
    });

    useNitroEvent<RoomEngineDimmerStateEvent>(RoomEngineDimmerStateEvent.ROOM_COLOR, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        setDimmerOn(event.state > 0);
    });

    useMessageEvent<RoomAmbientEvent>(RoomAmbientEvent, (event) => {
        const parser = event.getParser();

        syncHotelClock(parser.clock.seconds, parser.clock.timeZone);
        setRoomAmbient(normalizeRoomAmbient(parser.ambient));
    });

    // 4837 arrives before the engine reports the room as initialized: the room left is
    // the moment to forget it.
    useNitroEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        setRoomAmbient(null);
        setPreview(null);
        setMoodlightColor(ROOM_AMBIENT_NEUTRAL_COLOR);
        setDimmerOn(false);
    });

    useUiEvent<RoomWidgetUpdateAmbientPreviewEvent>(RoomWidgetUpdateAmbientPreviewEvent.PREVIEW, (event) => setPreview({ ambient: event.ambient, minute: event.minute }));

    useUiEvent<RoomWidgetUpdateAmbientPreviewEvent>(RoomWidgetUpdateAmbientPreviewEvent.CLEAR_PREVIEW, () => setPreview(null));

    useEffect(() => {
        if (!roomFilter) return;

        applyRoomGrade(roomFilter, resolveRoomGrade(moodlight, ambient, pinnedMinute ?? hotelMinute));
    }, [roomFilter, moodlight, ambient, pinnedMinute, hotelMinute]);
};
