import {
    CreateLinkEvent,
    PetRespectComposer,
    PetType,
    RoomObjectCategory,
    RoomObjectType,
    RoomObjectVariable,
    RoomUnitGiveHandItemPetComposer
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { AvatarInfoPet, GetConfigurationValue, GetOwnRoomObject, LocalizeText, SendMessageComposer } from '../../../../../api';
import { useRoom, useSessionInfo } from '../../../../../hooks';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { AvatarBezelMenu, BezelItem } from './AvatarBezelMenu';
import { BEZEL_DROP, BEZEL_HEAD_GAP } from './AvatarInfoWidgetOwnAvatarView';

interface AvatarInfoWidgetOwnPetViewProps {
    avatarInfo: AvatarInfoPet;
    onClose: () => void;
}

const MODE_NORMAL: number = 0;
const MODE_SADDLED_UP: number = 1;
const MODE_RIDING: number = 2;
const MODE_MONSTER_PLANT: number = 3;

const BREEDABLE_PET_TYPES = [PetType.BEAR, PetType.TERRIER, PetType.CAT, PetType.DOG, PetType.PIG];

export const AvatarInfoWidgetOwnPetView: FC<AvatarInfoWidgetOwnPetViewProps> = (props) => {
    const { avatarInfo = null, onClose = null } = props;
    const [mode, setMode] = useState(MODE_NORMAL);
    const { roomSession = null, isHandItemBlocked = false } = useRoom();
    const { petRespectRemaining = 0, respectPet = null } = useSessionInfo();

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
            case 'train':
                roomSession.requestPetCommands(avatarInfo.id);
                break;
            case 'pick_up':
                roomSession.pickupPet(avatarInfo.id);
                break;
            case 'mount':
                roomSession.mountPet(avatarInfo.id);
                break;
            case 'toggle_riding_permission':
                roomSession.togglePetRiding(avatarInfo.id);
                break;
            case 'toggle_breeding_permission':
                roomSession.togglePetBreeding(avatarInfo.id);
                break;
            case 'dismount':
                roomSession.dismountPet(avatarInfo.id);
                break;
            case 'saddle_off':
                roomSession.removePetSaddle(avatarInfo.id);
                break;
            case 'breed':
                /* Classic pets breed on a nest, monsterplants through the seed
                   dialog the server opens: the button itself sends nothing, as
                   in the original client. */
                break;
            case 'harvest':
                roomSession.harvestPet(avatarInfo.id);
                break;
            case 'revive':
                break;
            case 'compost':
                roomSession.compostPlant(avatarInfo.id);
                break;
            case 'buy_saddle':
                CreateLinkEvent('catalog/open/' + GetConfigurationValue('catalog.links')['pets.buy_saddle']);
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

    const item = (id: string, icon: BezelItem['icon'], label: string, extra: Partial<BezelItem> = {}): BezelItem => ({
        id,
        icon,
        label,
        onClick: () => processAction(id),
        ...extra
    });
    const compact = (entries: unknown[]) => entries.filter(Boolean) as BezelItem[];

    const respectItem = () =>
        petRespectRemaining > 0 && item('respect', 'hand', LocalizeText('infostand.button.petrespect', ['count'], [petRespectRemaining.toString()]));
    const trainItem = () => item('train', 'paw', LocalizeText('infostand.button.train'));
    const pickUpItem = () => item('pick_up', 'box', LocalizeText('infostand.button.pickup'));
    const handItemItem = () => canGiveHandItem && item('pass_hand_item', 'gift', LocalizeText('infostand.button.pass_hand_item'));
    const toggleItem = (id: string, enabled: boolean, label: string) => item(id, enabled ? 'key' : 'lock', label);

    const buildItems = (): BezelItem[] => {
        switch (mode) {
            case MODE_SADDLED_UP:
                return compact([
                    item('mount', 'horseshoe', LocalizeText('infostand.button.mount')),
                    toggleItem('toggle_riding_permission', !!avatarInfo.publiclyRideable, LocalizeText('infostand.button.toggle_riding_permission')),
                    respectItem(),
                    trainItem(),
                    pickUpItem(),
                    item('saddle_off', 'swap', LocalizeText('infostand.button.saddleoff')),
                    handItemItem()
                ]);
            case MODE_RIDING:
                return compact([item('dismount', 'stand', LocalizeText('infostand.button.dismount')), respectItem(), handItemItem()]);
            case MODE_MONSTER_PLANT: {
                const canBreed = !avatarInfo.dead && avatarInfo.level === avatarInfo.maximumLevel && avatarInfo.breedable;

                return compact([
                    pickUpItem(),
                    avatarInfo.dead && item('revive', 'bolt', LocalizeText('infostand.button.revive')),
                    roomSession.isRoomOwner && item('compost', 'leaf', LocalizeText('infostand.button.compost')),
                    !avatarInfo.dead && avatarInfo.energy / avatarInfo.maximumEnergy < 0.98 && item('treat', 'drop', LocalizeText('infostand.button.pettreat')),
                    canBreed &&
                        toggleItem('toggle_breeding_permission', avatarInfo.publiclyBreedable, LocalizeText('infostand.button.toggle_breeding_permission')),
                    canBreed && item('breed', 'heart', LocalizeText('infostand.button.breed')),
                    handItemItem()
                ]);
            }
            default:
                return compact([
                    respectItem(),
                    trainItem(),
                    pickUpItem(),
                    avatarInfo.petType === PetType.HORSE && item('buy_saddle', 'cart', LocalizeText('infostand.button.buy_saddle')),
                    BREEDABLE_PET_TYPES.indexOf(avatarInfo.petType) > -1 && item('breed', 'heart', LocalizeText('infostand.button.breed')),
                    handItemItem()
                ]);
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
