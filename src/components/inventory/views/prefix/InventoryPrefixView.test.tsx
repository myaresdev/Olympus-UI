/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InventoryPrefixView } from './InventoryPrefixView';

const mocks = vi.hoisted(() => ({
    prefixes: {} as Record<string, any>,
    icons: {} as Record<string, any>,
    showConfirm: vi.fn(),
    createLink: vi.fn()
}));

vi.mock('@olympus/renderer', () => ({
    CreateLinkEvent: mocks.createLink,
    GetSessionDataManager: () => ({ userName: 'Mirko' })
}));
vi.mock('../../../../api', () => ({
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));
vi.mock('../../../../assets/images/user_custom/nick_icons', () => ({ GetNickIconUrl: (key: string) => `/icons/${key}.gif` }));
vi.mock('../../../../common', () => ({
    UserIdentityView: ({ username, prefixText, nickIcon }: { username: string; prefixText?: string; nickIcon?: string }) => (
        <span data-testid="identity">
            {nickIcon ? `[${nickIcon}]` : ''}
            {prefixText ? `{${prefixText}}` : ''}
            {username}
        </span>
    )
}));
vi.mock('../../../../hooks', () => ({
    useInventoryPrefixes: () => mocks.prefixes,
    useInventoryNickIcons: () => mocks.icons,
    useNotification: () => ({ showConfirm: mocks.showConfirm })
}));
vi.mock('../../../../layout', () => ({
    classNames: (...values: unknown[]) => values.filter(Boolean).join(' '),
    NitroButton: ({ children, className, onClick }: { children: any; className?: string; onClick?: () => void }) => (
        <button type="button" className={className} onClick={onClick}>
            {children}
        </button>
    )
}));

const prefix = (id: number, text: string, active = false) => ({ id, text, color: '#D62828', icon: '', effect: '', font: '', active });
const icon = (id: number, iconKey: string, active = false) => ({ id, iconKey, displayName: `Icona ${iconKey}`, points: 0, pointsType: 0, owned: true, active });

describe('inventory prefix tab', () => {
    beforeEach(() => {
        const vip = prefix(1, 'VIP', true);
        const rookie = prefix(2, 'Rookie');
        const star = icon(7, 'star');

        mocks.showConfirm.mockClear();
        mocks.createLink.mockClear();
        mocks.prefixes = {
            prefixes: [vip, rookie],
            activePrefix: vip,
            selectedPrefix: rookie,
            setSelectedPrefix: vi.fn(),
            activatePrefix: vi.fn(),
            deactivatePrefix: vi.fn(),
            deletePrefix: vi.fn(),
            activate: vi.fn(() => 1),
            deactivate: vi.fn()
        };
        mocks.icons = {
            nickIcons: [star],
            activeNickIcon: null,
            selectedNickIcon: star,
            setSelectedNickIcon: vi.fn(),
            activateNickIcon: vi.fn(),
            deactivateNickIcon: vi.fn(),
            activate: vi.fn(() => 2),
            deactivate: vi.fn()
        };
    });

    afterEach(cleanup);

    it('lists the owned prefixes, tags the worn one and activates the selected one', () => {
        render(<InventoryPrefixView />);

        expect(screen.getByText('Prefissi (2)')).toBeTruthy();
        expect(screen.getByText('Icone (1)')).toBeTruthy();
        expect(screen.getAllByText('Attivo')).toHaveLength(1);
        // What is worn, then the selection: both next to the player's own name.
        expect(screen.getByText('{VIP}Mirko')).toBeTruthy();
        expect(screen.getByText('{Rookie}Mirko')).toBeTruthy();

        fireEvent.click(screen.getByText('{VIP}'));
        expect(mocks.prefixes.setSelectedPrefix).toHaveBeenCalledWith(mocks.prefixes.prefixes[0]);

        fireEvent.click(screen.getByText('Attiva'));
        expect(mocks.prefixes.activatePrefix).toHaveBeenCalledWith(2);
        expect(mocks.prefixes.deactivatePrefix).not.toHaveBeenCalled();
    });

    it('takes the worn prefix off and offers no bin for it', () => {
        mocks.prefixes.selectedPrefix = mocks.prefixes.prefixes[0];

        const { container } = render(<InventoryPrefixView />);

        fireEvent.click(screen.getByText('Disattiva'));
        expect(mocks.prefixes.deactivatePrefix).toHaveBeenCalledTimes(1);
        expect(mocks.prefixes.activatePrefix).not.toHaveBeenCalled();
        expect(container.querySelector('.nitro-inventory-badge-action')).toBeNull();
    });

    it('names the prefix when asking before deleting it', () => {
        const { container } = render(<InventoryPrefixView />);

        fireEvent.click(container.querySelector('.nitro-inventory-badge-action'));

        expect(mocks.prefixes.deletePrefix).not.toHaveBeenCalled();
        expect(mocks.showConfirm).toHaveBeenCalledTimes(1);

        const [message, onConfirm, , , , title] = mocks.showConfirm.mock.calls[0];

        expect(message).toBe("Vuoi davvero eliminare il prefisso {Rookie}? L'azione non si può annullare.");
        expect(title).toBe('inventory.delete.confirm_delete.title');

        onConfirm();
        expect(mocks.prefixes.deletePrefix).toHaveBeenCalledWith(2);
    });

    it('writes a prefix made of replacement patterns as it was typed', () => {
        const odd = prefix(3, '$& $1');

        mocks.prefixes.prefixes = [...mocks.prefixes.prefixes, odd];
        mocks.prefixes.selectedPrefix = odd;

        const { container } = render(<InventoryPrefixView />);

        fireEvent.click(container.querySelector('.nitro-inventory-badge-action'));

        expect(mocks.showConfirm.mock.calls[0][0]).toBe("Vuoi davvero eliminare il prefisso {$& $1}? L'azione non si può annullare.");
    });

    it('switches to the icons and activates the selected one', () => {
        render(<InventoryPrefixView />);

        fireEvent.click(screen.getByText('Icone (1)'));

        expect(screen.getByText('Nessuna icona attiva')).toBeTruthy();
        expect(screen.getByText('Icona star')).toBeTruthy();
        expect(screen.queryByText('{VIP}')).toBeNull();

        fireEvent.click(screen.getByTitle('Icona star'));
        expect(mocks.icons.setSelectedNickIcon).toHaveBeenCalledWith(mocks.icons.nickIcons[0]);

        fireEvent.click(screen.getByText('Attiva'));
        expect(mocks.icons.activateNickIcon).toHaveBeenCalledWith(7);
    });

    it('says there is nothing yet and opens the identity window from the chip', () => {
        mocks.prefixes = { ...mocks.prefixes, prefixes: [], activePrefix: null, selectedPrefix: null };

        const { container } = render(<InventoryPrefixView />);

        expect(screen.getByText('Non hai ancora prefissi.')).toBeTruthy();
        expect(screen.getByText('Nessun prefisso attivo')).toBeTruthy();
        expect(container.querySelector('.nitro-inventory-preview-copy')).toBeNull();

        fireEvent.click(screen.getByText('Personalizza'));
        expect(mocks.createLink).toHaveBeenCalledWith('customize/show');
    });

    it('asks both lists from the server while the tab is open', () => {
        const { unmount } = render(<InventoryPrefixView />);

        expect(mocks.prefixes.activate).toHaveBeenCalledTimes(1);
        expect(mocks.icons.activate).toHaveBeenCalledTimes(1);

        unmount();
        expect(mocks.prefixes.deactivate).toHaveBeenCalledWith(1);
        expect(mocks.icons.deactivate).toHaveBeenCalledWith(2);
    });
});
