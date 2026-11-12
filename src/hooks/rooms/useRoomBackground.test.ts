import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const handlers = new Map<unknown, (event: unknown) => void>();

vi.mock('../events', () => {
    const capture = (key: unknown, handler: (event: unknown) => void) => {
        handlers.set(key, handler);
    };

    return { useMessageEvent: capture, useNitroEvent: capture, useUiEvent: capture };
});

import { NitroSprite, RoomEngineEvent, RoomObjectHSLColorEnabledEvent, RoomSurfaceStyleEvent } from '@olympus/renderer';
import { RoomWidgetUpdateBackgroundColorPreviewEvent, RoomWidgetUpdateRoomBackgroundPreviewEvent } from '../../api';
import { useRoomBackground } from './useRoomBackground';

const ROOM = 57;
const SKY = 0x87ceeb;
// The renderer mock's ColorConverter hands the packed HSL straight back.
const TONER = { hue: 0x10, saturation: 0x20, lightness: 0x30 };
const TONER_COLOR = 0x102030;

const fire = (key: unknown, event: unknown = {}) => act(() => handlers.get(key)!(event));
const roomStyle = (backgroundColor: number) => fire(RoomSurfaceStyleEvent, { getParser: () => ({ style: { floorAlpha: 100, floorTint: -1, wallAlpha: 100, wallTint: -1, backgroundColor } }) });
const toner = (enable: boolean, roomId = ROOM) => fire(RoomObjectHSLColorEnabledEvent.ROOM_BACKGROUND_COLOR, { roomId, enable, ...TONER });
const mount = (sprite: { tint: number } | null) => renderHook(({ background }) => useRoomBackground(background as unknown as NitroSprite), { initialProps: { background: sprite } });

describe('useRoomBackground', () => {
    beforeEach(() => handlers.clear());

    it('paints the colour saved with the room and falls back to black on -1', () => {
        const sprite = { tint: 0xffffff };
        mount(sprite);
        expect(sprite.tint).toBe(0);
        roomStyle(SKY);
        expect(sprite.tint).toBe(SKY);
        roomStyle(-1);
        expect(sprite.tint).toBe(0);
    });

    it('keeps a colour that arrives before the sprite exists', () => {
        const { rerender } = mount(null);
        roomStyle(SKY);
        const sprite = { tint: 0 };
        rerender({ background: sprite });
        expect(sprite.tint).toBe(SKY);
    });

    it('lets a switched-on toner paint over the room colour and gives it back when the toner goes off', () => {
        const sprite = { tint: 0 };
        mount(sprite);
        roomStyle(SKY);
        toner(true);
        expect(sprite.tint).toBe(TONER_COLOR);
        roomStyle(0x445566);
        expect(sprite.tint).toBe(TONER_COLOR);
        toner(false);
        expect(sprite.tint).toBe(0x445566);
    });

    it('treats an all-zero toner as black, not as "no toner"', () => {
        const sprite = { tint: 0 };
        mount(sprite);
        roomStyle(SKY);
        fire(RoomObjectHSLColorEnabledEvent.ROOM_BACKGROUND_COLOR, { roomId: ROOM, enable: true, hue: 0, saturation: 0, lightness: 0 });
        expect(sprite.tint).toBe(0);
    });

    it('shows the editor preview over the saved colour, black included, until the editor closes', () => {
        const sprite = { tint: 0 };
        mount(sprite);
        roomStyle(SKY);
        fire(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, new RoomWidgetUpdateRoomBackgroundPreviewEvent(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, 0xff8800));
        expect(sprite.tint).toBe(0xff8800);
        fire(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, new RoomWidgetUpdateRoomBackgroundPreviewEvent(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW, -1));
        expect(sprite.tint).toBe(0);
        fire(RoomWidgetUpdateRoomBackgroundPreviewEvent.CLEAR_PREVIEW);
        expect(sprite.tint).toBe(SKY);
    });

    it('returns from the toner widget preview to the room colour when no toner is on', () => {
        const sprite = { tint: 0 };
        mount(sprite);
        roomStyle(SKY);
        fire(RoomWidgetUpdateBackgroundColorPreviewEvent.PREVIEW, new RoomWidgetUpdateBackgroundColorPreviewEvent(RoomWidgetUpdateBackgroundColorPreviewEvent.PREVIEW, TONER.hue, TONER.saturation, TONER.lightness));
        expect(sprite.tint).toBe(TONER_COLOR);
        fire(RoomWidgetUpdateBackgroundColorPreviewEvent.CLEAR_PREVIEW);
        expect(sprite.tint).toBe(SKY);
    });

    it('forgets everything when the room is left, and ignores previewer rooms', () => {
        const sprite = { tint: 0 };
        mount(sprite);
        roomStyle(SKY);
        toner(true, 0x7fff0001);
        expect(sprite.tint).toBe(SKY);
        toner(true);
        fire(RoomEngineEvent.DISPOSED, { roomId: 0x7fff0001 });
        expect(sprite.tint).toBe(TONER_COLOR);
        fire(RoomEngineEvent.DISPOSED, { roomId: ROOM });
        expect(sprite.tint).toBe(0);
    });
});
