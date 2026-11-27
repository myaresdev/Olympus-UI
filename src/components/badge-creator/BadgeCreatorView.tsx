import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { localizeWithFallback } from '../../api';
import {
    CodedError,
    CustomBadgeRecord,
    createCustomBadge,
    deleteCustomBadge,
    ensureCustomBadgeTexts,
    fetchCustomBadges,
    refreshCustomBadgeTexts,
    setCustomBadgeText,
    updateCustomBadge
} from '../../api/badges';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useDevicePixelRatio, useNotification } from '../../hooks';

const t = localizeWithFallback;

/* The plugin sends its refusals already localized; anything else (a timeout, a canvas failure) is an internal English message. */
const errorText = (error: unknown, key: string, fallback: string): string => ((error as CodedError)?.code && (error as CodedError).message) || t(key, fallback);

const GRID_WIDTH = 40;
const GRID_HEIGHT = 40;
const PIXEL_DISPLAY_SIZE = 10;
const TRANSPARENT = 0;

const PALETTE: number[] = [
    0xff000000,
    0xff4f4f4f,
    0xff808080,
    0xffb0b0b0,
    0xffd8d8d8,
    0xffffffff,
    TRANSPARENT,
    0xff7b0000,
    0xffbf0000,
    0xffff0000,
    0xffff7777,
    0xffff7700,
    0xffffaa00,
    0xffffd700,
    0xffffeb3b,
    0xff003e1f,
    0xff006837,
    0xff00a653,
    0xff2bc93c,
    0xff00c8a0,
    0xff00bcff,
    0xff2962ff,
    0xff1a237e,
    0xff4a0072,
    0xff9c00b5,
    0xffe91e63,
    0xffff80ab,
    0xff5d2e1a,
    0xff8b5a2b,
    0xffc28e5e,
    0xfff1d7b6,
    0xffe8c3a0
];

const currencyName = (type: number): string => {
    if (type === -1) return t('badgecreator.currency.credits', 'crediti');
    if (type === 0) return t('badgecreator.currency.duckets', 'duckets');
    if (type === 5) return t('badgecreator.currency.diamonds', 'diamanti');
    return t('badgecreator.currency.other', 'valuta n. %type%', ['type'], [String(type)]);
};

type Tool = 'paint' | 'erase' | 'picker' | 'fill';

const floodFill = (grid: Uint32Array, w: number, h: number, startX: number, startY: number, replacement: number): Uint32Array => {
    if (startX < 0 || startY < 0 || startX >= w || startY >= h) return grid;
    const startIdx = startY * w + startX;
    const target = grid[startIdx];
    if (target === replacement) return grid;

    const next = new Uint32Array(grid.length);
    next.set(grid);

    const stack: number[] = [startIdx];
    while (stack.length) {
        const idx = stack.pop();
        if (next[idx] !== target) continue;
        next[idx] = replacement;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0) stack.push(idx - 1);
        if (x < w - 1) stack.push(idx + 1);
        if (y > 0) stack.push(idx - w);
        if (y < h - 1) stack.push(idx + w);
    }
    return next;
};

const argbToCss = (argb: number): string => {
    if (argb === TRANSPARENT) return 'transparent';
    const a = ((argb >>> 24) & 0xff) / 255;
    const r = (argb >>> 16) & 0xff;
    const g = (argb >>> 8) & 0xff;
    const b = argb & 0xff;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
};

const argbToHex = (argb: number): string => {
    if (argb === TRANSPARENT) return '#000000';
    const r = (argb >>> 16) & 0xff;
    const g = (argb >>> 8) & 0xff;
    const b = argb & 0xff;
    return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
};

const hexToArgb = (hex: string): number => {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!match) return 0xff000000;
    return (0xff000000 | parseInt(match[1], 16)) >>> 0;
};

const emptyGrid = (): Uint32Array => new Uint32Array(GRID_WIDTH * GRID_HEIGHT);

const cloneGrid = (src: Uint32Array): Uint32Array => {
    const copy = new Uint32Array(src.length);
    copy.set(src);
    return copy;
};

