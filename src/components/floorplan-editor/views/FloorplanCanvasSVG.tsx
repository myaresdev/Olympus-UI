import { Dispatch, FC, ReactElement, PointerEvent as ReactPointerEvent, useCallback, useEffect, useId, useMemo, useRef, useState, WheelEvent } from 'react';
import { FaCrosshairs, FaSearchMinus, FaSearchPlus, FaSyncAlt } from 'react-icons/fa';
import { FloorplanAvatar } from '../../../hooks/rooms/widgets/useFloorplanAvatars';
import { tileToScreen, usePointerToTile } from '../hooks/usePointerToTile';
import { useTool } from '../hooks/useTool';
import { MAX_NUM_TILE_PER_AXIS, TILE_SIZE } from '../state/constants';
import { FloorplanAction, FloorplanState } from '../state/types';
import { FloorplanAvatarLayer } from './FloorplanAvatarLayer';
import { FloorplanTile } from './FloorplanTile';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    panMode?: boolean;
    avatars?: readonly FloorplanAvatar[];
};

const VIEWBOX_W = 2048;
const VIEWBOX_H = (MAX_NUM_TILE_PER_AXIS * TILE_SIZE) / 2;

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 6;
const ZOOM_STEP = 0.2;
const FIT_PADDING = TILE_SIZE * 2;
const DEFAULT_ASPECT = VIEWBOX_H / VIEWBOX_W;

const clampZoom = (z: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));

// One grid cell holds a whole tile diamond; its four edges are the only lines
// of the iso grid inside the cell, so repeating it draws the floor grid in the
// same user space as the room tiles (same size, same pan and zoom).
const GRID_W = TILE_SIZE;
const GRID_H = TILE_SIZE / 2;
const [GRID_ORIGIN_X, GRID_ORIGIN_Y] = (() => {
    const [cx, cy] = tileToScreen(0, 0);
    return [cx - TILE_SIZE / 2, cy - TILE_SIZE / 4];
})();
const GRID_CELL_PATH = `M ${GRID_W / 2} 0 L ${GRID_W} ${GRID_H / 2} L ${GRID_W / 2} ${GRID_H} L 0 ${GRID_H / 2} Z`;

const computeRoomBounds = (state: FloorplanState): { x: number; y: number; w: number; h: number } | null => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let found = false;

    for (let r = 0; r < state.tiles.length; r++) {
        const row = state.tiles[r];

        if (!row) continue;

        for (let c = 0; c < row.length; c++) {
            const tile = row[c];

            if (!tile || tile.blocked) continue;

            const [x, y] = tileToScreen(r, c);
            const tileLeft = x - TILE_SIZE / 2;
            const tileRight = x + TILE_SIZE / 2;
            const tileTop = y;
            const tileBottom = y + TILE_SIZE / 2;

            if (tileLeft < minX) minX = tileLeft;
            if (tileRight > maxX) maxX = tileRight;
            if (tileTop < minY) minY = tileTop;
            if (tileBottom > maxY) maxY = tileBottom;
            found = true;
        }
    }

    if (!found) return null;

    return {
        x: minX - FIT_PADDING,
        y: minY - FIT_PADDING,
        w: maxX - minX + FIT_PADDING * 2,
        h: maxY - minY + FIT_PADDING * 2
    };
};

