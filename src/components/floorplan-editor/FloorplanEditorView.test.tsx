import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture handlers registered by useMessageEvent / useNitroEvent so we can fire fake events.
const messageHandlers = new Map<unknown, (event: unknown) => void>();
const nitroHandlers = new Map<unknown, (event: unknown) => void>();

vi.mock('../../hooks', async () => {
    return {
        useMessageEvent: (eventClass: unknown, handler: (event: unknown) => void) => {
            messageHandlers.set(eventClass, handler);
        },
        useNitroEvent: (eventType: unknown, handler: (event: unknown) => void) => {
            nitroHandlers.set(eventType, handler);
        }
    };
});

// Spy SendMessageComposer — use importOriginal to keep all other api exports intact
// (DraggableWindow et al. rely on GetLocalStorage and others at mount time).
const sendMessageComposer = vi.fn();
const dispatchUiEvent = vi.fn();
vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();
    return {
        ...actual,
        SendMessageComposer: (...args: unknown[]) => sendMessageComposer(...args),
        DispatchUiEvent: (event: Parameters<typeof actual.DispatchUiEvent>[0]) => {
            dispatchUiEvent(event);
            return actual.DispatchUiEvent(event);
        },
        LocalizeText: (key: string) => key
    };
});

const avatarsHook = vi.fn((_options: { enabled: boolean }) => [] as Array<{ id: number; row: number; col: number }>);
vi.mock('../../hooks/rooms/widgets/useFloorplanAvatars', () => ({
    useFloorplanAvatars: (options: { enabled: boolean }) => avatarsHook(options)
}));

import {
    AddLinkEventTracker,
    FloorHeightMapEvent,
    GetOccupiedTilesMessageComposer,
    GetRoomEngine,
    GetRoomEntryTileMessageComposer,
    RemoveLinkEventTracker,
    RoomAmbientEvent,
    RoomEngineEvent,
    RoomEntryTileMessageEvent,
    RoomOccupiedTilesMessageEvent,
    RoomSurfaceStyleEvent,
    RoomVisualizationSettingsEvent,
    SetRoomAmbientComposer,
    SetRoomSurfaceStyleComposer,
    UpdateFloorPropertiesMessageComposer
} from '@olympus/renderer';
import { GetLocalStorage, RoomWidgetUpdateRoomBackgroundPreviewEvent, SetLocalStorage } from '../../api';
import { AVATARS_STORAGE_KEY, FloorplanEditorView } from './FloorplanEditorView';

// NitroCardView portals everything into #draggable-windows-container.
// Find a clickable element by its exact trimmed text content in the portal.
const findByExactText = (text: string): Element | undefined => {
    const container = document.getElementById('draggable-windows-container') ?? document.body;
    return Array.from(container.querySelectorAll('div, button')).find((el: Element) => el.textContent?.trim() === text);
};

