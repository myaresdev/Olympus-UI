import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HabbiconHubView } from './HabbiconHubView';

vi.mock('../../../../api', () => ({
    habbiconSpriteStyle: () => ({}),
    localizeHabbiconName: (item: { nameKey: string }) => item.nameKey,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));
vi.mock('../../../../assets/images/habbicons', () => ({ HabbiconFavorite: 'fav.png', HabbiconsLogo: 'logo.png' }));
vi.mock('../../../../common', () => ({
    DraggableWindowPosition: { CENTER: 'center' },
    NitroCardContentView: ({ children }: { children: any }) => <div>{children}</div>,
    NitroCardHeaderView: ({ children, onCloseClick }: { children: any; onCloseClick: () => void }) => (
        <div>
            {children}
            <button className="close-stub" type="button" onClick={onCloseClick} />
        </div>
    ),
    NitroCardView: ({ children, className }: { children: any; className: string }) => <div className={className}>{children}</div>
}));

const entry = (id: number, nameKey: string) => ({ id, x: 0, y: 0, width: 42, height: 42, dir: -1, name: nameKey, nameKey, category: nameKey.split('_')[0] });
const SETS = [
    { id: 'duck', title: 'Anatricons', description: 'Quack!', entries: [entry(28, 'duck_duck'), entry(29, 'duck_happy')] },
    { id: 'frank', title: 'Frankicons', description: '', entries: [entry(60, 'frank_wave')] }
];

const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const all = (selector: string) => [...document.querySelectorAll(selector)] as HTMLElement[];
const tab = (label: string) => all('.habbicon-hub-window__tabs [role="tab"]').find((button) => button.textContent === label);
const tile = (name: string) => q(`.habbicon-tile[title="${name}"]`);

const show = (favoriteIds: number[] = []) => {
    const props = { onClose: vi.fn(), onToggleFavorite: vi.fn() };

    render(<HabbiconHubView baseUrl="/habbicons/default/" favoriteIds={favoriteIds} sets={SETS} {...props} />);

    return props;
};

afterEach(cleanup);

describe('habbicon Collection window', () => {
    it('is a flat brand window with the three pill tabs and the totals', () => {
        const { onClose } = show();

        expect(q('.habbicon-hub-window')).toHaveClass('ui-flat', 'ui-flat--brand');
        expect(q('.ui-brand__title').textContent).toBe('Collezione Habbicons');
        expect(all('.habbicon-hub-window__tabs [role="tab"]').map((button) => button.textContent)).toEqual(['Tutti i set', 'Posseduti', 'Preferiti']);
        expect(tab('Tutti i set')).toHaveClass('ui-pill', 'is-active');
        expect(all('.habbicon-hub-window__stat strong').map((node) => node.textContent)).toEqual(['3', '2']);

        fireEvent.click(q('.close-stub'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('lists the sets in the rail and shows the chosen one', () => {
        show();

        expect(all('.habbicon-hub-window__rail .ui-row__title').map((node) => node.textContent)).toEqual(['Anatricons', 'Frankicons']);
        expect(q('.habbicon-hub-window__rail .ui-row.is-active .ui-row__title').textContent).toBe('Anatricons');
        expect(q('.habbicon-hub-window__page .ui-note').textContent).toBe('Quack!');
        expect(all('.habbicon-hub-window__page .habbicon-tile')).toHaveLength(2);

        fireEvent.click(all('.habbicon-hub-window__rail .ui-row')[1]);

        expect(q('.habbicon-hub-window__page .ui-pane__title').textContent).toBe('Frankicons');
        expect(all('.habbicon-hub-window__page .habbicon-tile').map((node) => node.title)).toEqual(['frank_wave']);
    });

    it('names the clicked habbicon and adds it to the favourites', () => {
        const { onToggleFavorite } = show();

        fireEvent.click(tile('duck_happy'));

        expect(tile('duck_happy')).toHaveClass('is-active');
        expect(q('.habbicon-hub-window__popup strong').textContent).toBe('duck_happy');
        expect(q('.habbicon-hub-window__popup .ui-pill').textContent).toBe('Aggiungi ai preferiti');

        fireEvent.click(q('.habbicon-hub-window__popup .ui-pill'));
        expect(onToggleFavorite).toHaveBeenCalledWith(29);

        fireEvent.mouseDown(document.body);
        expect(q('.habbicon-hub-window__popup')).toBeNull();
    });

    it('marks a favourite on its tile and offers to remove it', () => {
        show([29]);

        expect(tile('duck_happy').querySelector('.habbicon-tile__fav')).not.toBeNull();
        expect(tile('duck_duck').querySelector('.habbicon-tile__fav')).toBeNull();

        fireEvent.click(tile('duck_happy'));
        expect(q('.habbicon-hub-window__popup .ui-pill')).toHaveClass('ui-pill--danger');
        expect(q('.habbicon-hub-window__popup .ui-pill').textContent).toBe('Rimuovi dai preferiti');
    });

    it('groups every owned habbicon by set and opens the popup for any of them', () => {
        show();
        fireEvent.click(tab('Posseduti'));

        expect(all('.habbicon-hub-window__tray .ui-eyebrow').map((node) => node.textContent)).toEqual(['Anatricons', 'Frankicons']);
        expect(all('.habbicon-hub-window__tray .habbicon-tile')).toHaveLength(3);

        fireEvent.click(tile('frank_wave'));
        expect(q('.habbicon-hub-window__popup strong').textContent).toBe('frank_wave');
    });

    it('shows only the favourites in their tab', () => {
        show([60]);
        fireEvent.click(tab('Preferiti'));

        expect(q('.habbicon-hub-window__tray .ui-pane__title').textContent).toBe('Preferiti');
        expect(all('.habbicon-hub-window__tray .habbicon-tile').map((node) => node.title)).toEqual(['frank_wave']);
    });
});
