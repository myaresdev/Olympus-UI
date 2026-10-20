import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SelectReportedUserView } from './SelectReportedUserView';

const mocks = vi.hoisted(() => ({
    chatHistory: [] as unknown[],
    roomUsers: [] as unknown[],
    setActiveReport: vi.fn()
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.chatHistory = [];
    mocks.roomUsers = [];
});

vi.mock('@olympus/renderer', () => ({
    GetSessionDataManager: () => ({ userId: 1 }),
    RoomObjectType: { PET: 3, USER: 1 }
}));

vi.mock('../../../api', () => ({
    ChatEntryType: { TYPE_CHAT: 1, TYPE_IM: 2 },
    LocalizeText: (key: string) => key,
    ReportState: { SELECT_CHATS: 2, SELECT_USER: 1 },
    SanitizeHtml: (value: string) => value
}));

vi.mock('../../../hooks', () => ({
    useChatHistory: () => ({ chatHistory: mocks.chatHistory }),
    useHelp: () => ({ activeReport: { currentStep: 1 }, setActiveReport: mocks.setActiveReport }),
    useRoomUserListSnapshot: () => mocks.roomUsers
}));

const chat = (webId: number, name: string) => ({ entityType: 1, id: webId * 10, name, type: 1, webId });
const roomUser = (webID: number, name: string, type = 1) => ({ name, type, webID });

describe('SelectReportedUserView', () => {
    it('lists the users who chatted, never the reporter', () => {
        mocks.chatHistory = [chat(1, 'me'), chat(7, 'Bob'), chat(7, 'Bob'), chat(9, 'Eve')];
        mocks.roomUsers = [roomUser(42, 'Silent')];

        const { container } = render(<SelectReportedUserView />);
        const rows = Array.from(container.querySelectorAll('.nitro-help__list .ui-row')).map((row) => row.textContent);

        expect(rows).toEqual(['Bob', 'Eve']);
        expect(container.querySelector('.ui-alert')).toBeNull();
    });

    it('falls back to the users in the room when nobody chatted yet', () => {
        mocks.roomUsers = [roomUser(1, 'me'), roomUser(42, 'Silent'), roomUser(77, 'Fluffy', 3)];

        const { container } = render(<SelectReportedUserView />);
        const rows = Array.from(container.querySelectorAll('.nitro-help__list .ui-row')).map((row) => row.textContent);

        expect(rows).toEqual(['Silent']);
    });

    it('explains the empty list and keeps continue disabled', () => {
        const { container } = render(<SelectReportedUserView />);

        expect(container.querySelector('.ui-alert')?.textContent).toBe('report.user.error.nolist');
        expect((container.querySelector('.ui-pill--accent') as HTMLButtonElement).disabled).toBe(true);
    });

    it('moves to the chat step with the selected user, using flat pills', () => {
        mocks.roomUsers = [roomUser(42, 'Silent')];

        const { container } = render(<SelectReportedUserView />);
        const row = container.querySelector('.nitro-help__list .ui-row') as HTMLButtonElement;
        const next = container.querySelector('.ui-pill--accent') as HTMLButtonElement;

        fireEvent.click(row);
        expect(row.classList.contains('is-active')).toBe(true);
        expect(next.disabled).toBe(false);

        fireEvent.click(next);
        expect(mocks.setActiveReport).toHaveBeenCalledTimes(1);
        const update = mocks.setActiveReport.mock.calls[0][0] as (prev: object) => object;
        expect(update({ currentStep: 1 })).toEqual({ currentStep: 2, reportedUserId: 42 });
    });
});