describe('FloorplanEditorView container', () => {
    beforeEach(() => {
        messageHandlers.clear();
        nitroHandlers.clear();
        sendMessageComposer.mockClear();
        (AddLinkEventTracker as ReturnType<typeof vi.fn>).mockClear();
        (RemoveLinkEventTracker as ReturnType<typeof vi.fn>).mockClear();
    });

    afterEach(() => cleanup());

    const openEditor = () => {
        render(<FloorplanEditorView />);
        // Trigger link tracker: 'floor-editor/show' to make editor visible
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
    };

    it('registers a link tracker on mount with floor-editor/ prefix', () => {
        render(<FloorplanEditorView />);
        expect(AddLinkEventTracker).toHaveBeenCalledTimes(1);
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        expect(tracker.eventUrlPrefix).toBe('floor-editor/');
    });

    it('dispatches GetRoomEntryTileMessageComposer when editor becomes visible', () => {
        openEditor();
        const composers = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]);
        const entryComposer = composers.find((c: unknown) => c instanceof GetRoomEntryTileMessageComposer);
        expect(entryComposer).toBeTruthy();
    });

    it('dispatches GetOccupiedTilesMessageComposer when editor becomes visible', () => {
        openEditor();
        const composers = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]);
        const occupiedComposer = composers.find((c: unknown) => c instanceof GetOccupiedTilesMessageComposer);
        expect(occupiedComposer).toBeTruthy();
    });

    it('seeds door from RoomEntryTileMessageEvent', () => {
        openEditor();
        const handler = messageHandlers.get(RoomEntryTileMessageEvent);
        expect(handler).toBeTruthy();
        act(() => handler!({ getParser: () => ({ x: 3, y: 4, direction: 6 }) }));
        // Seed tilemap + thickness so Save is callable
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler!({ getParser: () => ({ model: '00\rxq', wallHeight: 5 }) }));
        const rvsHandler = messageHandlers.get(RoomVisualizationSettingsEvent);
        act(() => rvsHandler!({ getParser: () => ({ thicknessWall: 1, thicknessFloor: 1 }) }));
        // With LocalizeText mocked to identity, the button text is literally the i18n key.
        // Button renders as <div> (not <button>) — use findByExactText.
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn!);
        expect(sendMessageComposer).toHaveBeenCalledTimes(1);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.doorX).toBe(3);
        expect(composer.doorY).toBe(4);
        expect(composer.dir).toBe(6);
    });

    it('Save composer carries wallHeight - 1 from the reducer state', () => {
        openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        // parser.wallHeight = 4 → state.wallHeight = 4 + 1 = 5 → Save sends 5 - 1 = 4
        act(() => fhmHandler!({ getParser: () => ({ model: '0', wallHeight: 4 }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn!);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.wallHeight).toBe(4);
    });

    it('Save composer thickness goes through convertNumbersForSaving', () => {
        openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler!({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
        const rvsHandler = messageHandlers.get(RoomVisualizationSettingsEvent);
        // server sends 2 for both; convertSettingToNumber(2) = 3; reducer stores thickness=3
        // Save applies convertNumbersForSaving(3) = 1
        act(() => rvsHandler!({ getParser: () => ({ thicknessWall: 2, thicknessFloor: 2 }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn!);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.thicknessWall).toBe(1);
        expect(composer.thicknessFloor).toBe(1);
    });

    it('RoomOccupiedTilesMessageEvent marks tiles occupied without altering the saved tilemap', () => {
        openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        // 2x2 grid: '00\r00' → rows 0 and 1, each with 2 walkable tiles
        act(() => fhmHandler!({ getParser: () => ({ model: '00\r00', wallHeight: 0 }) }));
        const occHandler = messageHandlers.get(RoomOccupiedTilesMessageEvent);
        expect(occHandler).toBeTruthy();
        // Mark col 1 of row 0 as occupied; blockedTilesMap[row][col]
        const blockedTilesMap = [
            [false, true],
            [false, false]
        ];
        act(() => occHandler!({ getParser: () => ({ blockedTilesMap }) }));
        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        sendMessageComposer.mockClear();
        fireEvent.click(saveBtn!);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        // Occupied is purely informational: the tile stays walkable and the
        // saved tilemap is unchanged (row 0 stays '00', NOT voided to '0x').
        expect(composer.tilemap.split(/\r/)[0]).toBe('00');
    });

    it('Save leaves the furni of removed tiles in place unless the pick up pill is on', () => {
        openEditor();
        const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
        act(() => fhmHandler!({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
        const pill = document.querySelector('[data-testid="floorplan-pickup"]') as HTMLButtonElement;
        expect(pill.getAttribute('aria-pressed')).toBe('false');
        sendMessageComposer.mockClear();
        fireEvent.click(findByExactText('floor.plan.editor.save')!);
        expect(sendMessageComposer.mock.calls[0][0].autoPickup).toBe(false);

        fireEvent.click(pill);
        expect(pill.getAttribute('aria-pressed')).toBe('true');
        sendMessageComposer.mockClear();
        fireEvent.click(findByExactText('floor.plan.editor.save')!);
        expect(sendMessageComposer.mock.calls[0][0].autoPickup).toBe(true);
    });

    describe('avatars', () => {
        const avatarsPill = () => document.querySelector('[data-testid="floorplan-avatars"]') as HTMLButtonElement;
        const lastEnabled = () => avatarsHook.mock.calls[avatarsHook.mock.calls.length - 1][0].enabled;

        beforeEach(() => {
            SetLocalStorage(AVATARS_STORAGE_KEY, true);
            avatarsHook.mockClear();
            avatarsHook.mockReturnValue([]);
        });

        it('stands a figure where each user of the room is, on by default', () => {
            avatarsHook.mockReturnValue([{ id: 0, row: 1, col: 0 }]);
            openEditor();
            expect(avatarsPill().getAttribute('aria-pressed')).toBe('true');
            expect(lastEnabled()).toBe(true);
            const marker = document.querySelector('[data-testid="avatar-marker"]');
            expect(marker?.getAttribute('data-row')).toBe('1');
            expect(marker?.getAttribute('data-col')).toBe('0');
        });

        it('does not track the room while the editor is closed', () => {
            render(<FloorplanEditorView />);
            expect(lastEnabled()).toBe(false);
        });

        it('lets the user switch the figures off from the editor and remembers the choice', () => {
            openEditor();
            fireEvent.click(avatarsPill());
            expect(avatarsPill().getAttribute('aria-pressed')).toBe('false');
            expect(lastEnabled()).toBe(false);
            expect(GetLocalStorage<boolean>(AVATARS_STORAGE_KEY)).toBe(false);
        });

        it('stays off when the editor is opened again after being switched off', () => {
            SetLocalStorage(AVATARS_STORAGE_KEY, false);
            openEditor();
            expect(avatarsPill().getAttribute('aria-pressed')).toBe('false');
            expect(lastEnabled()).toBe(false);
        });
    });

    describe('surfaces', () => {
        const engine = { activeRoomId: 57, updateRoomSurfaceStyle: vi.fn() };
        let previousEngine: (() => unknown) | undefined;

        beforeEach(() => {
            engine.updateRoomSurfaceStyle.mockClear();
            dispatchUiEvent.mockClear();
            previousEngine = vi.mocked(GetRoomEngine).getMockImplementation() as (() => unknown) | undefined;
            vi.mocked(GetRoomEngine).mockImplementation(() => engine as never);
        });

        afterEach(() => {
            vi.mocked(GetRoomEngine).mockImplementation(previousEngine as never);
        });

        const seedRoom = () => {
            const fhmHandler = messageHandlers.get(FloorHeightMapEvent);
            act(() => fhmHandler!({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
        };

        const backgroundPicker = () => document.querySelector('[data-testid="room-background-tint"]') as HTMLInputElement;
        const lastBackgroundPreview = () => {
            const previews = dispatchUiEvent.mock.calls.map((c: unknown[]) => c[0]).filter((e: unknown) => e instanceof RoomWidgetUpdateRoomBackgroundPreviewEvent);
            return previews[previews.length - 1] as RoomWidgetUpdateRoomBackgroundPreviewEvent;
        };

        it('RoomSurfaceStyleEvent seeds the panel and Save without changes sends no surface composer', () => {
            openEditor();
            seedRoom();
            const handler = messageHandlers.get(RoomSurfaceStyleEvent);
            expect(handler).toBeTruthy();
            act(() => handler!({ getParser: () => ({ style: { floorAlpha: 60, floorTint: 0x102030, wallAlpha: 100, wallTint: -1, backgroundColor: 0x203040 } }) }));
            expect((document.querySelector('[data-testid="floor-surface-alpha"]') as HTMLInputElement).value).toBe('60');
            expect((document.querySelector('[data-testid="floor-surface-tint"]') as HTMLInputElement).value).toBe('#102030');
            expect(backgroundPicker().value).toBe('#203040');
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            expect(sendMessageComposer.mock.calls.some((c: unknown[]) => c[0] instanceof SetRoomSurfaceStyleComposer)).toBe(false);
        });

        it('slider change previews in the room and Save sends SetRoomSurfaceStyleComposer', () => {
            openEditor();
            seedRoom();
            engine.updateRoomSurfaceStyle.mockClear();
            fireEvent.change(document.querySelector('[data-testid="wall-surface-alpha"]')!, { target: { value: '35' } });
            expect(engine.updateRoomSurfaceStyle).toHaveBeenLastCalledWith(57, { floorAlpha: 100, floorTint: -1, wallAlpha: 35, wallTint: -1, backgroundColor: -1 });
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            const surface = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]).find((c: unknown) => c instanceof SetRoomSurfaceStyleComposer) as unknown as { style: unknown } | undefined;
            expect(surface).toBeTruthy();
            expect(surface!.style).toEqual({ floorAlpha: 100, floorTint: -1, wallAlpha: 35, wallTint: -1, backgroundColor: -1 });
            expect(sendMessageComposer.mock.calls.some((c: unknown[]) => c[0] instanceof UpdateFloorPropertiesMessageComposer)).toBe(true);
        });

        it('leaving the room drops its style, so the next room opens at the defaults', () => {
            openEditor();
            seedRoom();
            const handler = messageHandlers.get(RoomSurfaceStyleEvent);
            act(() => handler!({ getParser: () => ({ style: { floorAlpha: 20, floorTint: 0x102030, wallAlpha: 40, wallTint: -1, backgroundColor: 0x203040 } }) }));
            const disposeHandler = nitroHandlers.get(RoomEngineEvent.DISPOSED);
            act(() => disposeHandler!({ roomId: 0x7fff0001 }));
            expect((document.querySelector('[data-testid="floor-surface-alpha"]') as HTMLInputElement).value).toBe('20');
            act(() => disposeHandler!({ roomId: 57 }));
            const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
            act(() => tracker.linkReceived('floor-editor/show'));
            expect((document.querySelector('[data-testid="floor-surface-alpha"]') as HTMLInputElement).value).toBe('100');
            expect((document.querySelector('[data-testid="wall-surface-alpha"]') as HTMLInputElement).value).toBe('100');
            expect(backgroundPicker().value).toBe('#000000');
        });

        it('background colour previews in the room and Save sends it with the surfaces', () => {
            openEditor();
            seedRoom();
            expect(lastBackgroundPreview().type).toBe(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW);
            expect(lastBackgroundPreview().color).toBe(-1);
            fireEvent.change(backgroundPicker(), { target: { value: '#87ceeb' } });
            expect(lastBackgroundPreview().type).toBe(RoomWidgetUpdateRoomBackgroundPreviewEvent.PREVIEW);
            expect(lastBackgroundPreview().color).toBe(0x87ceeb);
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            const surface = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]).find((c: unknown) => c instanceof SetRoomSurfaceStyleComposer) as unknown as { style: unknown } | undefined;
            expect(surface!.style).toEqual({ floorAlpha: 100, floorTint: -1, wallAlpha: 100, wallTint: -1, backgroundColor: 0x87ceeb });
        });

        it('closing without saving ends the background preview and drops the unsaved colour', () => {
            openEditor();
            seedRoom();
            fireEvent.change(backgroundPicker(), { target: { value: '#87ceeb' } });
            fireEvent.click(document.querySelector('.nitro-card-close-button')!);
            expect(lastBackgroundPreview().type).toBe(RoomWidgetUpdateRoomBackgroundPreviewEvent.CLEAR_PREVIEW);
            const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
            act(() => tracker.linkReceived('floor-editor/show'));
            expect(backgroundPicker().value).toBe('#000000');
            expect(lastBackgroundPreview().color).toBe(-1);
        });

        it('closing without saving restores the original style in the room', () => {
            openEditor();
            seedRoom();
            fireEvent.change(document.querySelector('[data-testid="floor-surface-alpha"]')!, { target: { value: '10' } });
            engine.updateRoomSurfaceStyle.mockClear();
            const closeBtn = document.querySelector('.nitro-card-close-button');
            expect(closeBtn).toBeTruthy();
            fireEvent.click(closeBtn!);
            expect(engine.updateRoomSurfaceStyle).toHaveBeenLastCalledWith(57, { floorAlpha: 100, floorTint: -1, wallAlpha: 100, wallTint: -1, backgroundColor: -1 });
            expect(document.body.textContent).not.toContain('floor.plan.editor.title');
        });
    });

    describe('ambient', () => {
        const night = { enabled: true, mode: 0, fixed: { color: 0x6e7fd1, brightness: 70, saturation: 85, contrast: 105 }, keyframes: [] };
        const testId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLInputElement;
        const ambientComposers = () =>
            sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]).filter((c: unknown) => c instanceof SetRoomAmbientComposer) as unknown as Array<{ ambient: unknown }>;

        const openRoomWithAmbient = () => {
            openEditor();
            act(() => messageHandlers.get(FloorHeightMapEvent)!({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
            act(() => messageHandlers.get(RoomAmbientEvent)!({ getParser: () => ({ ambient: night }) }));
        };

        it('RoomAmbientEvent seeds the card and Save without changes sends no ambient composer', () => {
            openRoomWithAmbient();
            expect(testId('ambient-enabled').getAttribute('aria-checked')).toBe('true');
            expect(testId('ambient-tint').value).toBe('#6e7fd1');
            expect(testId('ambient-brightness').value).toBe('70');
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            expect(ambientComposers()).toHaveLength(0);
        });

        it('Save sends the edited ambient before the floor properties', () => {
            openRoomWithAmbient();
            fireEvent.change(testId('ambient-brightness'), { target: { value: '95' } });
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            expect(ambientComposers()).toHaveLength(1);
            expect(ambientComposers()[0].ambient).toEqual({ ...night, fixed: { ...night.fixed, brightness: 95 } });
            const sent = sendMessageComposer.mock.calls.map((c: unknown[]) => c[0]);
            expect(sent.findIndex((c: unknown) => c instanceof SetRoomAmbientComposer)).toBeLessThan(sent.findIndex((c: unknown) => c instanceof UpdateFloorPropertiesMessageComposer));
        });

        it('a room without 4837 starts switched off and saves the ambient once it is turned on', () => {
            openEditor();
            act(() => messageHandlers.get(FloorHeightMapEvent)!({ getParser: () => ({ model: '0', wallHeight: 0 }) }));
            expect(testId('ambient-enabled').getAttribute('aria-checked')).toBe('false');
            fireEvent.click(testId('ambient-enabled'));
            fireEvent.click(testId('ambient-mode-schedule'));
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            const sent = ambientComposers()[0].ambient as { enabled: boolean; mode: number; keyframes: unknown[] };
            expect(sent.enabled).toBe(true);
            expect(sent.mode).toBe(1);
            expect(sent.keyframes).toHaveLength(6);
        });

        it('closing without saving goes back to the ambient of the room', () => {
            openRoomWithAmbient();
            fireEvent.change(testId('ambient-brightness'), { target: { value: '140' } });
            fireEvent.click(document.querySelector('.nitro-card-close-button')!);
            const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
            act(() => tracker.linkReceived('floor-editor/show'));
            expect(testId('ambient-brightness').value).toBe('70');
        });

        it('leaving the room drops its ambient, so the next room opens switched off', () => {
            openRoomWithAmbient();
            const disposeHandler = nitroHandlers.get(RoomEngineEvent.DISPOSED);
            act(() => disposeHandler!({ roomId: 57 }));
            const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
            act(() => tracker.linkReceived('floor-editor/show'));
            expect(testId('ambient-enabled').getAttribute('aria-checked')).toBe('false');
            sendMessageComposer.mockClear();
            fireEvent.click(findByExactText('floor.plan.editor.save')!);
            expect(ambientComposers()).toHaveLength(0);
        });
    });

    it('keeps what the earlier packets seeded when the height map arrives last', () => {
        openEditor();
        act(() => messageHandlers.get(RoomEntryTileMessageEvent)!({ getParser: () => ({ x: 3, y: 4, direction: 6 }) }));
        // server sends 2 for both; convertSettingToNumber(2) = 3, Save turns it back into 1
        act(() => messageHandlers.get(RoomVisualizationSettingsEvent)!({ getParser: () => ({ thicknessWall: 2, thicknessFloor: 2 }) }));
        act(() => messageHandlers.get(FloorHeightMapEvent)!({ getParser: () => ({ model: '00\rxq', wallHeight: 5 }) }));
        sendMessageComposer.mockClear();
        fireEvent.click(findByExactText('floor.plan.editor.save')!);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect([composer.doorX, composer.doorY, composer.dir]).toEqual([3, 4, 6]);
        expect([composer.thicknessWall, composer.thicknessFloor]).toEqual([1, 1]);
        expect(composer.wallHeight).toBe(5);
    });

    it('Save in the text window sends the same floor properties, with the typed rows', () => {
        openEditor();
        act(() => messageHandlers.get(RoomEntryTileMessageEvent)!({ getParser: () => ({ x: 1, y: 0, direction: 4 }) }));
        act(() => messageHandlers.get(FloorHeightMapEvent)!({ getParser: () => ({ model: '00\r00', wallHeight: 4 }) }));
        fireEvent.click(findByExactText('floor.plan.editor.import.export')!);
        fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, { target: { value: '00\n0x' } });
        sendMessageComposer.mockClear();
        fireEvent.click(document.querySelector('[data-testid="import-save"]') as HTMLButtonElement);
        expect(sendMessageComposer).toHaveBeenCalledTimes(1);
        const composer = sendMessageComposer.mock.calls[0][0];
        expect(composer).toBeInstanceOf(UpdateFloorPropertiesMessageComposer);
        expect(composer.tilemap).toBe('00\r0x');
        expect([composer.doorX, composer.doorY, composer.dir]).toEqual([1, 0, 4]);
        expect(composer.wallHeight).toBe(4);
    });

    it('counts the tiles in the header through the editor texts', () => {
        openEditor();
        act(() => messageHandlers.get(FloorHeightMapEvent)!({ getParser: () => ({ model: '00\r0x', wallHeight: 0 }) }));
        expect(document.body.textContent).toContain('Area 3 (3 tiles)');
    });

    it('RoomEngineEvent.DISPOSED hides the editor', () => {
        render(<FloorplanEditorView />);
        const tracker = (AddLinkEventTracker as ReturnType<typeof vi.fn>).mock.calls[0][0];
        act(() => tracker.linkReceived('floor-editor/show'));
        // Editor should be visible — NitroCardHeaderView renders the title
        expect(document.body.textContent).toContain('floor.plan.editor.title');
        const disposeHandler = nitroHandlers.get(RoomEngineEvent.DISPOSED);
        expect(disposeHandler).toBeTruthy();
        act(() => disposeHandler!({}));
        expect(document.body.textContent).not.toContain('floor.plan.editor.title');
    });

    it('cleans up the link tracker on unmount', () => {
        const { unmount } = render(<FloorplanEditorView />);
        expect(RemoveLinkEventTracker).not.toHaveBeenCalled();
        unmount();
        expect(RemoveLinkEventTracker).toHaveBeenCalledTimes(1);
    });

    it('reuses the editor for an external arena floor plan without room messages', () => {
        const onClose = vi.fn();
        const onSave = vi.fn();

        const { queryByTestId } = render(
            <FloorplanEditorView
                externalSession={{
                    tilemap: '00\r0x',
                    occupiedTiles: [[false, true], [false, false]],
                    title: 'SnowStorm Floor Plan Editor',
                    onClose,
                    onSave
                }}
            />
        );

        expect(document.body.textContent).toContain('SnowStorm Floor Plan Editor');
        expect(queryByTestId('tool-door')).toBeNull();
        expect(AddLinkEventTracker).not.toHaveBeenCalled();
        expect(sendMessageComposer).not.toHaveBeenCalled();

        const saveBtn = findByExactText('floor.plan.editor.save');
        expect(saveBtn).toBeTruthy();
        fireEvent.click(saveBtn!);

        expect(onSave).toHaveBeenCalledWith('00\r0x');
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(sendMessageComposer).not.toHaveBeenCalled();
    });
});
