import { describe, expect, it } from 'vitest';
import { effectDisplayName, fillPlaceholders, filterPickerItems, handItemsFromTextKeys } from './avatarPicker.helpers';

describe('hand items from the text table', () => {
    const texts: Record<string, string> = {
        handitem0: 'Nessuno',
        handitem1: 'Tè Verde',
        handitem2: 'Succo di Frutta',
        handitem27: 'Rosa',
        handitem1128: 'Cellulare',
        'handitem.other': 'x',
        handitem12abc: 'x',
        'widget.chatbubble.handitem': '%username% ti ha dato: %handitem%'
    };
    const getValue = (key: string) => texts[key] ?? key;

    it('keeps only numeric handitem<N> keys, sorted, without the empty hand', () => {
        const items = handItemsFromTextKeys(Object.keys(texts).reverse(), getValue);

        expect(items.map((item) => item.id)).toEqual([1, 2, 27, 1128]);
        expect(items[0].name).toBe('Tè Verde');
    });

    it('falls back to the number when the text is missing or is the key itself', () => {
        const items = handItemsFromTextKeys(['handitem5', 'handitem6'], (key) => (key === 'handitem5' ? key : ''));

        expect(items.map((item) => item.name)).toEqual(['#5', '#6']);
    });
});

describe('effect display name', () => {
    it('prefers the fx_<id> text and falls back to the library name', () => {
        const getValue = (key: string) => (key === 'fx_1' ? 'Occhio di bue' : '');

        expect(effectDisplayName(1, 'spotlight', getValue)).toBe('Occhio di bue');
        expect(effectDisplayName(2, 'ufo', getValue)).toBe('ufo');
        expect(effectDisplayName(3, 'fire', (key) => key)).toBe('fire');
    });
});

describe('picker search', () => {
    const items = [
        { id: 1, name: 'Tè Verde' },
        { id: 12, name: 'Caffè' },
        { id: 120, name: 'Latte' }
    ];

    it('matches the name or the number, with or without #', () => {
        expect(filterPickerItems(items, 'verde').map((item) => item.id)).toEqual([1]);
        expect(filterPickerItems(items, '12').map((item) => item.id)).toEqual([12, 120]);
        expect(filterPickerItems(items, '#120').map((item) => item.id)).toEqual([120]);
        expect(filterPickerItems(items, '  ')).toBe(items);
    });
});

describe('fallback placeholders', () => {
    it('fills every %name% the fallback text carries', () => {
        expect(fillPlaceholders('%shown% di %total%', { shown: 3, total: 302 })).toBe('3 di 302');
        expect(fillPlaceholders('302 oggetti', { count: 302 })).toBe('302 oggetti');
    });
});
