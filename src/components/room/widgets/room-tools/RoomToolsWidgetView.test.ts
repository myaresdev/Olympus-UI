import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('RoomToolsWidgetView AIR toolbar', () => {
const source = readFileSync(join(process.cwd(), 'src/components/room/widgets/room-tools/RoomToolsWidgetView.tsx'), 'utf8').replace(/\r\n/g, '\n');
const helpers = readFileSync(join(process.cwd(), 'src/components/room/widgets/room-tools/roomZoom.helpers.ts'), 'utf8').replace(/\r\n/g, '\n');
const css = readFileSync(join(process.cwd(), 'src/css/room/RoomWidgets.css'), 'utf8').replace(/\r\n/g, '\n');

    it('renders level controls and a collapsible side rail', () => {
        expect(source).toContain('room-tools-zoom-row');
        expect(source).toContain('room-tools-zoom-button');
        expect(source).toContain('room-tools-collapse-toggle');
        expect(source).toContain("LocalizeText('room.zoom.text', ['zoom_level'], [getZoomText(zoomScale)])");
    });

    it('labels the half-size step Zoom 0.5 and the integer scales from Zoom 1 up', () => {
        const match = source.match(/export const getZoomText = \(scale: number\) => \{([\s\S]*?)\n\};/);

        expect(match).not.toBeNull();
        expect(match[1]).toContain('if (nearest < 1) return nearest.toString();');
        expect(match[1]).toContain('Math.round(Math.log(nearest) / Math.LN2) + 1');
    });

    it('keeps renderer zoom side effects outside React state updaters', () => {
        expect(source).not.toMatch(/setZoomScale\s*\([^)]*=>[\s\S]{0,500}applyRoomZoom/);
        expect(source).toContain('getNextZoomScale(currentScale, direction)');
        expect(source).toContain('applyRoomZoom(roomSession.roomId, logicalScale)');
    });

    it('drops the room geometry to size-32 below 1x for crisp zoomed-out furni', () => {
        expect(helpers).toContain('geometry.performZoomOut()');
        expect(helpers).toContain('geometry.performZoomIn()');
        expect(helpers).toContain('RoomGeometry.SCALE_ZOOMED_IN / RoomGeometry.SCALE_ZOOMED_OUT');
    });

    it('tracks zoom changes triggered outside the toolbar', () => {
        expect(source).toContain('RoomEngineEvent.ROOM_ZOOMED');
        expect(source).toContain('updateZoomScale();');
        expect(source).toContain('}, [roomSession?.roomId]);');
    });

    it('keeps the collapse handle mounted while the rail is collapsed', () => {
        expect(source).toContain("classNames('nitro-room-tools-container', !isToolsOpen && 'is-collapsed')");
        expect(source.indexOf('room-tools-collapse-toggle')).toBeLessThan(source.indexOf('{isToolsOpen && ('));
        expect(source).not.toContain('initial={{ opacity: 0, x: -12 }}');
    });

    it('opens only when the user asks and then remembers that choice', () => {
        expect(source).toContain("const ROOM_TOOLS_OPEN_KEY = 'nitro.room.tools.open';");
        expect(source).toContain('useState<boolean>(() => GetLocalStorage<boolean>(ROOM_TOOLS_OPEN_KEY) === true)');
        expect(source).toContain('SetLocalStorage(ROOM_TOOLS_OPEN_KEY, nextValue);');
        expect(source).toContain('aria-expanded={isToolsOpen}');
        expect(source).not.toContain('useState<boolean>(true)');
    });

    it('wears the flat surface of the rest of the skin, with no glass over the room', () => {
        const theme = readFileSync(join(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');
        const rail = theme.slice(theme.indexOf('.nitro-room-tools-container .nitro-room-tools {'), theme.indexOf('.nitro-room-tools-container.is-collapsed {'));

        expect(rail).toContain('background: var(--ui-surface);');
        expect(rail).not.toContain('backdrop-filter');
        expect(rail).not.toContain('--ui-glass');
        expect(theme).toMatch(/\.room-tools-collapse-toggle \{[^}]*background: var\(--ui-surface\);/s);
        expect(theme).toMatch(/\.nitro-room-history,\n\.nitro-room-tools-container \.nitro-room-tools-info \{[^}]*background: var\(--ui-surface\);/s);
    });

    it('draws the room history as one segmented pill with inline glyphs, a state being a colour', () => {
        const theme = readFileSync(join(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');
        const rule = (selector: string) => theme.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

        expect(source).not.toContain('icon-room-history');
        expect(source).toContain('className="room-history-controls" role="group"');
        expect(source).toMatch(/<button\s+type="button"\s+className="room-history-button"\s+title=\{LocalizeText\('room.history.button.back.tooltip'\)\}\s+disabled=\{!canGoBack\}/);
        expect(source).toContain("classNames('room-history-button room-history-button--list', isOpenHistory && 'is-open')");
        expect(source).toContain('disabled={!hasHistory}');
        expect(source).toContain('disabled={!canGoNext}');
        expect(source).toContain('className="room-history-glyph-floor"');
        expect(source).toContain('d="M12 2 21 7v10l-9 5-9-5V7Zm0 0v10M3 17l9-5 9 5"');
        expect(source).not.toContain('m-9 5 9 5 9-5');
        expect(rule('.nitro-room-tools-container .room-history-controls')).toContain('border-radius: var(--ui-radius-pill)');
        expect(rule('.nitro-room-tools-container .room-history-controls')).toContain('background: var(--ui-surface)');
        expect(rule('.nitro-room-tools-container .room-history-button')).toContain('--room-history-floor: var(--ui-accent)');
        expect(rule('.nitro-room-tools-container .room-history-button + .room-history-button::before')).toContain('width: 1px');
        expect(rule('.nitro-room-tools-container .room-history-button.is-open,\n.nitro-room-tools-container .room-history-button.is-open:hover:not(:disabled)')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-room-tools-container .room-history-button.is-open,\n.nitro-room-tools-container .room-history-button.is-open:hover:not(:disabled)')).toContain('--room-history-floor: var(--ui-surface)');
        expect(rule('.nitro-room-tools-container .room-history-button:disabled')).toContain('cursor: default');
    });

    it('lists the room history as a titled timeline, the current room a yellow dot with a tag', () => {
        const theme = readFileSync(join(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');
        const rule = (selector: string) => theme.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';
        const it_ = readFileSync(join(process.cwd(), 'public/configuration/UITexts_it.jsonc.example'), 'utf8').replace(/\r\n/g, '\n');
        const en = readFileSync(join(process.cwd(), 'public/configuration/UITexts_en.jsonc.example'), 'utf8').replace(/\r\n/g, '\n');

        expect(source).not.toContain('flex flex-col px-3 py-2 rounded nitro-room-history');
        expect(source).not.toContain("import { Text }");
        expect(source).toContain('<span className="room-history-title">{LocalizeText(\'room.history.title\')}</span>');
        expect(source).toContain('<ol className="room-history-list">');
        expect(source).toContain("classNames('room-history-step', isCurrent && 'room-history-step--current')");
        expect(source).toContain("aria-current={isCurrent ? 'true' : undefined}");
        expect(source).toContain('<span className="room-history-name">{history.roomName}</span>');
        expect(source).toContain("{isCurrent && <span className=\"room-history-here\">{LocalizeText('room.history.current')}</span>}");
        expect(rule('.nitro-room-tools-container .room-history-step::before')).toContain('width: 2px');
        expect(rule('.nitro-room-tools-container .room-history-step--current::after')).toContain('background: var(--ui-accent)');
        expect(rule('.nitro-room-tools-container .room-history-name')).toContain('text-overflow: ellipsis');
        expect(rule('.nitro-room-tools-container .room-history-here')).toContain('text-transform: uppercase');
        expect(it_).toContain('"room.history.title": "Cronologia Stanze"');
        expect(it_).toContain('"room.history.current": "Sei qui"');
        expect(en).toContain('"room.history.title": "Room history"');
    });

    it('keeps the collapsed handle on the open rail centre', () => {
        const theme = readFileSync(join(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');

        expect(source).toContain('if (isToolsOpen && railRef.current) setCollapsedRailHeight(railRef.current.offsetHeight);');
        expect(source).toContain("'--room-tools-rail-height': `${collapsedRailHeight}px`");
        expect(source).toContain('<div className="nitro-room-tools" ref={railRef}>');
        expect(theme).toMatch(/\.nitro-room-tools-container\.is-collapsed \{[^}]*height: var\(--room-tools-rail-height, 0px\);/s);
        expect(theme).toMatch(/\.nitro-room-tools-container\.is-collapsed \{[^}]*top: var\(--room-tools-anchor\);/s);
        expect(theme).toContain('--dock-clear-bottom: calc(var(--tb-dock-lift) + 23px + 46px * var(--tb-dock-scale) + 6px);');
    });

    it('keeps the rail on the same mid-height line open and collapsed', () => {
        const theme = readFileSync(join(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');

        expect(theme).toContain('--room-tools-anchor: 46%;');
        expect(theme).toMatch(/\.nitro-room-tools-container \{[^}]*top: var\(--room-tools-anchor\);[^}]*transform: translateY\(-50%\);/s);
        expect(theme).toMatch(/\.nitro-room-tools-container\.is-collapsed \{[^}]*bottom: auto;/s);
        expect(theme).not.toMatch(/\.nitro-room-tools-container(\.is-collapsed)? \{[^}]*bottom: var\(--dock-clear-bottom\);/s);
    });

    it('anchors the collapsed handle to the viewport edge', () => {
        expect(css).toMatch(/&\.is-collapsed\s*\{[^}]*width:\s*158px;/s);
        expect(css).toMatch(/&\.is-collapsed\s+\.room-tools-collapse-toggle\s*\{[^}]*transform:\s*translateY\(-50%\);/s);
    });
});