const gridToPngBase64 = async (grid: Uint32Array): Promise<{ b64: string; bytes: number }> => {
    const canvas = document.createElement('canvas');
    canvas.width = GRID_WIDTH;
    canvas.height = GRID_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported.');

    const image = ctx.createImageData(GRID_WIDTH, GRID_HEIGHT);
    for (let i = 0; i < grid.length; i++) {
        const argb = grid[i];
        const o = i * 4;
        image.data[o] = (argb >>> 16) & 0xff;
        image.data[o + 1] = (argb >>> 8) & 0xff;
        image.data[o + 2] = argb & 0xff;
        image.data[o + 3] = (argb >>> 24) & 0xff;
    }
    ctx.putImageData(image, 0, 0);

    const blob: Blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed.'))), 'image/png'));
    const arrayBuffer = await blob.arrayBuffer();
    const bytes = arrayBuffer.byteLength;
    let binary = '';
    const u8 = new Uint8Array(arrayBuffer);
    for (let i = 0; i < u8.length; i++) binary += String.fromCharCode(u8[i]);
    return { b64: window.btoa(binary), bytes };
};

const loadGridFromUrl = (url: string): Promise<Uint32Array> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = GRID_WIDTH;
                canvas.height = GRID_HEIGHT;
                const ctx = canvas.getContext('2d');
                if (!ctx) return reject(new Error('Canvas not supported.'));
                ctx.clearRect(0, 0, GRID_WIDTH, GRID_HEIGHT);
                ctx.drawImage(image, 0, 0, GRID_WIDTH, GRID_HEIGHT);
                const data = ctx.getImageData(0, 0, GRID_WIDTH, GRID_HEIGHT).data;
                const grid = emptyGrid();
                for (let i = 0; i < grid.length; i++) {
                    const o = i * 4;
                    const a = data[o + 3];
                    if (a === 0) {
                        grid[i] = 0;
                        continue;
                    }
                    grid[i] = ((a & 0xff) << 24) | ((data[o] & 0xff) << 16) | ((data[o + 1] & 0xff) << 8) | (data[o + 2] & 0xff);
                }
                resolve(grid);
            } catch (err) {
                reject(err);
            }
        };
        image.onerror = () => reject(new Error('Could not load badge image (CORS?).'));
        image.src = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
    });

