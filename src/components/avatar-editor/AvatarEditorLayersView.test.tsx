import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvatarEditorLayersView } from './AvatarEditorLayersView';

const mocks = vi.hoisted(() => ({ moveLayer: vi.fn() }));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

vi.mock('../../hooks', () => ({
    AVATAR_EDITOR_MAX_LAYERS: 3,
    CanLayerSetType: () => true,
    useAvatarEditor: () => ({
        addLayer: vi.fn(),
        getActiveLayer: () => 1,
        layers: {
            lg: [
                { colors: [], partId: 285 },
                { colors: [], partId: 3328 }
            ]
        },
        moveLayer: mocks.moveLayer,
        removeLayer: vi.fn(),
        setActiveLayer: vi.fn()
    })
}));

vi.mock('./AvatarEditorIcon', () => ({ AvatarEditorIcon: () => null }));
vi.mock('./AvatarEditorLabels', () => ({ AvatarEditorText: (_key: string, fallback: string) => fallback, GetAvatarEditorLabel: () => 'Pantaloni' }));

const category = { colorItems: [], name: 'Pantaloni', partItems: [], setType: 'lg' } as any;

const rows = () => Array.from(document.querySelectorAll('.nitro-avatar-editor__layer'));
const buttonIn = (row: Element, label: string) => row.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;

describe('avatar editor layers', () => {
    it('lists the stack top-down: the layer drawn last is the first row', () => {
        render(<AvatarEditorLayersView category={category} />);

        expect(rows().map((row) => row.textContent)).toEqual([expect.stringContaining('#3328'), expect.stringContaining('#285')]);
        expect(rows()[0]).toHaveClass('is-active');
    });

    it('moves a row the way the arrow points, in the list and in the drawing order', () => {
        render(<AvatarEditorLayersView category={category} />);
        const [top, bottom] = rows();

        expect(buttonIn(top, 'Sposta sopra')).toBeDisabled();
        expect(buttonIn(bottom, 'Sposta sotto')).toBeDisabled();

        fireEvent.click(buttonIn(top, 'Sposta sotto'));
        expect(mocks.moveLayer).toHaveBeenLastCalledWith('lg', 1, 0);

        fireEvent.click(buttonIn(bottom, 'Sposta sopra'));
        expect(mocks.moveLayer).toHaveBeenLastCalledWith('lg', 0, 1);
    });
});
