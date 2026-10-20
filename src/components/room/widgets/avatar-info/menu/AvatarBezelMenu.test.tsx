import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    AvatarBezelMenu,
    arcSegmentPath,
    BEZEL_BAND_PATH,
    BEZEL_CAP,
    BEZEL_CROWN_GAP,
    BEZEL_CX,
    BEZEL_CY,
    BEZEL_ICON_RADIUS,
    BEZEL_ICON_SIZE,
    BEZEL_MARK_RADIUS,
    BEZEL_MARK_SIZE,
    BEZEL_R_IN,
    BEZEL_R_OUT,
    BEZEL_SWEEP,
    BEZEL_TAIL_FILL_PATH,
    BEZEL_TAIL_HEIGHT,
    BEZEL_TAIL_RIM_PATH,
    BEZEL_TAIL_TIP,
    BEZEL_TAIL_WIDTH,
    BEZEL_TOP,
    BezelItem,
    polar,
    roundedBandPath,
    segmentAngles
} from './AvatarBezelMenu';

afterEach(() => cleanup());

const items = (count: number, overrides: Partial<BezelItem>[] = []): BezelItem[] =>
    Array.from({ length: count }, (_, index) => ({
        id: `item-${index}`,
        icon: 'tshirt',
        label: `Item ${index}`,
        onClick: vi.fn(),
        ...overrides[index]
    }));

const segments = () => Array.from(document.querySelectorAll<SVGGElement>('.bezel-seg'));

