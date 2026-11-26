import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    RADIAL_CLEARANCE,
    RADIAL_DOCK_BAND_CENTER,
    RADIAL_HUB_GAP,
    RADIAL_HUB_SIZE,
    RADIAL_OUTER_SEATS,
    RADIAL_SEAT_ORDER,
    RADIAL_SEAT_TWEAKS,
    RADIAL_SLOT_SIZE,
    RADIAL_SPAN_FLOOR,
    RADIAL_SPAN_TOP,
    RADIAL_WIDE_SEATS,
    RADIAL_WIDE_SLOT_SIZE,
    RadialDockSlot,
    resolveRadialDockLayout
} from './radialDockLayout';

type Layout = ReturnType<typeof resolveRadialDockLayout>;

/* What the staff sees in a room on the default config: eleven base icons plus the three gated ones. */
const MOD_IN_ROOM = [
    'habbo',
    'rooms',
    'catalog',
    'inventory',
    'pearphone',
    'fortune-wheel',
    'buildersclub',
    'me-badge-creator',
    'me-forums',
    'progression',
    'game',
    'me-helper-tool',
    'modtools',
    'housekeeping'
];
const seatSize = (name: string) => (RADIAL_WIDE_SEATS.includes(name) ? RADIAL_WIDE_SLOT_SIZE : RADIAL_SLOT_SIZE);
const modInRoom = () => resolveRadialDockLayout(MOD_IN_ROOM.map(seatSize), RADIAL_OUTER_SEATS.length);

const slotCenter = (layout: Layout, slot: RadialDockSlot) => ({
    x: layout.hubCenterX + slot.radius * Math.cos((slot.angle * Math.PI) / 180),
    y: layout.hubCenterY + slot.radius * Math.sin((slot.angle * Math.PI) / 180)
});

