import { useSyncExternalStore } from 'react';

export type UiThemeMode = 'light' | 'dark' | 'custom';
export type UiThemeBase = 'light' | 'dark';

export interface UiTheme {
    mode: UiThemeMode;
    color: string;
}

export const UI_THEME_STORAGE_KEY = 'olympus-ui.ui.theme';
export const UI_THEME_MODES: UiThemeMode[] = ['light', 'dark', 'custom'];
export const DEFAULT_UI_THEME: UiTheme = { mode: 'light', color: '#7c5cff' };

const INK_DARK = '#101828';
const INK_LIGHT = '#ffffff';
const HEX_SHORT = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i;
const HEX_LONG = /^#[0-9a-f]{6}$/i;

export const normalizeHex = (input: unknown): string | null => {
    if (typeof input !== 'string') return null;

    const value = input.trim();

    if (HEX_LONG.test(value)) return value.toLowerCase();

    const short = HEX_SHORT.exec(value);

    if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();

    return null;
};

const channel = (hex: string, offset: number): number => {
    const linear = parseInt(hex.slice(offset, offset + 2), 16) / 255;

    return linear <= 0.03928 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
};

export const relativeLuminance = (hex: string): number => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

/** Text drawn on top of the custom colour: dark ink unless the colour is dark itself. */
export const inkFor = (hex: string): string => (relativeLuminance(hex) > 0.45 ? INK_DARK : INK_LIGHT);

/** A dark custom colour tints a dark interface, a light one a light interface. */
export const baseFor = (hex: string): UiThemeBase => (relativeLuminance(hex) >= 0.3 ? 'light' : 'dark');

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const BASE_RGB: Record<UiThemeBase, [number, number, number]> = { light: [255, 255, 255], dark: [27, 33, 48] };
const TINT_TRAVEL = 0.45;
const TINT_RANGE: Record<UiThemeBase, [number, number]> = { light: [18, 60], dark: [20, 55] };

const distanceToBase = (hex: string, base: UiThemeBase): number => {
    const rgb = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));

    return Math.hypot(...rgb.map((value, index) => (value - BASE_RGB[base][index]) / 255));
};

/**
 * How much of the custom colour goes into the surfaces, as a CSS percentage.
 * The mix always travels the same distance from the base (white or the dark
 * slate) towards the colour, so a saturated colour far from the base needs
 * little of itself and a pale or dusky one close to the base needs a lot:
 * either way the interface reads as coloured, not near-white or near-black.
 */
export const tintFor = (hex: string): { tint: string; deep: string } => {
    const base = baseFor(hex);
    const [min, max] = TINT_RANGE[base];
    const strength = clamp((TINT_TRAVEL / Math.max(distanceToBase(hex, base), 0.01)) * 100, min, max);

    return { tint: `${Math.round(strength)}%`, deep: `${Math.round(Math.min(strength * 1.4, 80))}%` };
};

export const resolveBase = (theme: UiTheme): UiThemeBase => {
    if (theme.mode === 'custom') return baseFor(theme.color);

    return theme.mode;
};

const sanitize = (raw: unknown): UiTheme => {
    const candidate = (raw && typeof raw === 'object' ? raw : {}) as Partial<UiTheme>;
    const mode = UI_THEME_MODES.includes(candidate.mode as UiThemeMode) ? (candidate.mode as UiThemeMode) : DEFAULT_UI_THEME.mode;
    const color = normalizeHex(candidate.color) || DEFAULT_UI_THEME.color;

    return { mode, color };
};

export const loadUiTheme = (storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage): UiTheme => {
    try {
        const stored = storage?.getItem(UI_THEME_STORAGE_KEY);

        if (stored) return sanitize(JSON.parse(stored));
    } catch {
        // corrupt entry: fall through to the default
    }

    return { ...DEFAULT_UI_THEME };
};

export const saveUiTheme = (theme: UiTheme, storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage): void => {
    try {
        storage?.setItem(UI_THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
        // storage full or disabled: the theme still applies for this session
    }
};

export const applyUiTheme = (theme: UiTheme, root: HTMLElement = document.documentElement): void => {
    root.dataset.uiTheme = theme.mode;
    root.dataset.uiBase = resolveBase(theme);

    if (theme.mode === 'custom') {
        const { tint, deep } = tintFor(theme.color);

        root.style.setProperty('--ui-custom', theme.color);
        root.style.setProperty('--ui-custom-ink', inkFor(theme.color));
        root.style.setProperty('--ui-custom-tint', tint);
        root.style.setProperty('--ui-custom-tint-deep', deep);
    } else {
        for (const token of ['--ui-custom', '--ui-custom-ink', '--ui-custom-tint', '--ui-custom-tint-deep']) root.style.removeProperty(token);
    }
};

let current: UiTheme = null;
const listeners = new Set<() => void>();

const getSnapshot = (): UiTheme => {
    if (!current) current = loadUiTheme();

    return current;
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
};

export const setUiTheme = (next: Partial<UiTheme>): UiTheme => {
    current = sanitize({ ...getSnapshot(), ...next });
    saveUiTheme(current);
    applyUiTheme(current);
    listeners.forEach((listener) => listener());

    return current;
};

/** Called once at boot, before React renders, so the first paint already has the stored theme. */
export const bootUiTheme = (): UiTheme => {
    applyUiTheme(getSnapshot());

    return current;
};

export const useUiTheme = (): [UiTheme, typeof setUiTheme] => [useSyncExternalStore(subscribe, getSnapshot, getSnapshot), setUiTheme];
