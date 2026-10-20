import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    formatPurseAmount,
    PURSE_A0,
    PURSE_A1,
    PURSE_BUBBLE_RADIUS,
    PURSE_BUBBLE_SIZE,
    PURSE_CLUB_BAR_PATH,
    PURSE_CX,
    PURSE_CY,
    PURSE_HEIGHT,
    PURSE_R_IN,
    PURSE_R_OUT,
    PURSE_WIDTH,
    PurseView,
    purseBubbleAngles,
    purseCellAngles,
    purseClubFraction
} from './PurseView';

const createLinkEvent = vi.fn();
const { dispatchUiEvent } = vi.hoisted(() => ({ dispatchUiEvent: vi.fn() }));

vi.mock('@olympus/renderer', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@olympus/renderer')>();

    return { ...actual, CreateLinkEvent: (link: string) => createLinkEvent(link) };
});

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        GetConfigurationValue: (key: string, fallback: unknown) => {
            if (key === 'system.currency.types') return [0, 5];
            if (key === 'currency.display.number.short') return false;

            return fallback;
        },
        DispatchUiEvent: dispatchUiEvent,
        LocalizeText: (key: string) => key,
        localizeWithFallback: (_key: string, fallback: string) => fallback,
        SendMessageComposer: vi.fn()
    };
});

vi.mock('../../hooks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../hooks')>();

    return {
        ...actual,
        useMentionsSnapshot: () => ({ mentions: [], unreadCount: 2 }),
        useNotification: () => ({ bubbleAlerts: [{}], alerts: [], confirms: [] }),
        usePurse: () => ({
            hcDisabled: false,
            purse: {
                activityPoints: new Map([
                    [0, 3692],
                    [5, 760]
                ]),
                clubDays: 0,
                clubPeriods: 0,
                credits: 37,
                minutesUntilExpiration: -1
            }
        })
    };
});

describe('PurseView', () => {
    afterEach(() => {
        cleanup();
        createLinkEvent.mockReset();
    });

    it('splits the quadrant into equal cells from the top-left end and spreads the pills half a step in', () => {
        const cells = purseCellAngles(3);

        expect(cells[0]).toEqual({ a0: 240, a1: 270, mid: 255 });
        expect(cells[2]).toEqual({ a0: 180, a1: 210, mid: 195 });
        expect(purseBubbleAngles(5)).toEqual([261, 243, 225, 207, 189]);
        expect(PURSE_A1 - PURSE_A0).toBe(90);
        /* The pills clear the band: their far edge stays inside the inner radius. */
        expect(PURSE_BUBBLE_RADIUS + PURSE_BUBBLE_SIZE / 2).toBeLessThan(PURSE_R_IN);
        /* A 30px sprite over a 40px amount fits the band even with its diagonal radial. */
        expect(Math.hypot(20, 21.5)).toBeLessThan((PURSE_R_OUT - PURSE_R_IN) / 2);
        /* The arc's centre and the tail sit inside the box, so the whole shape is drawn. */
        expect(PURSE_CX + 30).toBeLessThanOrEqual(PURSE_WIDTH);
        expect(PURSE_CY + PURSE_R_OUT + 11).toBeLessThan(PURSE_HEIGHT);
    });

    it('shortens amounts from a thousand up and keeps the exact value as the cell tooltip', () => {
        expect(formatPurseAmount(37, false)).toBe('37');
        expect(formatPurseAmount(3692, false)).toBe('3.7k');
        expect(formatPurseAmount(37, true)).toBe('37');

        const { container } = render(<PurseView />);
        const cells = Array.from(container.querySelectorAll('.purse-arc__cell'));

        expect(cells.map((cell) => cell.getAttribute('data-currency'))).toEqual(['5', '-1', '0']);
        expect(cells.map((cell) => cell.querySelector('.purse-arc__cell-amount')?.textContent)).toEqual(['760', '37', '3.7k']);
        expect(cells[2].querySelector('.purse-arc__cell-amount')?.className).not.toContain('--long');
        expect(formatPurseAmount(100100, false)).toBe('100.1k');
        expect(cells[2].getAttribute('title')).toBe('3 692');
        expect(container.querySelectorAll('.purse-arc__cell-rim')).toHaveLength(3);
    });

    it('floats the five action pills in the hollow, logout last and red, with the unread mentions on the bell (toasts do not count)', () => {
        const { container } = render(<PurseView />);
        const bubbles = Array.from(container.querySelectorAll('.purse-arc__bubble'));

        expect(bubbles.map((bubble) => bubble.getAttribute('aria-label'))).toEqual(['Notifications', 'Battle Pass', 'Help', 'Settings', 'Log out']);
        expect(bubbles[4].className).toContain('purse-arc__bubble--logout');
        expect(bubbles[0].querySelector('.purse-arc__badge')?.textContent).toBe('2');

        const left = (element: Element) => parseFloat((element as HTMLElement).style.left);
        const top = (element: Element) => parseFloat((element as HTMLElement).style.top);

        /* From the top-left of the hollow down to its bottom-right. */
        expect(left(bubbles[0])).toBeLessThan(left(bubbles[4]));
        expect(top(bubbles[0])).toBeLessThan(top(bubbles[4]));
        expect(left(bubbles[4])).toBeLessThanOrEqual(PURSE_CX);
        expect(top(bubbles[0])).toBeGreaterThan(PURSE_CY);
    });

    it('routes the pills: mentions panel, battle pass, help, and the settings window straight from the cog', () => {
        const { container } = render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
        fireEvent.click(screen.getByRole('button', { name: 'Battle Pass' }));
        fireEvent.click(screen.getByRole('button', { name: 'Help' }));
        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
        expect(createLinkEvent.mock.calls.map((call) => call[0])).toEqual(['mentions/toggle', 'habboUI/open/battlepass', 'help/show', 'user-settings/toggle']);
        expect(container.querySelector('.purse-arc__menu')).toBeNull();
        expect(screen.getByRole('button', { name: 'Join' }).className).toContain('purse-arc__club');
    });

    it('ends the session from the logout pill and lets App show the expired screen instead of reloading', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve({ ok: true }))
        );
        render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await waitFor(() => expect(dispatchUiEvent).toHaveBeenCalledTimes(1));
        expect(dispatchUiEvent.mock.calls[0][0].type).toBe('SESSION_LOGGED_OUT');
        expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }));
        vi.unstubAllGlobals();
    });

    it('fills the club bar with the share of a year left, and draws only the track without HC', () => {
        expect(purseClubFraction(0, 0)).toBe(0);
        expect(purseClubFraction(15, 0)).toBeCloseTo(15 / 365);
        expect(purseClubFraction(10, 11)).toBeCloseTo(351 / 365);
        expect(purseClubFraction(31, 12)).toBe(1);
        /* Down the outer curve, the concentric corner (cap 10 + gap 10), then straight up to under the face's middle. */
        expect(PURSE_CLUB_BAR_PATH).toBe('M31.15 31.951A210 210 0 0 0 228.947 219.709A20 20 0 0 0 250 199.737L250 188');

        const { container } = render(<PurseView />);

        expect(container.querySelector('.purse-arc__club-track')?.getAttribute('pathLength')).toBe('1');
        expect(container.querySelector('.purse-arc__club-fill')).toBeNull();
    });
});
