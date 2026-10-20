import {
    PetRespectComposer,
    PetType,
    RoomControllerLevel,
    RoomObjectCategory,
    RoomObjectType,
    RoomObjectVariable,
    RoomUnitGiveHandItemPetComposer
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { AvatarInfoPet, GetOwnRoomObject, LocalizeText, SendMessageComposer } from '../../../../../api';
import { useHasPermission, useRoom, useSessionInfo } from '../../../../../hooks';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { AvatarBezelMenu, BezelItem } from './AvatarBezelMenu';
import { BEZEL_DROP, BEZEL_HEAD_GAP } from './AvatarInfoWidgetOwnAvatarView';

interface AvatarInfoWidgetPetViewProps {
    avatarInfo: AvatarInfoPet;
    onClose: () => void;
}

const MODE_NORMAL: number = 0;
const MODE_SADDLED_UP: number = 1;
const MODE_RIDING: number = 2;
const MODE_MONSTER_PLANT: number = 3;

export const AvatarInfoWidgetPetView: FC<AvatarInfoWidgetPetViewProps> = (props) => {
    const { avatarInfo = null, onClose = null } = props;
    const [mode, setMode] = useState(MODE_NORMAL);
    const { roomSession = null, isHandItemBlocked = false } = useRoom();
    const { petRespectRemaining = 0, respectPet = null } = useSessionInfo();
    const canManageAnyRoom = useHasPermission('acc_anyroomowner');

    const canPickUp = useMemo(() => {
        return roomSession.isRoomOwner || roomSession.controllerLevel >= RoomControllerLevel.GUEST || canManageAnyRoom;
    }, [roomSession, canManageAnyRoom]);

    const canGiveHandItem = useMemo(() => {
        if (isHandItemBlocked) return false;

        const roomObject = GetOwnRoomObject();

        if (!roomObject) return false;

        const carryId = roomObject.model.getValue<number>(RoomObjectVariable.FIGURE_CARRY_OBJECT);

        return carryId > 0 && carryId < 999999;
    }, [isHandItemBlocked]);

    const processAction = (name: string) => {
        let hideMenu = true;

        switch (name) {
            case 'respect':
                respectPet(avatarInfo.id);

                if (petRespectRemaining - 1 >= 1) hideMenu = false;
                break;
            case 'treat':
                SendMessageComposer(new PetRespectComposer(avatarInfo.id));
                break;
            case 'pass_hand_item':
                SendMessageComposer(new RoomUnitGiveHandItemPetComposer(avatarInfo.id));
                break;
            case 'pick_up':
                roomSession.pickupPet(avatarInfo.id);
                break;
            case 'mount':
                roomSession.mountPet(avatarInfo.id);
                break;
            case 'dismount':
                roomSession.dismountPet(avatarInfo.id);
                break;
        }

        if (hideMenu) onClose();
    };

    useEffect(() => {
        setMode(() => {
            if (avatarInfo.petType === PetType.MONSTERPLANT) return MODE_MONSTER_PLANT;
            else if (avatarInfo.saddle && !avatarInfo.rider) return MODE_SADDLED_UP;
            else if (avatarInfo.rider) return MODE_RIDING;

            return MODE_NORMAL;
        });
    }, [avatarInfo]);

    const item = (id: string, icon: BezelItem['icon'], label: string): BezelItem => ({ id, icon, label, onClick: () => processAction(id) });
    const compact = (entries: unknown[]) => entries.filter(Boolean) as BezelItem[];

    const respectItem = () =>
        petRespectRemaining > 0 && item('respect', 'hand', LocalizeText('infostand.button.petrespect', ['count'], [petRespectRemaining.toString()]));

    const buildItems = (): BezelItem[] => {
        const shared = [
            canPickUp && item('pick_up', 'box', LocalizeText('infostand.button.pickup')),
            canGiveHandItem && item('pass_hand_item', 'gift', LocalizeText('infostand.button.pass_hand_item'))
        ];

        switch (mode) {
            case MODE_SADDLED_UP:
                return compact([!!avatarInfo.publiclyRideable && item('mount', 'horseshoe', LocalizeText('infostand.button.mount')), respectItem(), ...shared]);
            case MODE_RIDING:
                return compact([item('dismount', 'stand', LocalizeText('infostand.button.dismount')), respectItem(), ...shared]);
            case MODE_MONSTER_PLANT:
                return compact([
                    !avatarInfo.dead && avatarInfo.energy / avatarInfo.maximumEnergy < 0.98 && item('treat', 'drop', LocalizeText('infostand.button.pettreat')),
                    ...shared
                ]);
            default:
                return compact([respectItem(), ...shared]);
        }
    };

    return (
        <ContextMenuView
            category={RoomObjectCategory.UNIT}
            classNames={['bezel-menu']}
            collapsable={false}
            maximumVerticalLeadRatio={0.05}
            objectId={avatarInfo.roomIndex}
            repositionKey={mode}
            showCaretIcon={false}
            boxGap={BEZEL_HEAD_GAP}
            headGap={BEZEL_HEAD_GAP}
            tallAvatarOffset={BEZEL_DROP}
            userType={RoomObjectType.PET}
            onClose={onClose}
        >
            <AvatarBezelMenu key={mode} items={buildItems()} title={avatarInfo.name} titleVariant="name" onEscape={onClose} />
        </ContextMenuView>
    );
};