export const BadgeCreatorView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [grid, setGrid] = useState<Uint32Array>(() => emptyGrid());
    const [selectedColor, setSelectedColor] = useState<number>(PALETTE[0]);
    const [tool, setTool] = useState<Tool>('paint');
    const [showGrid, setShowGrid] = useState(true);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [editingBadgeId, setEditingBadgeId] = useState<string | null>(null);
    const [badges, setBadges] = useState<CustomBadgeRecord[] | null>(null);
    const [pendingEditBadgeId, setPendingEditBadgeId] = useState<string | null>(null);
    const [maxBadges, setMaxBadges] = useState(5);
    const [maxBytes, setMaxBytes] = useState(40960);
    const [priceBadge, setPriceBadge] = useState(0);
    const [currencyType, setCurrencyType] = useState(-1);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const { showConfirm } = useNotification();

    const refreshRequestRef = useRef(0);

    const refresh = useCallback(async () => {
        // A window closed meanwhile, or a newer request: only the list asked last may land.
        const request = ++refreshRequestRef.current;

        try {
            const data = await fetchCustomBadges();
            if (request !== refreshRequestRef.current) return;
            setBadges(data.badges ?? []);
            if (typeof data.max === 'number') setMaxBadges(data.max);
            if (typeof data.maxBadgeSizeBytes === 'number') setMaxBytes(data.maxBadgeSizeBytes);
            if (typeof data.priceBadge === 'number') setPriceBadge(data.priceBadge);
            if (typeof data.currencyType === 'number') setCurrencyType(data.currencyType);
        } catch (err) {
            if (request !== refreshRequestRef.current) return;
            setBadges([]);
            setError(errorText(err, 'badgecreator.error.list', 'Impossibile caricare i distintivi.'));
        }
    }, []);

    useEffect(() => {
        const tracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;
                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((v) => !v);
                        return;
                    case 'edit':
                        if (!parts[2]) return;
                        setPendingEditBadgeId(parts[2]);
                        setIsVisible(true);
                        return;
                }
            },
            eventUrlPrefix: 'badge-creator/'
        };
        AddLinkEventTracker(tracker);
        return () => RemoveLinkEventTracker(tracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        refresh();
        ensureCustomBadgeTexts();

        return () => {
            refreshRequestRef.current++;
        };
    }, [isVisible, refresh]);

    const editRequestRef = useRef(0);

    const resetEditor = useCallback(() => {
        editRequestRef.current++;
        setGrid(emptyGrid());
        setName('');
        setDescription('');
        setEditingBadgeId(null);
        setError(null);
    }, []);

    const startEdit = useCallback(async (badge: CustomBadgeRecord) => {
        // Two edits in a row: only the image asked last may land on the grid.
        const request = ++editRequestRef.current;

        setError(null);
        setEditingBadgeId(badge.badgeId);
        setName(badge.name || '');
        setDescription(badge.description || '');
        try {
            const loaded = await loadGridFromUrl(badge.url);
            if (request !== editRequestRef.current) return;
            setGrid(loaded);
        } catch (err) {
            if (request !== editRequestRef.current) return;
            setError(errorText(err, 'badgecreator.error.load', 'Impossibile caricare il distintivo.'));
            setGrid(emptyGrid());
        }
    }, []);

    useEffect(() => {
        if (!pendingEditBadgeId || !badges) return;
        const target = badges.find((b) => b.badgeId === pendingEditBadgeId);
        if (!target) return;
        setPendingEditBadgeId(null);
        startEdit(target);
    }, [pendingEditBadgeId, badges, startEdit]);

    const paintAt = useCallback(
        (x: number, y: number, isClick: boolean) => {
            if (x < 0 || y < 0 || x >= GRID_WIDTH || y >= GRID_HEIGHT) return;
            const idx = y * GRID_WIDTH + x;

            if (tool === 'picker') {
                const cell = grid[idx];
                if (cell !== TRANSPARENT) setSelectedColor(cell);
                setTool('paint');
                return;
            }

            if (tool === 'fill') {
                if (!isClick) return;
                setGrid(floodFill(grid, GRID_WIDTH, GRID_HEIGHT, x, y, selectedColor));
                return;
            }

            const value = tool === 'erase' ? TRANSPARENT : selectedColor;
            if (grid[idx] === value) return;
            const next = cloneGrid(grid);
            next[idx] = value;
            setGrid(next);
        },
        [grid, selectedColor, tool]
    );

    const isDraggingRef = useRef(false);
    const colorInputRef = useRef<HTMLInputElement>(null);
    const mainCanvasRef = useRef<HTMLCanvasElement>(null);
    const previewCanvasRef = useRef<HTMLCanvasElement>(null);

    const devicePixelRatio = useDevicePixelRatio();
    /* One grid cell must cover a whole number of device pixels: at dpr 1.25 a 10 css px cell
       is 12.5 device px and every other cell edge lands between two pixels and gets smeared. */
    const cellDevicePx = Math.max(1, Math.round(PIXEL_DISPLAY_SIZE * devicePixelRatio));
    const cellCssPx = cellDevicePx / devicePixelRatio;
    const boardCssWidth = GRID_WIDTH * cellCssPx;
    const boardCssHeight = GRID_HEIGHT * cellCssPx;

    useEffect(() => {
        const preview = previewCanvasRef.current;
        const previewCtx = preview?.getContext('2d');
        if (previewCtx) {
            const image = previewCtx.createImageData(GRID_WIDTH, GRID_HEIGHT);
            const buffer = image.data;
            for (let i = 0; i < grid.length; i++) {
                const v = grid[i];
                const o = i * 4;
                buffer[o] = (v >>> 16) & 0xff;
                buffer[o + 1] = (v >>> 8) & 0xff;
                buffer[o + 2] = v & 0xff;
                buffer[o + 3] = (v >>> 24) & 0xff;
            }
            previewCtx.putImageData(image, 0, 0);
        }

        const main = mainCanvasRef.current;
        const ctx = main?.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, main.width, main.height);
        for (let i = 0; i < grid.length; i++) {
            const v = grid[i];
            const alpha = (v >>> 24) & 0xff;
            if (!alpha) continue;
            ctx.fillStyle = `rgba(${(v >>> 16) & 0xff}, ${(v >>> 8) & 0xff}, ${v & 0xff}, ${alpha / 255})`;
            ctx.fillRect((i % GRID_WIDTH) * cellDevicePx, Math.floor(i / GRID_WIDTH) * cellDevicePx, cellDevicePx, cellDevicePx);
        }
    }, [grid, isVisible, cellDevicePx]);

    const openColorPicker = useCallback(() => {
        const input = colorInputRef.current;
        if (!input) return;
        input.value = argbToHex(selectedColor);
        input.click();
    }, [selectedColor]);

    const handleColorPicked = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
        setSelectedColor(hexToArgb(event.target.value));
        setTool('paint');
    }, []);

    const cellFromEvent = useCallback((event: ReactMouseEvent<HTMLDivElement>): { x: number; y: number } => {
        const rect = event.currentTarget.getBoundingClientRect();
        const x = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_WIDTH);
        const y = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_HEIGHT);
        return { x, y };
    }, []);

    const handleMouseDown = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>) => {
            if (event.button !== 0) return;
            event.preventDefault();
            isDraggingRef.current = true;
            const { x, y } = cellFromEvent(event);
            paintAt(x, y, true);
        },
        [cellFromEvent, paintAt]
    );

    const handleMouseMove = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>) => {
            if (!isDraggingRef.current) return;
            const { x, y } = cellFromEvent(event);
            paintAt(x, y, false);
        },
        [cellFromEvent, paintAt]
    );

    useEffect(() => {
        const stopDrag = () => {
            isDraggingRef.current = false;
        };
        window.addEventListener('mouseup', stopDrag);
        return () => window.removeEventListener('mouseup', stopDrag);
    }, []);

    const clearCanvas = useCallback(() => setGrid(emptyGrid()), []);

    const isEmpty = useMemo(() => {
        for (let i = 0; i < grid.length; i++) if (grid[i] !== 0) return false;
        return true;
    }, [grid]);

    const canCreateMore = (badges?.length ?? 0) < maxBadges;

    const handleSave = useCallback(async () => {
        if (submitting) return;
        if (isEmpty) {
            setError(t('badgecreator.error.empty', 'Disegna qualcosa prima di salvare.'));
            return;
        }
        if (!editingBadgeId && !canCreateMore) {
            setError(t('badgecreator.error.limit', 'Hai già %max% distintivi personalizzati.', ['max'], [String(maxBadges)]));
            return;
        }

        setSubmitting(true);
        setError(null);
        try {
            const { b64, bytes } = await gridToPngBase64(grid);
            if (bytes > maxBytes) {
                setError(t('badgecreator.error.too_large', 'Immagine troppo grande (%bytes% / %max% byte).', ['bytes', 'max'], [String(bytes), String(maxBytes)]));
                return;
            }
            const body = { name: name.trim(), description: description.trim(), image: b64 };
            const saved = editingBadgeId ? await updateCustomBadge(editingBadgeId, body) : await createCustomBadge(body);
            if (saved && saved.badgeId) setCustomBadgeText(saved.badgeId, saved.name, saved.description);
            await refresh();
            refreshCustomBadgeTexts();
            resetEditor();
        } catch (err) {
            setError(errorText(err, 'badgecreator.error.save', 'Impossibile salvare il distintivo.'));
        } finally {
            setSubmitting(false);
        }
    }, [submitting, isEmpty, editingBadgeId, canCreateMore, maxBadges, grid, maxBytes, name, description, refresh, resetEditor]);

    const handleDelete = useCallback(
        (badge: CustomBadgeRecord) => {
            showConfirm(
                t('badgecreator.delete.confirm', 'Eliminare «%name%»?', ['name'], [badge.name || badge.badgeId]),
                async () => {
                    try {
                        await deleteCustomBadge(badge.badgeId);
                        if (editingBadgeId === badge.badgeId) resetEditor();
                        await refresh();
                        refreshCustomBadgeTexts();
                    } catch (err) {
                        setError(errorText(err, 'badgecreator.error.delete', 'Impossibile eliminare il distintivo.'));
                    }
                },
                null,
                null,
                null,
                t('badgecreator.delete.title', 'Elimina distintivo')
            );
        },
        [showConfirm, editingBadgeId, refresh, resetEditor]
    );

    if (!isVisible) return null;

    const toolPill = (id: Tool, label: string) => (
        <button type="button" className={`ui-pill ui-pill--sm${tool === id ? ' ui-pill--accent is-active' : ''}`} onClick={() => setTool(id)}>
            {label}
        </button>
    );

    const saveLabel = submitting
        ? t('badgecreator.saving', 'Salvataggio…')
        : editingBadgeId
          ? t('badgecreator.save.edit', 'Salva modifiche')
          : priceBadge > 0
            ? t(
                  'badgecreator.save.create.priced',
                  'Crea distintivo (%price% %currency%)',
                  ['price', 'currency'],
                  [String(priceBadge), currencyName(currencyType)]
              )
            : t('badgecreator.save.create', 'Crea distintivo');

    const swatchBackground = (color: number) => (color === TRANSPARENT ? 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 8px 8px' : argbToCss(color));

    return (
        <NitroCardView className="nitro-badge-creator ui-flat w-[700px]" isResizable={false} theme="primary-slim" uniqueKey="badge-creator">
            <NitroCardHeaderView headerText={t('badgecreator.title', 'Crea distintivo')} onCloseClick={() => setIsVisible(false)} />
            <NitroCardContentView>
                <div className="nitro-badge-creator__main">
                    <div className="nitro-badge-creator__board">
                        <div className="ui-pane nitro-badge-creator__canvas-pane">
                            <div
                                className={`nitro-badge-creator__canvas${showGrid ? ' is-gridded' : ''}`}
                                style={{
                                    width: boardCssWidth,
                                    height: boardCssHeight,
                                    backgroundSize: `${cellCssPx}px ${cellCssPx}px`,
                                    cursor: tool === 'erase' ? 'cell' : 'crosshair'
                                }}
                                onMouseDown={handleMouseDown}
                                onMouseMove={handleMouseMove}
                            >
                                <canvas
                                    ref={mainCanvasRef}
                                    width={GRID_WIDTH * cellDevicePx}
                                    height={GRID_HEIGHT * cellDevicePx}
                                    style={{ width: boardCssWidth, height: boardCssHeight }}
                                />
                            </div>
                        </div>
                        <div className="ui-pill-row nitro-badge-creator__tools">
                            {toolPill('paint', t('badgecreator.tool.paint', 'Pennello'))}
                            {toolPill('fill', t('badgecreator.tool.fill', 'Riempi'))}
                            {toolPill('erase', t('badgecreator.tool.erase', 'Gomma'))}
                            {toolPill('picker', t('badgecreator.tool.picker', 'Contagocce'))}
                            <button type="button" className="ui-pill ui-pill--sm" onClick={() => setShowGrid((g) => !g)}>
                                {showGrid ? t('badgecreator.tool.gridoff', 'Nascondi griglia') : t('badgecreator.tool.gridon', 'Mostra griglia')}
                            </button>
                            <button type="button" className="ui-pill ui-pill--sm ui-pill--danger" onClick={clearCanvas}>
                                {t('badgecreator.tool.clear', 'Pulisci')}
                            </button>
                        </div>
                    </div>
                    <div className="nitro-badge-creator__side">
                        <div className="ui-pane">
                            <div className="ui-inline ui-inline--between">
                                <div className="ui-pane__title">{t('badgecreator.palette', 'Tavolozza')}</div>
                                <div className="nitro-badge-creator__preview" title={t('badgecreator.preview', 'Anteprima')}>
                                    <canvas ref={previewCanvasRef} width={GRID_WIDTH} height={GRID_HEIGHT} />
                                </div>
                            </div>
                            <div className="ui-swatch-row nitro-badge-creator__palette">
                                {PALETTE.map((color, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        className={`ui-swatch${color === selectedColor ? ' is-active' : ''}`}
                                        title={color === TRANSPARENT ? t('badgecreator.color.transparent', 'Trasparente') : argbToHex(color).toUpperCase()}
                                        style={{ background: swatchBackground(color) }}
                                        onClick={() => {
                                            setSelectedColor(color);
                                            setTool('paint');
                                        }}
                                    />
                                ))}
                            </div>
                            <div className="ui-inline nitro-badge-creator__current">
                                <button
                                    type="button"
                                    className="ui-swatch nitro-badge-creator__current-swatch"
                                    title={argbToHex(selectedColor).toUpperCase()}
                                    style={{ background: swatchBackground(selectedColor) }}
                                    onClick={openColorPicker}
                                />
                                <span className="ui-note ui-inline__grow">{argbToHex(selectedColor).toUpperCase()}</span>
                                <button type="button" className="ui-pill ui-pill--sm" onClick={openColorPicker}>
                                    {t('badgecreator.color.custom', 'Altro colore')}
                                </button>
                                <input ref={colorInputRef} type="color" className="nitro-badge-creator__color-input" onChange={handleColorPicked} />
                            </div>
                        </div>
                        <label className="ui-field">
                            <span className="ui-field__label">{t('badgecreator.name', 'Nome')}</span>
                            <input
                                className="ui-input"
                                maxLength={64}
                                value={name}
                                placeholder={t('badgecreator.name.placeholder', 'Il mio distintivo')}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </label>
                        <label className="ui-field">
                            <span className="ui-field__label">{t('badgecreator.description', 'Descrizione')}</span>
                            <input className="ui-input" maxLength={255} value={description} onChange={(e) => setDescription(e.target.value)} />
                        </label>
                        {error && <div className="ui-alert ui-alert--error">{error}</div>}
                        {!editingBadgeId && priceBadge > 0 && (
                            <p className="ui-note">
                                {t('badgecreator.price', 'Costo: %price% %currency%', ['price', 'currency'], [String(priceBadge), currencyName(currencyType)])}
                            </p>
                        )}
                        <div className="ui-actions">
                            {editingBadgeId && (
                                <button type="button" className="ui-pill" onClick={resetEditor}>
                                    {t('generic.cancel', 'Annulla')}
                                </button>
                            )}
                            <button type="button" className="ui-pill ui-pill--accent" disabled={submitting} onClick={handleSave}>
                                {saveLabel}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="ui-pane nitro-badge-creator__list">
                    <div className="ui-pane__title">
                        {t('badgecreator.list.title', 'I tuoi distintivi (%count%/%max%)', ['count', 'max'], [String(badges?.length ?? 0), String(maxBadges)])}
                    </div>
                    {badges === null && <p className="ui-note">{t('badgecreator.list.loading', 'Caricamento…')}</p>}
                    {badges !== null && !badges.length && <p className="ui-note">{t('badgecreator.list.empty', 'Non hai ancora creato nessun distintivo.')}</p>}
                    {badges !== null &&
                        badges.map((badge) => (
                            <div key={badge.badgeId} className="ui-row">
                                <img
                                    className="nitro-badge-creator__thumb"
                                    src={badge.url}
                                    alt={badge.name || badge.badgeId}
                                    width={GRID_WIDTH}
                                    height={GRID_HEIGHT}
                                />
                                <div className="ui-row__copy">
                                    <div className="ui-row__title truncate">{badge.name || badge.badgeId}</div>
                                    {badge.description && <div className="ui-row__desc truncate">{badge.description}</div>}
                                </div>
                                <button type="button" className="ui-pill ui-pill--sm" onClick={() => startEdit(badge)}>
                                    {t('generic.edit', 'Modifica')}
                                </button>
                                <button type="button" className="ui-pill ui-pill--sm ui-pill--danger" onClick={() => handleDelete(badge)}>
                                    {t('generic.delete', 'Elimina')}
                                </button>
                            </div>
                        ))}
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
