import { cleanup, fireEvent, render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BEZEL_DROP, BEZEL_HEAD_GAP } from './AvatarInfoWidgetOwnAvatarView';
import { AvatarInfoWidgetOwnPetView } from './AvatarInfoWidgetOwnPetView';
import { AvatarInfoWidgetPetView } from './AvatarInfoWidgetPetView';

const mocks = vi.hoisted(() => ({
    carryId: 0,
    isRoomOwner: false,
    respectPet: vi.fn(),
    respectRemaining: 3,
    roomSession: {
        compostPlant: vi.fn(),
        controllerLevel: 0,
        dismountPet: vi.fn(),
        isRoomOwner: false,
        mountPet: vi.fn(),
        pickupPet: vi.fn(),
        removePetSaddle: vi.fn(),
        requestPetCommands: vi.fn(),
        togglePetBreeding: vi.fn(),
        togglePetRiding: vi.fn()
    },
    sendMessageComposer: vi.fn()
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.carryId = 0;
    mocks.respectRemaining = 3;
    mocks.roomSession.isRoomOwner = false;
    mocks.roomSession.controllerLevel = 0;
});

vi.mock('@olympus/renderer', () => ({
    CreateLinkEvent: vi.fn(),
    PetRespectComposer: class {},
    PetType: { BEAR: 2, CAT: 1, DOG: 0, HORSE: 15, MONSTERPLANT: 16, PIG: 5, TERRIER: 3 },
    RoomControllerLevel: { GUEST: 1, NONE: 0 },
    RoomObjectCategory: { UNIT: 100 },
    RoomObjectType: { PET: 3 },
    RoomObjectVariable: { FIGURE_CARRY_OBJECT: 'figure_carry_object' },
    RoomUnitGiveHandItemPetComposer: class {
        constructor(public readonly petId: number) {}
    }
}));

vi.mock('../../../../../events', () => ({ GuideToolEvent: class {} }));

vi.mock('../../../../../api', () => ({
    GetConfigurationValue: () => ({ 'pets.buy_saddle': 'saddle' }),
    GetOwnRoomObject: () => ({ model: { getValue: () => mocks.carryId } }),
    LocalizeText: (key: string) => key,
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../../../../hooks', () => ({
    useHasPermission: () => false,
    useRoom: () => ({ isHandItemBlocked: false, roomSession: mocks.roomSession }),
    useSessionInfo: () => ({ petRespectRemaining: mocks.respectRemaining, respectPet: mocks.respectPet })
}));

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({
        children,
        classNames = [],
        boxGap,
        headGap,
        tallAvatarOffset,
        userType
    }: {
        children: ReactNode;
        classNames?: string[];
        boxGap?: number;
        headGap?: number;
        tallAvatarOffset?: number;
        userType?: number;
    }) => (
        <div
            className={classNames.join(' ')}
            data-box-gap={boxGap}
            data-head-gap={headGap}
            data-tall-avatar-offset={tallAvatarOffset}
            data-user-type={userType}
        >
            {children}
        </div>
    )
}));

const pet = {
    breedable: false,
    dead: false,
    energy: 50,
    id: 7,
    level: 3,
    maximumEnergy: 100,
    maximumLevel: 20,
    name: 'CANE',
    petType: 0,
    publiclyBreedable: false,
    publiclyRideable: 0,
    rider: false,
    roomIndex: 4,
    saddle: false
} as any;

const segmentLabels = () => Array.from(document.querySelectorAll('.bezel-seg')).map((element) => element.getAttribute('aria-label'));
const segment = (label: string) => document.querySelector(`.bezel-seg[aria-label="${label}"]`) as HTMLElement;

