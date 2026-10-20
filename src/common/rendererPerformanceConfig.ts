import { DprResolutionMode, DprScaleModeSetting } from '@olympus/renderer';

export const DEFAULT_RESOLUTION_MODE: DprResolutionMode = 'ceil';

export const DEFAULT_SCALE_MODE: DprScaleModeSetting = 'nearest';

const SCALE_MODES: readonly DprScaleModeSetting[] = ['nearest', 'linear', 'auto'];

const NAMED_MODES: readonly DprResolutionMode[] = ['ceil', 'device', 'floor'];

/**
 * `renderer.resolution` in renderer-config.json: 'ceil' (integer ratio: the room is
 * drawn at 1x inside its filter and blitted x2, pixel-perfect, but a 1.25 dpr screen
 * pays 2.5x the fill - 51 vs 60 fps on Iris Xe), 'device' (browser pixel ratio, what
 * Nitro V2 does; fractional ratios give uneven or soft pixels),
 * 'floor' (1x on laptops at 125-175%) or a fixed number between 0.5 and 4.
 */
export const parseResolutionMode = (raw: unknown): DprResolutionMode => {
    if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0.5 && raw <= 4 ? raw : DEFAULT_RESOLUTION_MODE;

    if (typeof raw !== 'string') return DEFAULT_RESOLUTION_MODE;

    const value = raw.trim().toLowerCase();

    if ((NAMED_MODES as string[]).includes(value)) return value as DprResolutionMode;

    const parsed = Number(value);

    return value !== '' && Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 4 ? parsed : DEFAULT_RESOLUTION_MODE;
};

/**
 * `renderer.scaleMode`. The room itself is drawn at 1x inside its adjustment
 * filter and then blitted to the canvas, so this mostly decides that upscale:
 * 'nearest' (uneven pixels at a fractional resolution), 'linear' (uniformly
 * soft) or 'auto' (nearest only when the canvas resolution is an integer).
 */
export const parseScaleMode = (raw: unknown): DprScaleModeSetting => {
    if (typeof raw !== 'string') return DEFAULT_SCALE_MODE;

    const value = raw.trim().toLowerCase();

    return (SCALE_MODES as string[]).includes(value) ? value as DprScaleModeSetting : DEFAULT_SCALE_MODE;
};

export const parseConfigBoolean = (raw: unknown, fallback: boolean): boolean => {
    if (typeof raw === 'boolean') return raw;

    if (typeof raw === 'string') {
        const value = raw.trim().toLowerCase();

        if (value === 'true' || value === '1') return true;
        if (value === 'false' || value === '0') return false;
    }

    return fallback;
};
