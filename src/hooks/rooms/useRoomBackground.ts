import { ColorConverter, NitroSprite, RoomEngineEvent, RoomId, RoomObjectHSLColorEnabledEvent, RoomSurfaceStyleEvent } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import { RoomWidgetUpdateBackgroundColorPreviewEvent, RoomWidgetUpdateRoomBackgroundPreviewEvent } from '../../api';
import { useMessageEvent, useNitroEvent, useUiEvent } from '../events';

const STOCK_BACKGROUND = -1;

// The toner speaks HSL, and all zero is how it says black.
const tonerColor = (hue: number, saturation: number, lightness: number): number =>
    !hue && !saturation && !lightness ? 0 : ColorConverter.hslToRGB(((hue & 0xff) << 16) + ((saturation & 0xff) << 8) + (lightness & 0xff));

/**
 * Paints the sprite behind the room. The room's own colour (the tail of 4835, or
 * the one the floorplan editor is previewing) is the base; a background toner that
 * is switched on, or being tried from its widget, paints over it.
 */
export const useRoomBackground = (roomBackground: NitroSprite): void => {
    const [roomColor, setRoomColor] = useState(STOCK_BACKGROUND);
    const [preview, setPreview] = useState<number>(null);
    const [toner, setToner] = useState<number>(null);
    const [tonerPreview, setTonerPreview] = useState<number>(null);

    useMessageEvent<RoomSurfaceStyleEvent>(RoomSurfaceStyleEvent, (event) => setRoomColor(event.getParser().style.backgroundColor));

    useNitroEvent<RoomObjectHSLColorEnabledEvent>(RoomObjectHSLColorEnabledEvent.ROOM_BACKGROUND_COLOR, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        setToner(event.enable ? tonerColor(event.hue, event.saturation, event.lightness) : null);
    });

    // 4835 arrives before the engine reports the room as initialized: the room left is
    // the moment to forget it.
    useNitroEvent<RoomEngineEvent>(RoomEngineEvent.DISPOSED, (event) => {
        if (RoomId.isRoomPreviewerId(event.roomId)) return;

        setRoomColor(STOCK_BACKGROUND);
        setPreview(null);
        setToner(null);
        setTonerPreview(null);
    });

    useUiEvent<RoomWidgetUpdateRoomBackgroundPreviewEvent>(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, (event) => setPreview(event.color));

    useUiEvent<RoomWidgetUpdateRoomBackgroundPreviewEvent>(RoomWidgetUpdateRoomBackgroundPreviewEvent.CLEAR_PREVIEW, () => setPreview(null));

    useUiEvent<RoomWidgetUpdateBackgroundColorPreviewEvent>(RoomWidgetUpdateBackgroundColorPreviewEvent.PREVIEW, (event) =>
        setTonerPreview(tonerColor(event.hue, event.saturation, event.lightness))
    );

    useUiEvent<RoomWidgetUpdateBackgroundColorPreviewEvent>(RoomWidgetUpdateBackgroundColorPreviewEvent.CLEAR_PREVIEW, () => setTonerPreview(null));

    useEffect(() => {
        if (!roomBackground) return;

        const color = tonerPreview ?? toner ?? preview ?? roomColor;

        roomBackground.tint = color > 0 ? color & 0xffffff : 0;
    }, [roomBackground, roomColor, preview, toner, tonerPreview]);
};
