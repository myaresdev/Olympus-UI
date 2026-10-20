import { beforeEach, describe, expect, it } from 'vitest';
import { applyUiTheme, baseFor, DEFAULT_UI_THEME, inkFor, loadUiTheme, normalizeHex, resolveBase, saveUiTheme, tintFor, UI_THEME_STORAGE_KEY } from './uiTheme';

class MemoryStorage implements Storage {
    private map = new Map<string, string>();
    get length() {
        return this.map.size;
    }
    clear() {
        this.map.clear();
    }
    getItem(key: string) {
        return this.map.has(key) ? this.map.get(key) : null;
    }
    key(index: number) {
        return [...this.map.keys()][index] ?? null;
    }
    removeItem(key: string) {
        this.map.delete(key);
    }
    setItem(key: string, value: string) {
        this.map.set(key, value);
    }
}

describe('ui theme', () => {
    let storage: MemoryStorage;

    beforeEach(() => {
        storage = new MemoryStorage();
    });

    it('normalises 3- and 6-digit hex colours and rejects anything else', () => {
        expect(normalizeHex('#ABC')).toBe('#aabbcc');
        expect(normalizeHex(' #7C5CFF ')).toBe('#7c5cff');
        expect(normalizeHex('red')).toBeNull();
        expect(normalizeHex('#12345')).toBeNull();
        expect(normalizeHex('url(x)')).toBeNull();
        expect(normalizeHex(42)).toBeNull();
    });

    it('picks dark ink on light colours and white ink on dark ones', () => {
        expect(inkFor('#ffc638')).toBe('#101828');
        expect(inkFor('#ffffff')).toBe('#101828');
        expect(inkFor('#2f6feb')).toBe('#ffffff');
        expect(inkFor('#000000')).toBe('#ffffff');
    });

    it('tints a light interface with light colours and a dark one with dark colours', () => {
        expect(baseFor('#ffc638')).toBe('light');
        expect(baseFor('#fbcfe8')).toBe('light');
        expect(baseFor('#1b1b2f')).toBe('dark');
        expect(baseFor('#7c5cff')).toBe('dark');
        expect(resolveBase({ mode: 'light', color: '#000000' })).toBe('light');
        expect(resolveBase({ mode: 'dark', color: '#ffffff' })).toBe('dark');
    });

    it('tints so that every colour moves the surfaces the same distance from the base', () => {
        const lime = parseInt(tintFor('#00ff2a').tint, 10);
        const pale = parseInt(tintFor('#fbcfe8').tint, 10);
        const midLight = parseInt(tintFor('#2fb3a3').tint, 10);
        const midDark = parseInt(tintFor('#2a9d8f').tint, 10);
        const coral = parseInt(tintFor('#e76f51').tint, 10);
        const dusky = parseInt(tintFor('#3a5a8c').tint, 10);

        expect(lime).toBeGreaterThanOrEqual(30);
        expect(pale).toBeGreaterThan(lime);
        expect(midLight).toBeGreaterThanOrEqual(30);
        expect(midDark).toBeGreaterThanOrEqual(30);
        expect(dusky).toBeGreaterThan(coral);
        expect(tintFor('#2fb3a3').deep).toMatch(/^\d+%$/);
        expect(parseInt(tintFor('#fbcfe8').deep, 10)).toBeLessThanOrEqual(80);
    });

    it('falls back to the default on a missing or corrupt entry', () => {
        expect(loadUiTheme(storage)).toEqual(DEFAULT_UI_THEME);

        storage.setItem(UI_THEME_STORAGE_KEY, '{not json');
        expect(loadUiTheme(storage)).toEqual(DEFAULT_UI_THEME);

        storage.setItem(UI_THEME_STORAGE_KEY, JSON.stringify({ mode: 'neon', color: 'javascript:alert(1)' }));
        expect(loadUiTheme(storage)).toEqual(DEFAULT_UI_THEME);
    });

    it('round-trips through storage', () => {
        saveUiTheme({ mode: 'custom', color: '#12ab34' }, storage);

        expect(loadUiTheme(storage)).toEqual({ mode: 'custom', color: '#12ab34' });
    });

    it('writes the mode, the resolved base and the custom colour tokens on the root', () => {
        const root = document.createElement('html');

        applyUiTheme({ mode: 'custom', color: '#7c5cff' }, root);
        expect(root.dataset.uiTheme).toBe('custom');
        expect(root.dataset.uiBase).toBe('dark');
        expect(root.style.getPropertyValue('--ui-custom')).toBe('#7c5cff');
        expect(root.style.getPropertyValue('--ui-custom-ink')).toBe('#ffffff');
        expect(root.style.getPropertyValue('--ui-custom-tint')).toMatch(/^\d+%$/);

        applyUiTheme({ mode: 'light', color: '#7c5cff' }, root);
        expect(root.dataset.uiTheme).toBe('light');
        expect(root.dataset.uiBase).toBe('light');
        expect(root.style.getPropertyValue('--ui-custom')).toBe('');
        expect(root.style.getPropertyValue('--ui-custom-tint')).toBe('');
    });
});
