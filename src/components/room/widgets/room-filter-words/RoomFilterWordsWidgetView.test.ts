import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('RoomFilterWordsWidgetView', () => {
    const source = read('src/components/room/widgets/room-filter-words/RoomFilterWordsWidgetView.tsx');

    it('draws the word filter with the flat vocabulary instead of Grid/Button/NitroInput', () => {
        expect(source).toContain('ui-flat ui-flat--forms nitro-room-filter');
        expect(source).toContain('ui-input-wrap__icon');
        expect(source).toContain('ui-row ui-row--click nitro-room-filter__item');
        expect(source).toContain('ui-pill ui-pill--accent');
        expect(source).toContain('ui-pill ui-pill--danger ui-pill--wide');
        expect(source).not.toMatch(/\b(Grid|Button|NitroInput|Column|Flex)\b/);
        expect(source).not.toContain('form-control');
    });

    it('adds on submit and only removes the selected word', () => {
        expect(source).toContain('<form className="nitro-room-filter__bar" onSubmit={addWord}>');
        expect(source).toContain('disabled={!selectedWord}');
        expect(source).toContain("setSelectedWord(selected ? '' : entry)");
    });

    it('lays the bar out as input + action and gives the list a fixed scrolling height', () => {
        const css = read('src/css/theme/FlatSmallWindows.css');

        expect(css).toMatch(/\.nitro-room-filter__bar \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto/);
        expect(css).toMatch(/\.nitro-room-filter__list \{[^}]*overflow-y: auto/);
    });
});