describe('avatar bezel geometry', () => {
    it('stacks the submenu mark under the icon, both inside the band', () => {
        expect(BEZEL_MARK_RADIUS).toBeLessThan(BEZEL_ICON_RADIUS - BEZEL_ICON_SIZE / 2);
        expect(BEZEL_MARK_RADIUS).toBeGreaterThan(BEZEL_R_IN);
        expect(BEZEL_ICON_RADIUS + BEZEL_ICON_SIZE / 2).toBeLessThan(BEZEL_R_OUT);
        expect(BEZEL_MARK_RADIUS - BEZEL_MARK_SIZE / 2).toBeGreaterThan(BEZEL_R_IN - 1);
    });

    it(`splits the ${BEZEL_SWEEP} degree sweep into N identical segments, for every N the menu uses`, () => {
        for (const count of [1, 3, 5, 6, 7, 8]) {
            const angles = segmentAngles(count);
            const step = BEZEL_SWEEP / count;

            expect(angles).toHaveLength(count);
            expect(angles[0].a0).toBeCloseTo(-BEZEL_SWEEP / 2, 6);
            expect(angles[count - 1].a1).toBeCloseTo(BEZEL_SWEEP / 2, 6);

            for (const [index, { a0, a1, mid }] of angles.entries()) {
                expect(a1 - a0).toBeCloseTo(step, 6);
                expect(mid - a0).toBeCloseTo(step / 2, 6);
                if (index > 0) expect(a0).toBeCloseTo(angles[index - 1].a1, 6);
            }
        }
    });

    it('draws each segment as a ring slice: two arcs on the given radii joined by two radii', () => {
        const a0 = -BEZEL_SWEEP / 2;
        const a1 = a0 + BEZEL_SWEEP / 7;
        const path = arcSegmentPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1);
        const o0 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_OUT, a0);
        const i1 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, a1);

        const point = '[\\d.-]+ [\\d.-]+';
        expect(path).toMatch(new RegExp(`^M${point}A${BEZEL_R_OUT} ${BEZEL_R_OUT} 0 0 1 ${point}L${point}A${BEZEL_R_IN} ${BEZEL_R_IN} 0 0 0 ${point}Z$`));
        expect(path.startsWith(`M${o0.x} ${o0.y}`)).toBe(true);
        expect(path).toContain(`L${i1.x} ${i1.y}`);
        expect(polar(BEZEL_CX, BEZEL_CY, BEZEL_R_OUT, 0)).toEqual({ x: BEZEL_CX, y: BEZEL_CY - BEZEL_R_OUT });
        expect(polar(BEZEL_CX, BEZEL_CY, BEZEL_R_OUT, 90)).toEqual({ x: BEZEL_CX + BEZEL_R_OUT, y: BEZEL_CY });
    });

    it('rounds the four corners of the band by BEZEL_CAP: corner arcs tangent to the ring and to the radial ends', () => {
        const a0 = -BEZEL_SWEEP / 2;
        const a1 = BEZEL_SWEEP / 2;
        const cap = BEZEL_CAP;
        const outerShift = (Math.asin(cap / (BEZEL_R_OUT - cap)) * 180) / Math.PI;
        const innerShift = (Math.asin(cap / (BEZEL_R_IN + cap)) * 180) / Math.PI;
        const o0 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_OUT, a0 + outerShift);
        const o1 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_OUT, a1 - outerShift);
        const i1 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, a1 - innerShift);
        const i0 = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, a0 + innerShift);

        expect(BEZEL_BAND_PATH).toBe(roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1, cap));
        expect(BEZEL_BAND_PATH).toBe(roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1, cap, cap));
        expect(roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1, 0)).toBe(
            arcSegmentPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1)
        );
        expect(BEZEL_BAND_PATH.startsWith(`M${o0.x} ${o0.y}A${BEZEL_R_OUT} ${BEZEL_R_OUT} 0 0 1 ${o1.x} ${o1.y}A${cap} ${cap} 0 0 1 `)).toBe(true);
        expect(BEZEL_BAND_PATH).toContain(`A${cap} ${cap} 0 0 1 ${i1.x} ${i1.y}A${BEZEL_R_IN} ${BEZEL_R_IN} 0 0 0 ${i0.x} ${i0.y}A${cap} ${cap} 0 0 1 `);
        expect(BEZEL_BAND_PATH.match(/A10 10 /g)).toHaveLength(4);
        expect(BEZEL_BAND_PATH.match(/L/g)).toHaveLength(2);
        expect(BEZEL_BAND_PATH.endsWith(`A${cap} ${cap} 0 0 1 ${o0.x} ${o0.y}Z`)).toBe(true);
        /* Both radial ends are straight lines of the band thickness minus the two corners. */
        const [e1o, e1i] = BEZEL_BAND_PATH.match(/1 ([\d.-]+ [\d.-]+)L([\d.-]+ [\d.-]+)/)
            .slice(1)
            .map((point) => point.split(' ').map(Number));
        expect(Math.hypot(e1o[0] - e1i[0], e1o[1] - e1i[1])).toBeCloseTo(BEZEL_R_OUT - BEZEL_R_IN - 2 * cap, 0);
    });
});

