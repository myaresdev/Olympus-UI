import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavigatorRoomInfoView } from './NavigatorRoomInfoView';

const mocks = vi.hoisted(() => ({
    dispatchUiEvent: vi.fn(),
    ownerId: 7,
    permissions: new Map<string, boolean>()
}));

vi.mock('@olympus/renderer', async () => {
    const actual = await vi.importActual<typeof import('@olympus/renderer')>('@olympus/renderer');

    return {
        ...actual,
        GetSessionDataManager: () => ({ userId: 7 }),
        RoomControllerLevel: { GUEST: 0 },
        CreateLinkEvent: vi.fn()
    };
});

vi.mock('../../../api', async () => {
    const actual = await vi.importActual<typeof import('../../../api')>('../../../api');

    return {
        ...actual,
        DispatchUiEvent: mocks.dispatchUiEvent,
        GetConfigurationValue: (key: string) => (key === 'thumbnails.url' ? 'https://images.test/%thumbnail%.png' : ''),
        LocalizeText: (key: string) => key,
        SendMessageComposer: vi.fn(),
        UI_EVENT_DISPATCHER: { addEventListener: vi.fn(), removeEventListener: vi.fn() }
    };
});

vi.mock('../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../hooks')>('../../../hooks');

    return {
        ...actual,
        useHasPermission: (permission: string) => mocks.permissions.get(permission) ?? false,
        useHelp: () => ({ report: vi.fn() }),
        useNavigatorData: () => ({
            navigatorData: {
                currentRoomIsStaffPick: false,
                currentRoomRating: 0,
                enteredGuestRoom: {
                    allInRoomMuted: false,
                    description: '',
                    groupBadgeCode: '',
                    groupName: '',
                    habboGroupId: 0,
                    officialRoomPicRef: '',
                    ownerId: mocks.ownerId,
                    ownerName: 'tester',
                    roomId: 42,
                    roomName: 'Test room',
                    showOwner: true
                },
                homeRoomId: 0
            }
        }),
        useNavigatorFavourite: () => ({ isFavourite: false, toggle: vi.fn() }),
        useRoom: () => ({ roomSession: { controllerLevel: 0, roomId: 42 } })
    };
});

afterEach(() => {
    cleanup();
    mocks.dispatchUiEvent.mockClear();
    mocks.ownerId = 7;
    mocks.permissions.clear();
});

/**
 * Arcturus 3.5.5 never sends the permission map, so a gate on acc_camera hid
 * the camera from every owner. Ownership alone shows it; the emulator plugin
 * keeps the shot to the room owner.
 */
describe('room info thumbnail camera entry point', () => {
    it('offers the camera to the room owner without any account permission', () => {
        render(<NavigatorRoomInfoView onCloseClick={vi.fn()} />);

        fireEvent.click(screen.getByRole('button', { name: 'navigator.thumbnail.camera.title' }));

        expect(mocks.dispatchUiEvent).toHaveBeenCalledTimes(1);
    });

    it('hides the camera from a visitor', () => {
        mocks.ownerId = 99;
        const { container } = render(<NavigatorRoomInfoView onCloseClick={vi.fn()} />);

        expect(container.querySelector('.nitro-room-info__camera')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'navigator.thumbnail.camera.title' })).not.toBeInTheDocument();
    });

    it('lets a moderator with acc_anyroomowner shoot a room that is not theirs', () => {
        mocks.ownerId = 99;
        mocks.permissions.set('acc_anyroomowner', true);
        render(<NavigatorRoomInfoView onCloseClick={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'navigator.thumbnail.camera.title' })).toBeInTheDocument();
    });
});
