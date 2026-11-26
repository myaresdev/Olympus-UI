import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatInputEmojiSelectorView } from './ChatInputEmojiSelectorView';

const entry = (id: number, nameKey: string) => ({ id, x: 0, y: 0, width: 42, height: 42, dir: -1, name: nameKey, nameKey, category: nameKey.split('_')[0] });
const DUCKS = [entry(28, 'duck_duck'), entry(29, 'duck_happy')];
const FRANKS = [entry(60, 'frank_wave')];

const mocks = vi.hoisted(() => ({
    brand: (text: string) => text,
    catalog: null as any,
    nameOf: (item: { nameKey: string }) => ({ duck_duck: 'Anatroccolo', duck_happy: 'Anatroccolo Felice', frank_wave: 'Frank Saluta' })[item.nameKey],
    preload: vi.fn(async () => {}),
    sendMessage: vi.fn(),
    trackers: [] as { eventUrlPrefix: string; linkReceived: (url: string) => void }[]
}));

vi.mock('@olympus/renderer', () => {
    class UseHabbiconComposer {
        public habbiconId: number;
        constructor(habbiconId: number) {
            this.habbiconId = habbiconId;
        }
    }

    return {
        AddLinkEventTracker: (tracker: (typeof mocks.trackers)[number]) => mocks.trackers.push(tracker),
        HabbiconAssetManager: { getInstance: () => ({ preload: mocks.preload }) },
        RemoveLinkEventTracker: (tracker: (typeof mocks.trackers)[number]) => mocks.trackers.splice(mocks.trackers.indexOf(tracker), 1),
        UseHabbiconComposer
    };
});
// The sections come from the real helper, which reads these two localizers.
vi.mock('../../../../api/habbicons/habbiconCatalog', () => ({ localizeHabbiconName: mocks.nameOf }));
vi.mock('../../../../api/utils/localizeWithFallback', () => ({ localizeWithFallback: (_key: string, fallback: string) => fallback }));
vi.mock('../../../../api', async () => {
    const { buildHabbiconSections } = await vi.importActual<typeof import('../../../../api/habbicons/habbiconSections')>(
        '../../../../api/habbicons/habbiconSections'
    );

    return {
        BrandText: (text: string) => mocks.brand(text),
        buildHabbiconSections,
        habbiconSpriteStyle: () => ({}),
        localizeHabbiconName: mocks.nameOf,
        localizeWithFallback: (_key: string, fallback: string) => fallback,
        SendMessageComposer: mocks.sendMessage,
        useHabbiconCatalog: () => mocks.catalog
    };
});
vi.mock('../../../../common/LazyEmojiPicker', () => ({
    LazyEmojiPicker: ({ onEmojiSelect }: { onEmojiSelect: (emoji: { native: string }) => void }) => (
        <button className="emoji-picker-stub" type="button" onClick={() => onEmojiSelect({ native: '😀' })} />
    )
}));
vi.mock('./ChatInputBubbleTail', () => ({ ChatInputBubbleTail: () => null }));
vi.mock('./HabbiconHubView', () => ({ HabbiconHubView: () => <div className="hub-stub" /> }));

const q = (selector: string) => document.querySelector(selector) as HTMLElement;
const all = (selector: string) => [...document.querySelectorAll(selector)] as HTMLElement[];
const tab = (label: string) => all('.swf-chat-picker-tabs [role="tab"]').find((button) => button.textContent === label);
const tile = (name: string) => q(`.habbicon-tile[title="${name}"]`);
const titles = () => all('.swf-chat-habbicons__sections .ui-eyebrow').map((node) => node.textContent);

const open = (addChatEmoji = vi.fn()) => {
    render(<ChatInputEmojiSelectorView addChatEmoji={addChatEmoji} />);
    fireEvent.click(q('.swf-chat-emoji-trigger'));

    return addChatEmoji;
};