describe('radial dock layout', () => {
    it('reserves only the hub when there is nothing to orbit', () => {
        const layout = resolveRadialDockLayout(0);

        expect(layout.slots).toHaveLength(0);
        expect(layout.width).toBe(126);
        expect(layout.closedWidth).toBe(126);
        expect(layout.hubLeft).toBe(28);
        // Centred on the dock band, so the 92px sphere hangs 23px below the shell like the friends sphere.
        expect(layout.hubBottom).toBe(-23);
        expect(layout.hubCenterY).toBe(RADIAL_DOCK_BAND_CENTER);
    });

    it('puts a lone satellite on the fan axis, one ring away from the hub', () => {
        const layout = resolveRadialDockLayout(1);

        expect(layout.slots[0].radius).toBe(RADIAL_HUB_SIZE / 2 + RADIAL_HUB_GAP + RADIAL_SLOT_SIZE / 2);
        expect(layout.slots[0].angle).toBeGreaterThan(0);
        expect(layout.slots[0].angle).toBeLessThan(RADIAL_SPAN_TOP);
    });

    it('keeps every satellite centre inside the hub column or to its right', () => {
        for (const count of [6, 8, 11, 14, 16]) {
            const layout = resolveRadialDockLayout(count);

            expect(layout.slots).toHaveLength(count);
            expect(layout.hubLeft).toBe(28);

            for (const slot of layout.slots) {
                expect(slot.angle).toBeGreaterThanOrEqual(RADIAL_SPAN_FLOOR);
                expect(slot.angle).toBeLessThanOrEqual(RADIAL_SPAN_TOP);
                expect(slotCenter(layout, slot).x).toBeGreaterThanOrEqual(layout.hubCenterX - RADIAL_HUB_SIZE / 2);
            }
        }
    });

    it('leans the first ring past the vertical, never below the hub, and spaces each pair on its own diameters', () => {
        const layout = modInRoom();
        const ring = layout.slots.slice(0, 4);
        const hubBottom = layout.hubCenterY - RADIAL_HUB_SIZE / 2;
        const sizes = MOD_IN_ROOM.map(seatSize);

        expect(ring).toHaveLength(4);
        expect(ring[0].angle).toBeGreaterThan(100);
        expect(ring[ring.length - 1].angle).toBeLessThan(0);

        for (const slot of ring) {
            expect(slotCenter(layout, slot).y - RADIAL_SLOT_SIZE / 2).toBeGreaterThanOrEqual(hubBottom - 0.01);
        }

        for (let index = 1; index < ring.length; index++) {
            const first = slotCenter(layout, ring[index - 1]);
            const second = slotCenter(layout, ring[index]);

            expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeCloseTo((sizes[index - 1] + sizes[index]) / 2 + RADIAL_CLEARANCE, 1);
        }
    });

    it('pins every icon to the seat it was given', () => {
        const layout = modInRoom();

        /* Rings are chains resting on the one inside, so their radius wobbles; the band tells them apart. */
        const ringOf = (radius: number) => (radius < 90 ? 1 : radius < 145 ? 2 : radius < 185 ? 3 : 4);

        expect(RADIAL_SEAT_ORDER.filter((name) => MOD_IN_ROOM.includes(name))).toEqual(MOD_IN_ROOM);
        expect(MOD_IN_ROOM.map((name, index) => `${name}@${ringOf(layout.slots[index].radius)}`)).toEqual([
            'habbo@1',
            'rooms@1',
            'catalog@1',
            'inventory@1',
            'pearphone@2',
            'fortune-wheel@2',
            'buildersclub@2',
            'me-badge-creator@2',
            'me-forums@2',
            'progression@2',
            'game@3',
            'me-helper-tool@4',
            'modtools@4',
            'housekeeping@4'
        ]);

        /* The first ring hugs the hub: 8px for every size, so the 44px circles sit 4px closer than the 52px ones. */
        for (let index = 0; index < 4; index++) {
            expect(layout.slots[index].radius).toBe(RADIAL_HUB_SIZE / 2 + RADIAL_HUB_GAP + seatSize(MOD_IN_ROOM[index]) / 2);
        }

        /* Every circle past the first ring rests on one of the ring inside it, not on a fixed radius. */
        for (let index = 4; index < layout.slots.length; index++) {
            const center = slotCenter(layout, layout.slots[index]);
            const supports = layout.slots.slice(0, index).filter((slot, other) => {
                const support = slotCenter(layout, slot);

                return (
                    Math.abs(
                        Math.hypot(center.x - support.x, center.y - support.y) -
                            (seatSize(MOD_IN_ROOM[index]) + seatSize(MOD_IN_ROOM[other])) / 2 -
                            RADIAL_CLEARANCE
                    ) < 0.05
                );
            });

            expect(supports.length).toBeGreaterThanOrEqual(1);
        }
    });

    it('gives the permission-gated icons a ring of their own and leaves the base seats where a user sees them', () => {
        expect(RADIAL_SEAT_ORDER.slice(-RADIAL_OUTER_SEATS.length)).toEqual(RADIAL_OUTER_SEATS);

        const inRoom = MOD_IN_ROOM.slice(0, -RADIAL_OUTER_SEATS.length);

        for (const base of [inRoom, inRoom.filter((name) => name !== 'pearphone'), inRoom.slice(0, 4)]) {
            const user = resolveRadialDockLayout(base.map(seatSize));
            const mod = resolveRadialDockLayout([...base, ...RADIAL_OUTER_SEATS].map(seatSize), RADIAL_OUTER_SEATS.length);
            const baseRadius = Math.max(...user.slots.map((slot) => slot.radius));

            expect(mod.slots.slice(0, base.length)).toEqual(user.slots);
            for (const slot of mod.slots.slice(base.length)) expect(slot.radius).toBeGreaterThan(baseRadius);
        }

        /* Nothing but gated icons still starts on the first ring. */
        expect(resolveRadialDockLayout(2, 2).slots.every((slot) => slot.radius < 90)).toBe(true);
    });

    it('draws circles that match the slot size and centres every sprite inside them', () => {
        const css = readFileSync(resolve(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8');
        const start = css.indexOf(".tb-open-shell.tb-radial > .tb-slot [class*='icon-']");
        const rule = css.slice(start, css.indexOf('}', start));

        expect(start).toBeGreaterThan(0);
        const hubStart = css.indexOf('.tb-open-shell.tb-radial > .tb-slot-memenu {');
        const hubRule = css.slice(hubStart, css.indexOf('}', hubStart));
        const slotStart = css.indexOf('.tb-open-shell.tb-radial > .tb-slot {');
        const slotRule = css.slice(slotStart, css.indexOf('}', slotStart));

        expect(slotRule).toContain('z-index: 1');
        expect(hubRule).toContain('z-index: 2');
        expect(slotRule).toContain('display: flex');
        expect(slotRule).toContain('align-items: center');
        expect(slotRule).toContain('justify-content: center');
        expect(rule).toContain('position: static');
        expect(rule).toContain('transform: none');
        expect(rule).not.toContain('top: 50%');
        expect(css).toContain(`--tb-size: ${RADIAL_SLOT_SIZE}px;`);
        expect(css).toContain(`--tb-size: ${RADIAL_WIDE_SLOT_SIZE}px;`);
        expect(css).toContain('width: var(--tb-size)');

        for (const seat of RADIAL_WIDE_SEATS) {
            expect(css).toContain(`.tb-slot:has(.icon-${seat})`);
        }
    });

    it('zooms the whole cluster with the viewport height, 1x at 768px and capped at 1.5, and keeps the chat log clear of it', () => {
        const css = readFileSync(resolve(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8');
        const shellStart = css.indexOf('.tb-open-shell.tb-radial {');
        const shellRule = css.slice(shellStart, css.indexOf('}', shellStart));

        expect(css).toContain('--tb-dock-scale: clamp(1, tan(atan2(100vh, 768px)), 1.5);');
        expect(shellRule).toContain('zoom: var(--tb-dock-scale)');
        expect(shellRule).not.toContain('transform:');
        expect(css).toContain('--dock-clear-bottom: calc(var(--tb-dock-lift) + 23px + 46px * var(--tb-dock-scale) + 6px);');
        expect(shellRule).toContain('bottom: calc(23px / var(--tb-dock-scale) - 23px)');
        expect(css).toContain(`--friends-dock-sphere-size: calc(${RADIAL_HUB_SIZE}px * var(--tb-dock-scale));`);
        expect(css.match(/zoom:/g)).toHaveLength(1);
    });

    it('applies the hand-tuned tweaks to the seat, not to the icon on it', () => {
        const eleven = modInRoom();

        /* A tweaked seat never survives at its formula position. */
        for (const tweak of RADIAL_SEAT_TWEAKS) {
            expect(eleven.slots.some((slot) => slot.radius === tweak.radius && slot.angle === tweak.angle)).toBe(false);
            expect(eleven.slots.some((slot) => slot.radius === tweak.toRadius && slot.angle === tweak.toAngle)).toBe(true);
        }

        /* Six icons put fortune-wheel on a first-ring seat at its formula position. */
        expect(resolveRadialDockLayout(6).slots[3]).toEqual({ angle: -1.93, radius: 76 });
    });

    it('orders the fan from the seat table instead of the DOM', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/components/toolbar/ToolbarView.tsx'), 'utf8');

        expect(source).toContain('RADIAL_SEAT_ORDER');
        expect(source).toContain('.sort((a, b) => radialSeatRank(a) - radialSeatRank(b))');
        expect(source).toContain('resolveRadialDockLayout(satellites.map(radialSeatSize), outerCount)');
    });

    it('gives a seat to every icon the fan renders, so none queues up behind the gated ring', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/components/toolbar/ToolbarView.tsx'), 'utf8');
        const fan = source.slice(source.indexOf('ref={leftShellRef}'), source.indexOf('ref={rightDockRef}'));
        const icons = [...fan.matchAll(/icon="([a-z0-9-]+)"/g)].map((match) => match[1]);

        expect(icons).toContain('game');
        expect(icons).toEqual(expect.arrayContaining(['me-badge-creator', 'me-forums', 'me-helper-tool']));
        expect(icons.filter((icon) => !RADIAL_SEAT_ORDER.includes(icon))).toEqual([]);
        expect(source).not.toContain('ToolbarMeView');
        /* `toolbar.icon.label.*` is not in every hotel pack: the tooltip must not show the raw key. */
        expect(fan).not.toContain("LocalizeText('toolbar.icon.label.");
    });

    it('keeps exactly the clearance between the closest circles, wide or not, and the hub', () => {
        const layout = modInRoom();
        const radiusOf = (index: number) => seatSize(MOD_IN_ROOM[index]) / 2;
        const hub = { x: layout.hubCenterX, y: layout.hubCenterY };
        let tightest = Number.POSITIVE_INFINITY;

        for (let a = 0; a < layout.slots.length; a++) {
            const first = slotCenter(layout, layout.slots[a]);

            expect(Math.hypot(first.x - hub.x, first.y - hub.y) - RADIAL_HUB_SIZE / 2 - radiusOf(a)).toBeGreaterThanOrEqual(RADIAL_CLEARANCE - 0.01);

            for (let b = a + 1; b < layout.slots.length; b++) {
                const second = slotCenter(layout, layout.slots[b]);
                const gap = Math.hypot(first.x - second.x, first.y - second.y) - radiusOf(a) - radiusOf(b);

                expect(gap).toBeGreaterThanOrEqual(RADIAL_CLEARANCE - 0.01);
                tightest = Math.min(tightest, gap);
            }
        }

        /* The rings are pushed out only as far as the clearance demands, never a fixed pitch. */
        expect(tightest).toBeLessThan(RADIAL_CLEARANCE + 0.6);
    });

    it('never overlaps two satellites', () => {
        const layout = resolveRadialDockLayout(16);

        for (let a = 0; a < layout.slots.length; a++) {
            for (let b = a + 1; b < layout.slots.length; b++) {
                const first = slotCenter(layout, layout.slots[a]);
                const second = slotCenter(layout, layout.slots[b]);

                expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThanOrEqual(RADIAL_SLOT_SIZE - 0.01);
            }
        }
    });

    it('sizes the cluster so no satellite escapes the box or hangs below the hub', () => {
        const layout = modInRoom();
        const halfSlot = RADIAL_SLOT_SIZE / 2;

        expect(layout.closedWidth).toBeLessThan(layout.width);
        expect(layout.closedHeight).toBeLessThan(layout.height);

        for (const slot of layout.slots) {
            const center = slotCenter(layout, slot);

            expect(center.x - halfSlot).toBeGreaterThanOrEqual(0);
            expect(center.y - halfSlot).toBeGreaterThanOrEqual(layout.hubBottom - 0.01);
            expect(center.x + halfSlot).toBeLessThanOrEqual(layout.width);
            expect(center.y + halfSlot).toBeLessThanOrEqual(layout.height);
        }
    });
});