export const FloorplanCanvasSVG: FC<Props> = ({ state, dispatch, panMode, avatars }) => {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const [zoom, setZoom] = useState(1);
    const gridId = `floorplan-grid-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
    const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [flipped, setFlipped] = useState(false);
    const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const centeredRef = useRef(false);
    // The viewBox takes the aspect ratio of the rendered <svg>, so the drawing
    // fills the pane instead of being letterboxed inside it.
    const [aspect, setAspect] = useState<number | null>(null);

    useEffect(() => {
        const svg = svgRef.current;
        if (!svg) return;
        const measure = () => {
            const rect = svg.getBoundingClientRect();
            setAspect(rect.width > 0 && rect.height > 0 ? rect.height / rect.width : DEFAULT_ASPECT);
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(svg);
        return () => observer.disconnect();
    }, []);

    const roomBounds = useMemo(() => computeRoomBounds(state), [state.tiles]);

    const centerPanForRoom = useCallback((): { x: number; y: number } | null => {
        if (!roomBounds) return null;
        return {
            x: roomBounds.x + roomBounds.w / 2 - VIEWBOX_W / 2,
            y: roomBounds.y + roomBounds.h / 2 - VIEWBOX_H / 2
        };
    }, [roomBounds]);

    const fitToRoom = useCallback(() => {
        if (!roomBounds || aspect === null) return;
        const zoomFitX = VIEWBOX_W / roomBounds.w;
        const zoomFitY = (VIEWBOX_W * aspect) / roomBounds.h;
        const targetZoom = clampZoom(Math.min(zoomFitX, zoomFitY) * 0.95);
        const next = centerPanForRoom();
        if (!next) return;
        setZoom(targetZoom);
        setPan(next);
    }, [roomBounds, aspect, centerPanForRoom]);

    useEffect(() => {
        if (centeredRef.current) return;
        if (!roomBounds || aspect === null) return;
        centeredRef.current = true;
        fitToRoom();
    }, [roomBounds, fitToRoom]);

    const visW = VIEWBOX_W / zoom;
    const visH = visW * (aspect ?? DEFAULT_ASPECT);
    const baseX = (VIEWBOX_W - visW) / 2;
    const baseY = (VIEWBOX_H - visH) / 2;
    const viewX = baseX + pan.x;
    const viewY = baseY + pan.y;
    const viewBox = `${viewX} ${viewY} ${visW} ${visH}`;

    const projection = usePointerToTile(svgRef, { width: visW, height: visH, x: viewX, y: viewY });
    const tool = useTool(state, dispatch, projection);

    const rows = useMemo(
        () =>
            state.tiles.map((row, r) => {
                const cells = row.map((tile, c) => {
                    const isDoor = state.door.x === c && state.door.y === r && !tile.blocked;
                    const selected = state.selection.has(`${r},${c}`);
                    const south = state.tiles[r]?.[c + 1];
                    const west = state.tiles[r + 1]?.[c];
                    const southH = south && !south.blocked ? south.h : 0;
                    const westH = west && !west.blocked ? west.h : 0;
                    return <FloorplanTile key={`${r}-${c}`} row={r} col={c} tile={tile} selected={selected} isDoor={isDoor} southH={southH} westH={westH} />;
                });
                return <g key={`row-${r}`}>{cells}</g>;
            }),
        [state.tiles, state.door.x, state.door.y, state.selection]
    );

    const outOfBoundsOverlay = useMemo(() => {
        if (state.selection.size === 0) return null;
        const half = TILE_SIZE / 2;
        const quarter = TILE_SIZE / 4;
        const tilesRows = state.tiles.length;
        const tilesCols = state.tiles[0]?.length ?? 0;
        const out: ReactElement[] = [];
        for (const key of state.selection) {
            const [rStr, cStr] = key.split(',');
            const row = parseInt(rStr, 10);
            const col = parseInt(cStr, 10);
            if (row < tilesRows && col < tilesCols) continue;
            const [cx, cy] = tileToScreen(row, col);
            const points = `${cx},${cy - quarter} ${cx + half},${cy} ${cx},${cy + quarter} ${cx - half},${cy}`;
            out.push(<polygon key={`oob-${key}`} points={points} fill="rgba(250, 204, 21, 0.45)" stroke="#facc15" strokeWidth={1.5} strokeDasharray="3 2" />);
        }
        return out.length ? <g data-testid="selection-overlay">{out}</g> : null;
    }, [state.selection, state.tiles]);

    const zoomIn = useCallback(() => setZoom((z) => clampZoom(z + ZOOM_STEP)), []);
    const zoomOut = useCallback(() => setZoom((z) => clampZoom(z - ZOOM_STEP)), []);
    const resetView = useCallback(() => {
        fitToRoom();
    }, [fitToRoom]);

    const onWheel = useCallback((e: WheelEvent<SVGSVGElement>) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        setZoom((z) => clampZoom(z + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)));
    }, []);

    useEffect(() => {
        const onMove = (e: PointerEvent) => {
            const start = panStartRef.current;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            const rect = svgRef.current?.getBoundingClientRect();
            if (!rect) return;
            const scale = visW / rect.width;
            setPan({
                x: start.panX - dx * scale,
                y: start.panY - dy * scale
            });
        };
        const onUp = () => {
            panStartRef.current = null;
            setIsPanning(false);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
        };
    }, [visW]);

    const isPanGesture = (e: ReactPointerEvent): boolean => e.button === 1 || (e.button === 0 && e.shiftKey) || (e.button === 0 && Boolean(panMode));

    const cursorClass = isPanning ? ' is-panning' : panMode ? ' is-pan' : '';

    return (
        <div className="nitro-floorplan-editor__canvas">
            <svg
                ref={svgRef}
                viewBox={viewBox}
                style={flipped ? { transform: 'scaleX(-1)' } : undefined}
                className={`nitro-floorplan-editor__svg${cursorClass}`}
                onWheel={onWheel}
                onPointerDown={(e) => {
                    if (isPanGesture(e)) {
                        e.preventDefault();
                        panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
                        setIsPanning(true);
                        return;
                    }
                    tool.onPointerDown(e);
                }}
                onPointerMove={(e) => {
                    if (panStartRef.current) return;
                    tool.onPointerMove(e);
                }}
                onPointerUp={(e) => {
                    if (panStartRef.current) return;
                    tool.onPointerUp(e);
                }}
            >
                <defs>
                    <pattern id={gridId} data-testid="floor-grid" patternUnits="userSpaceOnUse" x={GRID_ORIGIN_X} y={GRID_ORIGIN_Y} width={GRID_W} height={GRID_H}>
                        <path d={GRID_CELL_PATH} fill="none" stroke="rgba(16, 24, 40, 0.14)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                    </pattern>
                </defs>
                <rect x={viewX} y={viewY} width={visW} height={visH} fill={`url(#${gridId})`} pointerEvents="none" />
                {rows}
                {outOfBoundsOverlay}
                {avatars && <FloorplanAvatarLayer avatars={avatars} tiles={state.tiles} />}
            </svg>
            <div className="nitro-floorplan-editor__zoom">
                <button
                    type="button"
                    data-testid="zoom-out"
                    title="Zoom out (Ctrl+wheel)"
                    className="nitro-floorplan-editor__zoom-button"
                    disabled={zoom <= ZOOM_MIN + 1e-3}
                    onClick={zoomOut}
                >
                    <FaSearchMinus />
                </button>
                <button type="button" data-testid="zoom-reset" title="Fit room to view" className="nitro-floorplan-editor__zoom-button nitro-floorplan-editor__zoom-value" onClick={resetView}>
                    {Math.round(zoom * 100)}%
                </button>
                <button
                    type="button"
                    data-testid="zoom-in"
                    title="Zoom in (Ctrl+wheel)"
                    className="nitro-floorplan-editor__zoom-button"
                    disabled={zoom >= ZOOM_MAX - 1e-3}
                    onClick={zoomIn}
                >
                    <FaSearchPlus />
                </button>
                <span className="nitro-floorplan-editor__divider" />
                <button
                    type="button"
                    data-testid="zoom-recenter"
                    title="Recenter on room (keep zoom)"
                    className="nitro-floorplan-editor__zoom-button"
                    disabled={!roomBounds}
                    onClick={() => {
                        const next = centerPanForRoom();
                        if (next) setPan(next);
                    }}
                >
                    <FaCrosshairs />
                </button>
                <button
                    type="button"
                    data-testid="zoom-flip"
                    data-active={flipped ? 'true' : 'false'}
                    title={flipped ? 'Original view' : 'View from the other side'}
                    className={`nitro-floorplan-editor__zoom-button${flipped ? ' is-active' : ''}`}
                    onClick={() => setFlipped((v) => !v)}
                >
                    <FaSyncAlt />
                </button>
            </div>
        </div>
    );
};