beforeEach(() => {
    mocks.brand = (text: string) => text;
    mocks.catalog = {
        enabled: true,
        baseUrl: '/habbicons/default/',
        entries: [...DUCKS, ...FRANKS],
        sets: [
            { id: 'duck', title: 'Anatricons', description: '', entries: DUCKS },
            { id: 'frank', title: 'Frankicons', description: '', entries: FRANKS }
        ],
        recentIds: [29],
        favoriteIds: [60],
        noteUsed: vi.fn(),
        toggleFavorite: vi.fn()
    };
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('chat bar emoji / habbicons bubble', () => {
    it('opens from the emoji button with the two pills, Emoji first', () => {
        open();

        expect(all('.swf-chat-picker-tabs [role="tab"]').map((button) => button.textContent)).toEqual(['Emoji', 'Habbicons']);
        expect(tab('Emoji')).toHaveAttribute('aria-selected', 'true');
        expect(q('.emoji-picker-stub')).not.toBeNull();
        expect(q('.swf-chat-habbicons')).toBeNull();
        expect(q('.swf-chat-emoji-menu')).toHaveClass('swf-chat-bubble', 'ui-flat', 'is-tabbed');
    });

    it('names the pill and the button after the hotel', () => {
        mocks.brand = (text: string) => text.replace('Habbicons', 'Olympusicons');
        open();

        expect(all('.swf-chat-picker-tabs [role="tab"]').map((button) => button.textContent)).toEqual(['Emoji', 'Olympusicons']);
        expect(q('.swf-chat-emoji-trigger')).toHaveAttribute('aria-label', 'Emoji / Olympusicons');
    });

    it('swaps the content when Habbicons is chosen: favourites, recent, then one section per set', () => {
        open();
        fireEvent.click(tab('Habbicons'));

        expect(tab('Habbicons')).toHaveClass('is-active');
        expect(q('.emoji-picker-stub')).toBeNull();
        expect(titles()).toEqual(['Preferiti', 'Usati di recente', 'Anatricons', 'Frankicons']);
        expect(all('.habbicon-tile')).toHaveLength(5);
    });

    it('sends the habbicon, records it as recent and closes the bubble', async () => {
        open();
        fireEvent.click(tab('Habbicons'));
        fireEvent.click(tile('Anatroccolo'));

        await waitFor(() => expect(mocks.sendMessage).toHaveBeenCalledTimes(1));
        expect(mocks.sendMessage.mock.calls[0][0]).toMatchObject({ habbiconId: 28 });
        expect(mocks.catalog.noteUsed).toHaveBeenCalledWith(28);
        expect(q('.swf-chat-emoji-menu')).toBeNull();
    });

    it('keeps the bubble open on a Shift-click', async () => {
        open();
        fireEvent.click(tab('Habbicons'));
        fireEvent.click(tile('Frank Saluta'), { shiftKey: true });

        await waitFor(() => expect(mocks.catalog.noteUsed).toHaveBeenCalledWith(60));
        expect(q('.swf-chat-habbicons')).not.toBeNull();
    });

    it('remembers the last choice the next time it opens', async () => {
        open();
        fireEvent.click(tab('Habbicons'));
        fireEvent.click(tile('Anatroccolo'));
        await waitFor(() => expect(q('.swf-chat-emoji-menu')).toBeNull());

        fireEvent.click(q('.swf-chat-emoji-trigger'));

        expect(tab('Habbicons')).toHaveAttribute('aria-selected', 'true');
        expect(q('.swf-chat-habbicons')).not.toBeNull();
    });

    it('searches by name, says when nothing matches and clears the query', () => {
        open();
        fireEvent.click(tab('Habbicons'));
        const input = q('.swf-chat-habbicons__bar input.ui-input') as HTMLInputElement;

        fireEvent.change(input, { target: { value: 'felice' } });
        expect(titles()).toEqual(['Risultati della ricerca']);
        expect(all('.habbicon-tile').map((node) => node.title)).toEqual(['Anatroccolo Felice']);

        fireEvent.change(input, { target: { value: 'zzz' } });
        expect(q('.swf-chat-habbicons__empty').textContent).toBe('Nessun habbicon trovato');

        fireEvent.click(q('.ui-input-wrap__action'));
        expect(input.value).toBe('');
        expect(all('.habbicon-tile')).toHaveLength(5);
    });

    it('opens the Collection window from the bubble and closes the bubble', () => {
        open();
        fireEvent.click(tab('Habbicons'));

        expect(q('.hub-stub')).toBeNull();
        fireEvent.click(q('.swf-chat-habbicons__bar .ui-pill'));

        expect(q('.hub-stub')).not.toBeNull();
        expect(q('.swf-chat-emoji-menu')).toBeNull();
    });

    it('adds the emoji to the chat line and closes', () => {
        const addChatEmoji = open();

        fireEvent.click(q('.emoji-picker-stub'));

        expect(addChatEmoji).toHaveBeenCalledWith('😀');
        expect(q('.swf-chat-emoji-menu')).toBeNull();
    });

    it('opens on the Habbicons pill when the chat command asks for the picker', () => {
        render(<ChatInputEmojiSelectorView addChatEmoji={vi.fn()} />);

        expect(mocks.trackers.map((tracker) => tracker.eventUrlPrefix)).toEqual(['habbicons/']);
        expect(q('.swf-chat-emoji-menu')).toBeNull();

        act(() => mocks.trackers[0].linkReceived('habbicons/show'));

        expect(tab('Habbicons')).toHaveAttribute('aria-selected', 'true');
        expect(all('.habbicon-tile')).toHaveLength(5);
    });

    it('keeps the Habbicons pill when the Enter that sent the command reaches the focused tab', async () => {
        render(<ChatInputEmojiSelectorView addChatEmoji={vi.fn()} />);

        act(() => mocks.trackers[0].linkReceived('habbicons/show'));

        await waitFor(() => expect(document.activeElement).toBe(tab('Habbicons')));

        fireEvent.click(document.activeElement as HTMLElement);

        expect(tab('Habbicons')).toHaveAttribute('aria-selected', 'true');
        expect(all('.habbicon-tile')).toHaveLength(5);
    });

    it('stops listening for the command once it is gone, and never listens with habbicons off', () => {
        const view = render(<ChatInputEmojiSelectorView addChatEmoji={vi.fn()} />);

        view.unmount();
        expect(mocks.trackers).toHaveLength(0);

        mocks.catalog = { ...mocks.catalog, enabled: false };
        render(<ChatInputEmojiSelectorView addChatEmoji={vi.fn()} />);
        expect(mocks.trackers).toHaveLength(0);
    });

    it('stays a plain emoji bubble when habbicons are switched off', () => {
        mocks.catalog = { ...mocks.catalog, enabled: false };
        open();

        expect(q('.swf-chat-picker-tabs')).toBeNull();
        expect(q('.emoji-picker-stub')).not.toBeNull();
        expect(q('.swf-chat-emoji-menu')).not.toHaveClass('is-tabbed');
        expect(q('.swf-chat-emoji-trigger')).toHaveAttribute('aria-label', 'Emoji');
        expect(mocks.preload).not.toHaveBeenCalled();
    });
});
