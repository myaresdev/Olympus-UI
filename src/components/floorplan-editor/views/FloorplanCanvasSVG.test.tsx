import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { tileToScreen } from '../hooks/usePointerToTile';
import { TILE_SIZE } from '../state/constants';
import { initialState } from '../state/reducer';
import { FloorplanCanvasSVG } from './FloorplanCanvasSVG';

describe('FloorplanCanvasSVG', () => {
    it('renders one polygon per non-blocked tile', () => {
        const state = {
            ...initialState,
            tiles: [
                [
                    { h: 0, blocked: false },
                    { h: 1, blocked: true }
                ],
                [
                    { h: 2, blocked: false },
                    { h: 3, blocked: false }
                ]
            ]
        };
        const { container } = render(<FloorplanCanvasSVG state={state} dispatch={() => {}} />);
        const polys = container.querySelectorAll('polygon');
        expect(polys.length).toBeGreaterThanOrEqual(3);
    });

    it('draws the floor grid in tile space, one cell per tile diamond', () => {
        const { container } = render(<FloorplanCanvasSVG state={initialState} dispatch={() => {}} />);
        const pattern = container.querySelector('[data-testid="floor-grid"]') as SVGPatternElement;
        expect(pattern).toBeTruthy();
        expect(pattern.getAttribute('patternUnits')).toBe('userSpaceOnUse');
        expect(Number(pattern.getAttribute('width'))).toBe(TILE_SIZE);
        expect(Number(pattern.getAttribute('height'))).toBe(TILE_SIZE / 2);
        const [cx, cy] = tileToScreen(0, 0);
        expect(Number(pattern.getAttribute('x')) + TILE_SIZE / 2).toBe(cx);
        expect(Number(pattern.getAttribute('y')) + TILE_SIZE / 4).toBe(cy);
        const rect = container.querySelector('svg > rect') as SVGRectElement;
        expect(rect.getAttribute('fill')).toBe(`url(#${pattern.id})`);
    });

    it('renders door marker on the door tile', () => {
        const state = {
            ...initialState,
            tiles: [
                [
                    { h: 0, blocked: false },
                    { h: 0, blocked: false }
                ]
            ],
            door: { x: 1, y: 0, dir: 2 as const }
        };
        const { container } = render(<FloorplanCanvasSVG state={state} dispatch={() => {}} />);
        expect(container.querySelector('[data-testid="door-marker"]')).toBeTruthy();
    });

    it('forwards pointer events to a tool dispatch (PAINT_TILE with brush)', () => {
        const state = {
            ...initialState,
            tiles: [[{ h: 0, blocked: false }]],
            brush: { h: 0, action: 'SET' as const }
        };
        const dispatch = vi.fn();
        const { container } = render(<FloorplanCanvasSVG state={state} dispatch={dispatch} />);
        const svg = container.querySelector('svg') as SVGSVGElement;
        // usePointerToTile resolves the tile via document.elementFromPoint first
        // (the tile polygons carry data-row/data-col). jsdom returns null and has
        // no SVGSVGElement.getScreenCTM, so point the hit-test at the tile polygon.
        const tilePoly = container.querySelector('polygon[data-row="0"][data-col="0"]') as Element;
        // jsdom's document has no elementFromPoint at all — define it for this test.
        const prevEfp = (document as { elementFromPoint?: unknown }).elementFromPoint;
        (document as unknown as { elementFromPoint: (x: number, y: number) => Element | null }).elementFromPoint = () => tilePoly;
        fireEvent.pointerDown(svg, { clientX: 1024, clientY: 0, pointerId: 1 });
        expect(dispatch).toHaveBeenCalled();
        const call = dispatch.mock.calls[0][0];
        expect(call.type).toBe('PAINT_TILE');
        (document as { elementFromPoint?: unknown }).elementFromPoint = prevEfp;
    });

    it('zoom in/out buttons adjust the viewBox', () => {
        const { container } = render(<FloorplanCanvasSVG state={initialState} dispatch={() => {}} />);
        const svg = container.querySelector('svg') as SVGSVGElement;
        const initialVB = svg.getAttribute('viewBox');
        fireEvent.click(container.querySelector('[data-testid="zoom-in"]') as Element);
        expect(svg.getAttribute('viewBox')).not.toBe(initialVB);
    });

    it('stands a figure on each avatar tile, lifted to the tile height, without catching the pointer', () => {
        const state = {
            ...initialState,
            tiles: [
                [
                    { h: 0, blocked: false },
                    { h: 4, blocked: false }
                ]
            ]
        };
        const { container } = render(<FloorplanCanvasSVG state={state} dispatch={() => {}} avatars={[{ id: 7, row: 0, col: 1 }]} />);
        const markers = container.querySelectorAll('[data-testid="avatar-marker"]');
        expect(markers.length).toBe(1);
        const [cx, cy] = tileToScreen(0, 1);
        expect(markers[0].getAttribute('style')).toContain(`translate(${cx}px, ${cy - 4 * (TILE_SIZE / 8)}px)`);
        expect(container.querySelector('[data-testid="avatar-layer"]')?.getAttribute('pointer-events')).toBe('none');
    });

    it('draws no avatar layer when the room has nobody to show', () => {
        const { container } = render(<FloorplanCanvasSVG state={initialState} dispatch={() => {}} avatars={[]} />);
        expect(container.querySelector('[data-testid="avatar-layer"]')).toBeNull();
    });

    it('gives the viewBox the aspect ratio of the rendered svg so nothing is letterboxed', () => {
        const prev = SVGElement.prototype.getBoundingClientRect;
        SVGElement.prototype.getBoundingClientRect = () => ({ width: 800, height: 400, top: 0, left: 0, right: 800, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
        try {
            const { container } = render(<FloorplanCanvasSVG state={initialState} dispatch={() => {}} />);
            const svg = container.querySelector('svg') as SVGSVGElement;
            const [, , w, h] = (svg.getAttribute('viewBox') as string).split(' ').map(Number);
            expect(h / w).toBeCloseTo(0.5, 5);
            const rect = container.querySelector('svg > rect') as SVGRectElement;
            expect(Number(rect.getAttribute('width'))).toBeCloseTo(w, 5);
            expect(Number(rect.getAttribute('height'))).toBeCloseTo(h, 5);
        } finally {
            SVGElement.prototype.getBoundingClientRect = prev;
        }
    });
});