describe('own-pet bezel menu', () => {
    it('hangs the bezel over the pet with the pet actions on the ring and no classic list', () => {
        render(<AvatarInfoWidgetOwnPetView avatarInfo={pet} onClose={vi.fn()} />);

        const menu = document.querySelector('.bezel-menu');

        expect(menu).not.toBeNull();
        expect(document.querySelector('.nitro-context-menu-list-item')).toBeNull();
        expect(menu).toHaveAttribute('data-user-type', '3');
        expect(menu).toHaveAttribute('data-box-gap', String(BEZEL_HEAD_GAP));
        expect(menu).toHaveAttribute('data-tall-avatar-offset', String(BEZEL_DROP));
        expect(document.querySelector('.bezel-crown')?.textContent).toBe('CANE');
        expect(segmentLabels()).toEqual(['infostand.button.petrespect', 'infostand.button.train', 'infostand.button.pickup', 'infostand.button.breed']);
    });

    it('respect stays open while scratches remain, training and pick up go to the room session', () => {
        const onClose = vi.fn();
        render(<AvatarInfoWidgetOwnPetView avatarInfo={pet} onClose={onClose} />);

        fireEvent.click(segment('infostand.button.petrespect'));
        expect(mocks.respectPet).toHaveBeenCalledWith(7);
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.click(segment('infostand.button.train'));
        expect(mocks.roomSession.requestPetCommands).toHaveBeenCalledWith(7);
        expect(onClose).toHaveBeenCalledTimes(1);

        fireEvent.click(segment('infostand.button.pickup'));
        expect(mocks.roomSession.pickupPet).toHaveBeenCalledWith(7);
    });

    it('a saddled horse offers mount, the riding toggle and saddle off; the hand item only while carrying one', () => {
        mocks.carryId = 2;
        render(<AvatarInfoWidgetOwnPetView avatarInfo={{ ...pet, petType: 15, saddle: true, publiclyRideable: 1 }} onClose={vi.fn()} />);

        expect(segmentLabels()).toEqual([
            'infostand.button.mount',
            'infostand.button.toggle_riding_permission',
            'infostand.button.petrespect',
            'infostand.button.train',
            'infostand.button.pickup',
            'infostand.button.saddleoff',
            'infostand.button.pass_hand_item'
        ]);

        fireEvent.click(segment('infostand.button.toggle_riding_permission'));
        expect(mocks.roomSession.togglePetRiding).toHaveBeenCalledWith(7);

        fireEvent.click(segment('infostand.button.pass_hand_item'));
        expect(mocks.sendMessageComposer).toHaveBeenCalledWith(expect.objectContaining({ petId: 7 }));
    });

    it('a grown monsterplant of the room owner can be composted, bred and have its breeding toggled', () => {
        mocks.roomSession.isRoomOwner = true;
        render(<AvatarInfoWidgetOwnPetView avatarInfo={{ ...pet, petType: 16, level: 20, breedable: true, energy: 10 }} onClose={vi.fn()} />);

        expect(segmentLabels()).toEqual([
            'infostand.button.pickup',
            'infostand.button.compost',
            'infostand.button.pettreat',
            'infostand.button.toggle_breeding_permission',
            'infostand.button.breed'
        ]);

        fireEvent.click(segment('infostand.button.toggle_breeding_permission'));
        expect(mocks.roomSession.togglePetBreeding).toHaveBeenCalledWith(7);
    });
});

describe('other-pet bezel menu', () => {
    it('shows only the scratch to a visitor and adds pick up for someone with rights', () => {
        render(<AvatarInfoWidgetPetView avatarInfo={pet} onClose={vi.fn()} />);
        expect(document.querySelector('.bezel-menu')).not.toBeNull();
        expect(segmentLabels()).toEqual(['infostand.button.petrespect']);
        cleanup();

        mocks.roomSession.controllerLevel = 1;
        render(<AvatarInfoWidgetPetView avatarInfo={pet} onClose={vi.fn()} />);
        expect(segmentLabels()).toEqual(['infostand.button.petrespect', 'infostand.button.pickup']);
    });

    it('offers mount only on a publicly rideable saddled pet and dismount while riding', () => {
        render(<AvatarInfoWidgetPetView avatarInfo={{ ...pet, saddle: true, publiclyRideable: 0 }} onClose={vi.fn()} />);
        expect(segmentLabels()).toEqual(['infostand.button.petrespect']);
        cleanup();

        render(<AvatarInfoWidgetPetView avatarInfo={{ ...pet, saddle: true, publiclyRideable: 1 }} onClose={vi.fn()} />);
        fireEvent.click(segment('infostand.button.mount'));
        expect(mocks.roomSession.mountPet).toHaveBeenCalledWith(7);
        cleanup();

        render(<AvatarInfoWidgetPetView avatarInfo={{ ...pet, rider: true }} onClose={vi.fn()} />);
        fireEvent.click(segment('infostand.button.dismount'));
        expect(mocks.roomSession.dismountPet).toHaveBeenCalledWith(7);
    });
});