describe('AvatarBezelMenu', () => {
    it('renders one focusable button segment per item and no ticks between them', () => {
        render(<AvatarBezelMenu items={items(7)} title="MyAres" titleVariant="name" />);

        expect(segments()).toHaveLength(7);
        expect(segments().every((segment) => segment.getAttribute('role') === 'button' && segment.getAttribute('tabindex') === '0')).toBe(true);
        expect(document.querySelectorAll('.bezel-tick')).toHaveLength(0);
        expect(document.querySelector('.bezel-crown')).toHaveClass('bezel-crown--name');
        expect(document.querySelector('.bezel-crown')).toHaveTextContent('MyAres');
    });

    it('puts the back item first, dark, and the title pill in the sub variant', () => {
        const list = items(4, [{ id: 'back', variant: 'back', icon: 'chevron-left', label: 'Indietro' }]);

        render(<AvatarBezelMenu items={list} title="Azioni" titleVariant="sub" />);

        expect(segments()[0]).toHaveClass('bezel-seg--back');
        expect(segments()[0]).toHaveAttribute('aria-label', 'Indietro');
        expect(document.querySelector('.bezel-crown')).toHaveClass('bezel-crown--sub');
    });

    it('does not fire a disabled item and keeps it out of the tab order', () => {
        const list = items(5, [{}, { disabled: true }]);

        render(<AvatarBezelMenu items={list} title="t" titleVariant="name" />);

        const disabled = segments()[1];

        expect(disabled).toHaveClass('is-disabled');
        expect(disabled).toHaveAttribute('aria-disabled', 'true');
        expect(disabled).toHaveAttribute('tabindex', '-1');
        fireEvent.click(disabled);
        fireEvent.keyDown(disabled, { key: 'Enter' });
        expect(list[1].onClick).not.toHaveBeenCalled();

        fireEvent.click(segments()[0]);
        expect(list[0].onClick).toHaveBeenCalledTimes(1);
    });

    it('names the hovered item in the crown, and shows the title again when nothing is hovered', () => {
        const list = items(5);

        render(<AvatarBezelMenu items={list} title="MyAres" titleVariant="name" />);

        const crown = document.querySelector('.bezel-crown');

        expect(crown).toHaveTextContent('MyAres');
        expect(crown.querySelector('.bezel-crown__chevron')).not.toBeNull();
        expect(document.querySelector('.bezel-label')).toBeNull();
        fireEvent.mouseEnter(segments()[2]);
        expect(crown).toHaveTextContent('Item 2');
        expect(crown).toHaveClass('is-naming');
        expect(crown).toHaveAttribute('aria-label', 'MyAres');
        expect(crown.querySelector('.bezel-crown__chevron')).toBeNull();
        fireEvent.mouseLeave(segments()[2]);
        expect(crown).toHaveTextContent('MyAres');
        expect(crown).not.toHaveClass('is-naming');
    });

    it('moves focus with the arrow keys, skipping disabled segments, and activates with Enter and Space', () => {
        const list = items(4, [{}, { disabled: true }]);

        render(<AvatarBezelMenu items={list} title="t" titleVariant="name" />);

        segments()[0].focus();
        fireEvent.keyDown(segments()[0], { key: 'ArrowRight' });
        expect(document.activeElement).toBe(segments()[2]);
        fireEvent.keyDown(segments()[2], { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(segments()[0]);
        fireEvent.keyDown(segments()[0], { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(segments()[3]);
        fireEvent.keyDown(segments()[3], { key: 'Enter' });
        fireEvent.keyDown(segments()[3], { key: ' ' });
        expect(list[3].onClick).toHaveBeenCalledTimes(2);
    });

    it('sends Escape to onEscape and the crown click to onTitleClick', () => {
        const onEscape = vi.fn();
        const onTitleClick = vi.fn();

        render(<AvatarBezelMenu items={items(3)} title="t" titleVariant="name" onEscape={onEscape} onTitleClick={onTitleClick} />);

        fireEvent.keyDown(segments()[0], { key: 'Escape' });
        fireEvent.click(document.querySelector('.bezel-crown'));
        expect(onEscape).toHaveBeenCalledTimes(1);
        expect(onTitleClick).toHaveBeenCalledTimes(1);
    });

    it('gives each cell its own outline - rounded only at the band ends - and rings it with a stroke clipped to itself', () => {
        render(<AvatarBezelMenu items={items(8)} title="Segnali" titleVariant="sub" />);

        const angles = segmentAngles(8);
        const cell = (index: number) => segments()[index].querySelector('.bezel-seg__fill').getAttribute('d');
        const edge = (index: number) => segments()[index].querySelector('.bezel-seg__edge');

        expect(cell(0)).toBe(roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, angles[0].a0, angles[0].a1, BEZEL_CAP, 0));
        expect(cell(3)).toBe(arcSegmentPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, angles[3].a0, angles[3].a1));
        expect(cell(7)).toBe(roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, angles[7].a0, angles[7].a1, 0, BEZEL_CAP));
        expect(cell(0).match(/A10 10 /g)).toHaveLength(2);
        expect(cell(7).match(/A10 10 /g)).toHaveLength(2);
        expect(document.querySelector('.bezel-segs')).not.toHaveAttribute('clip-path');

        for (const index of [0, 3, 7]) {
            const clipId = edge(index)
                .getAttribute('clip-path')
                .match(/^url\(#(.+)\)$/)[1];

            expect(edge(index).getAttribute('d')).toBe(cell(index));
            expect(document.querySelector(`clipPath#${clipId} path`).getAttribute('d')).toBe(cell(index));
        }
    });

    it('draws a single item as the whole band', () => {
        render(<AvatarBezelMenu items={items(1)} title="t" titleVariant="sub" />);

        expect(segments()[0].querySelector('.bezel-seg__fill').getAttribute('d')).toBe(BEZEL_BAND_PATH);
    });

    it('fills the hovered segment with the accent gradient of the active pill, but never the back segment', () => {
        const list = items(3, [{ variant: 'back' }]);

        render(<AvatarBezelMenu items={list} title="t" titleVariant="sub" />);

        const gradient = document.querySelector('linearGradient');
        const fill = (index: number) => segments()[index].querySelector<SVGPathElement>('.bezel-seg__fill').style.fill;

        expect(gradient.querySelector('stop.bezel-active-fill__top')).not.toBeNull();
        expect(gradient.querySelector('stop.bezel-active-fill__bottom')).not.toBeNull();
        expect(fill(1)).toBe('');
        fireEvent.mouseEnter(segments()[1]);
        expect(fill(1).replace(/"/g, '')).toBe(`url(#${gradient.id})`);
        fireEvent.mouseLeave(segments()[1]);
        expect(fill(1)).toBe('');
        fireEvent.mouseEnter(segments()[0]);
        expect(segments()[0]).toHaveClass('is-active');
        expect(fill(0)).toBe('');
    });

    it('floats the crown BEZEL_CROWN_GAP above the band apex', () => {
        render(<AvatarBezelMenu items={items(3)} title="t" titleVariant="name" />);

        expect(document.querySelector<HTMLElement>('.bezel-crown').style.top).toBe(`${BEZEL_TOP + BEZEL_CY - BEZEL_R_OUT - BEZEL_CROWN_GAP}px`);
    });

    it("hangs the chat bubbles' 18x10 tail from the inner apex, tip on the centre line, drawn over the rim", () => {
        render(<AvatarBezelMenu items={items(3)} title="t" titleVariant="name" />);

        const apex = BEZEL_CY - BEZEL_R_IN;
        const tip = apex + BEZEL_TAIL_HEIGHT;
        const fill = document.querySelector('.bezel-tail__fill');
        const rim = document.querySelector('.bezel-tail__rim');

        expect(BEZEL_TAIL_WIDTH).toBe(18);
        expect(BEZEL_TAIL_HEIGHT).toBe(10);
        expect(fill.getAttribute('d')).toBe(BEZEL_TAIL_FILL_PATH);
        expect(rim.getAttribute('d')).toBe(BEZEL_TAIL_RIM_PATH);
        expect(BEZEL_TAIL_FILL_PATH).toContain(`L${BEZEL_CX} ${tip}Z`);
        expect(BEZEL_TAIL_FILL_PATH).toMatch(new RegExp(`^M${BEZEL_CX - 9} 37\\.\\d+L${BEZEL_CX + 9} 37\\.\\d+`));
        expect(BEZEL_TAIL_RIM_PATH).toMatch(new RegExp(`^M${BEZEL_CX - 9} 38\\.\\d+L${BEZEL_CX} ${tip}L${BEZEL_CX + 9} 38\\.\\d+$`));
        expect(BEZEL_TAIL_TIP).toBe(BEZEL_TOP + tip);
        expect(fill.closest('.bezel-band')).not.toBeNull();
        expect(fill.compareDocumentPosition(document.querySelector('.bezel-band__rim')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    });
});
