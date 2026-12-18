import {
    AddLinkEventTracker,
    BattlePassAdminEvent,
    BattlePassAdminParser,
    BattlePassEvent,
    ClaimBattlePassTierComposer,
    CreateLinkEvent,
    RequestBattlePassAdminComposer,
    RequestBattlePassComposer
} from '@olympus/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SendMessageComposer } from '../../api';
import { BattlePassView } from './BattlePassView';

const shared = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), permissions: new Set<string>() }));

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();

    return {
        ...actual,
        SendMessageComposer: vi.fn(),
        localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, replacements: string[] = null) =>
            (parameters ?? []).reduce((text, name, index) => text.replace(`%${name}%`, replacements[index]), fallback)
    };
});

vi.mock('../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        shared.handlers.set(type, handler);
    },
    useSessionInfo: () => ({ userFigure: 'hd-180-1' }),
    useHasPermission: (key: string) => shared.permissions.has(key)
}));

vi.mock('../../common', () => ({
    NitroCardView: ({ children, uniqueKey }: { children: ReactNode; uniqueKey: string }) => <div data-testid={`window-${uniqueKey}`}>{children}</div>,
    NitroCardContentView: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    NitroCardHeaderView: ({ children, headerText }: { children?: ReactNode; headerText: string }) => (
        <div>
            {headerText}
            {children}
        </div>
    ),
    LayoutCurrencyIcon: () => <i />,
    LayoutBadgeImageView: () => <i />,
    LayoutAvatarImageView: ({ figure }: { figure: string }) => <i data-testid="avatar" data-figure={figure} />
}));

const tier = (level: number, premium: boolean, claimable: boolean) => ({
    level,
    premium,
    xpRequired: level * 400,
    rewardType: 'credits',
    amount: 100,
    pointsType: 0,
    data: '',
    claimable,
    claimed: false
});

const state = {
    active: true,
    seasonId: 1,
    name: 'Stagione 1',
    description: '',
    endsAt: Math.floor(Date.now() / 1000) + 10 * 86400,
    xp: 900,
    loginDays: 1,
    onlineMinutes: 0,
    xpPerLogin: 100,
    xpPerHour: 60,
    premium: true,
    tiers: [tier(1, false, true), tier(1, true, true), tier(2, false, false), tier(3, false, false)],
    tasks: [{ id: 1, type: 'visit_rooms', title: 'Giramondo', description: '', progress: 0, levels: [{ goal: 5, points: 50 }] }]
};

const sent = vi.mocked(SendMessageComposer);
const sentOf = (type: unknown) => sent.mock.calls.map(([composer]) => composer).filter((composer) => composer instanceof (type as new () => object));
const emit = (type: unknown, parser: object) => act(() => shared.handlers.get(type)?.({ getParser: () => parser }));

const open = () => {
    const calls = vi.mocked(AddLinkEventTracker).mock.calls;

    act(() => calls[calls.length - 1][0].linkReceived('habboUI/open/battlepass'));
};

describe('BattlePassView', () => {
    beforeEach(() => {
        sent.mockClear();
        shared.handlers.clear();
        shared.permissions.clear();
    });

    afterEach(cleanup);

    it('stays closed until its link, asks for a fresh state and comes on screen with it', () => {
        render(<BattlePassView />);
        expect(screen.queryByTestId('window-battlepass')).toBeNull();

        open();
        expect(sentOf(RequestBattlePassComposer)).toHaveLength(1);
        expect(screen.queryByTestId('window-battlepass')).toBeNull();

        emit(BattlePassEvent, { state });
        expect(screen.getByText('Battle Pass')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Gestisci' })).toBeNull();
    });

    it('shows the window loading when the state does not come', () => {
        vi.useFakeTimers();

        try {
            render(<BattlePassView />);
            open();
            act(() => void vi.advanceTimersByTime(999));
            expect(screen.queryByTestId('window-battlepass')).toBeNull();

            act(() => void vi.advanceTimersByTime(1));
            expect(screen.getByTestId('window-battlepass')).toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    it('claims with the level and the track, and passes the avatar and the links on', () => {
        render(<BattlePassView />);
        open();
        emit(BattlePassEvent, { state });

        expect(screen.getByTestId('avatar').getAttribute('data-figure')).toBe('hd-180-1');

        fireEvent.click(screen.getByRole('button', { name: 'Riscatta tutti (2)' }));
        expect(sentOf(ClaimBattlePassTierComposer).map((composer) => (composer as unknown as { args: unknown[] }).args)).toEqual([
            [1, false],
            [1, true]
        ]);

        fireEvent.click(screen.getByRole('button', { name: 'Apri il navigatore' }));
        expect(CreateLinkEvent).toHaveBeenCalledWith('navigator/show');
    });

    it('opens the editor only for who holds acc_battlepass_manage', () => {
        shared.permissions.add('acc_battlepass_manage');
        render(<BattlePassView />);
        open();
        emit(BattlePassEvent, { state });

        fireEvent.click(screen.getByRole('button', { name: 'Gestisci' }));
        expect(screen.getByTestId('window-battlepass-editor')).toBeInTheDocument();
        expect(sentOf(RequestBattlePassAdminComposer)).toHaveLength(1);
        expect(screen.queryByTestId('battlepass-editor-season')).toBeNull();

        emit(BattlePassAdminEvent, { result: BattlePassAdminParser.LOADED, seasons: [] });
        expect((screen.getByTestId('battlepass-editor-season') as HTMLSelectElement).value).toBe('0');
    });
});
