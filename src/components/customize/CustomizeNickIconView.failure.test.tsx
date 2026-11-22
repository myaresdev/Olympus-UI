/* @vitest-environment jsdom */

import { CustomPrefixPurchaseFailedEvent, PurchasePrefixComposer, UserNickIconsEvent } from '@olympus/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomizeNickIconView } from './CustomizeNickIconView';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: any) => void>(),
    trackers: [] as Array<{ linkReceived: (url: string) => void }>,
    sendMessage: vi.fn()
}));

vi.mock('@olympus/renderer', () => {
    class Composer {
        public values: unknown[];
        constructor(...values: unknown[]) {
            this.values = values;
        }
    }
    class CustomPrefixPurchaseFailedEvent {}
    class UserNickIconsEvent {}
    class PurchaseCatalogPrefixComposer extends Composer {}
    class PurchaseNickIconComposer extends Composer {}
    class PurchasePrefixComposer extends Composer {}
    class RequestNickIconsComposer extends Composer {}
    class SetActiveNickIconComposer extends Composer {}
    class SetActivePrefixComposer extends Composer {}
    class SetDisplayOrderComposer extends Composer {}

    return {
        AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => mocks.trackers.push(tracker),
        RemoveLinkEventTracker: () => {},
        GetSessionDataManager: () => ({ userName: 'Mirko', figure: '' }),
        CustomPrefixPurchaseFailedEvent,
        UserNickIconsEvent,
        PurchaseCatalogPrefixComposer,
        PurchaseNickIconComposer,
        PurchasePrefixComposer,
        RequestNickIconsComposer,
        SetActiveNickIconComposer,
        SetActivePrefixComposer,
        SetDisplayOrderComposer
    };
});
vi.mock('../../api', () => ({
    getPrefixEffectStyle: () => ({}),
    getPrefixFontStyle: () => ({}),
    parsePrefixColors: (_text: string, color: string) => [color],
    PRESET_PREFIX_EFFECTS: [{ id: '', label: 'None', icon: '-', tier: 'basic' }],
    PRESET_PREFIX_FONTS: [{ id: '', label: 'Default', tier: 'basic' }],
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.sendMessage
}));
vi.mock('../../assets/images/user_custom/nick_icons', () => ({ GetNickIconUrl: (key: string) => `/icons/${key}.gif` }));
vi.mock('../../common', () => ({
    LayoutAvatarImageView: () => null,
    NitroCardContentView: ({ children }: { children: any }) => <div>{children}</div>,
    NitroCardHeaderView: ({ children }: { children: any }) => <div>{children}</div>,
    NitroCardView: ({ children }: { children: any }) => <div>{children}</div>,
    UserIdentityView: () => null
}));
vi.mock('../../common/LazyEmojiPicker', () => ({ LazyEmojiPicker: () => null }));
vi.mock('../../common/layout/LayoutCurrencyIcon', () => ({ LayoutCurrencyIcon: () => null }));
vi.mock('../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: any) => void) => mocks.handlers.set(type, handler)
}));

const fire = (type: unknown, parser: Record<string, unknown>) => act(() => mocks.handlers.get(type)({ getParser: () => parser }));
const emptyLists = {
    nickIcons: [],
    ownedPrefixes: [],
    prefixCatalog: [],
    displayOrder: 'icon-prefix-name',
    customPrefixMaxLength: 15,
    customPrefixPriceCredits: 0,
    customPrefixPricePoints: 500,
    customPrefixPointsType: 0,
    customPrefixFontPriceCredits: 0,
    customPrefixFontPricePoints: 250,
    customPrefixFontPointsType: 0
};

const openCustomPrefix = () => {
    render(<CustomizeNickIconView />);
    act(() => mocks.trackers[mocks.trackers.length - 1].linkReceived('customize/show'));
    fire(UserNickIconsEvent, emptyLists);
    fireEvent.click(screen.getByRole('tab', { name: 'Prefisso' }));
    fireEvent.click(screen.getByText('Personalizzato'));
    fireEvent.change(screen.getByPlaceholderText('Scrivi il prefisso'), { target: { value: ' VIP ' } });
};

describe('customize identity window: refused purchase', () => {
    beforeEach(() => {
        mocks.handlers.clear();
        mocks.trackers.length = 0;
        mocks.sendMessage.mockClear();
    });

    afterEach(cleanup);

    it('sends the trimmed prefix in a colour of the safe palette when none was picked', () => {
        openCustomPrefix();
        fireEvent.click(screen.getByText('Compra il prefisso'));

        const sent: Array<{ values: unknown[] }> = mocks.sendMessage.mock.calls.map(([composer]) => composer);
        const composer = sent.find((candidate) => candidate instanceof PurchasePrefixComposer);

        // White was the starting colour: the prefix just bought could not be read on a light surface.
        expect(composer.values).toEqual(['VIP', '#D62828', '', '', '']);
    });

    it('stays open and says why, through the list the server sends right after', () => {
        openCustomPrefix();
        fireEvent.click(screen.getByText('Compra il prefisso'));

        fire(CustomPrefixPurchaseFailedEvent, { message: 'Non hai abbastanza punti.' });
        // The refusal used to close the window: the purchase looked like it did nothing.
        expect(screen.getByText('Personalizza identità')).toBeTruthy();
        expect(screen.getByRole('alert').textContent).toBe('Non hai abbastanza punti.');
        expect((screen.getByText('Compra il prefisso') as HTMLButtonElement).disabled).toBe(false);

        fire(UserNickIconsEvent, emptyLists);
        expect(screen.getByRole('alert').textContent).toBe('Non hai abbastanza punti.');
        expect((screen.getByPlaceholderText('Scrivi il prefisso') as HTMLInputElement).value).toBe(' VIP ');

        fireEvent.click(screen.getByText('Compra il prefisso'));
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('shows the reason above the lists on the other tabs and falls back to a plain sentence', () => {
        openCustomPrefix();
        fireEvent.click(screen.getByText('Raccolta'));

        fire(CustomPrefixPurchaseFailedEvent, { message: '' });
        expect(screen.getAllByRole('alert')).toHaveLength(1);
        expect(screen.getByRole('alert').textContent).toBe('Operazione non riuscita.');
    });
});
