import { CreateLinkEvent, PetRespectComposer, PetType } from '@olympus/renderer';
import { FC, useCallback, useEffect, useState } from 'react';
import { AvatarInfoPet, ConvertSeconds, GetConfigurationValue, LocalizeText, SendMessageComposer } from '../../../../../api';
import { LayoutCounterTimeView, LayoutPetImageView, LayoutRarityLevelView, UserProfileIconView } from '../../../../../common';
import { useRoom, useSessionInfo } from '../../../../../hooks';

interface InfoStandWidgetPetViewProps {
    avatarInfo: AvatarInfoPet;
    onClose: () => void;
}

const ratio = (value: number, maximum: number) => (maximum > 0 ? Math.max(0, Math.min(1, value / maximum)) : 0);

const PetMeter: FC<{ kind: string; label: string; value: string; fraction: number }> = ({ kind, label, value, fraction }) => (
    <div className={`nitro-furni-stand__meter nitro-furni-stand__meter--${kind}`}>
        <span className="nitro-furni-stand__meter-label">{label}</span>
        <span className="nitro-furni-stand__meter-value">{value}</span>
        <div className="nitro-furni-stand__meter-track">
            <div className="nitro-furni-stand__meter-fill" style={{ width: `${Math.round(fraction * 100)}%` }} />
        </div>
    </div>
);

/* hh:mm:ss out of ConvertSeconds' d:hh:mm:ss. */
const clockOf = (seconds: number) => ConvertSeconds(seconds).split(':').slice(1).join(':');

export const InfoStandWidgetPetView: FC<InfoStandWidgetPetViewProps> = ({ avatarInfo, onClose }) => {
    const [remainingGrowTime, setRemainingGrowTime] = useState(0);
    const [remainingTimeToLive, setRemainingTimeToLive] = useState(0);
    const { roomSession = null } = useRoom();
    const { petRespectRemaining = 0, respectPet = null } = useSessionInfo();
    const isMonsterplant = avatarInfo?.petType === PetType.MONSTERPLANT;

    useEffect(() => {
        setRemainingGrowTime(avatarInfo?.remainingGrowTime || 0);
        setRemainingTimeToLive(avatarInfo?.remainingTimeToLive || 0);
    }, [avatarInfo]);

    useEffect(() => {
        if (!isMonsterplant || avatarInfo.dead) return;

        const interval = setInterval(() => {
            setRemainingGrowTime((prev) => (prev <= 0 ? 0 : prev - 1));
            setRemainingTimeToLive((prev) => (prev <= 0 ? 0 : prev - 1));
        }, 1000);

        return () => clearInterval(interval);
    }, [avatarInfo, isMonsterplant]);

    const processButtonAction = useCallback(
        async (action: string) => {
            let hideMenu = true;

            switch (action) {
                case 'respect':
                    await respectPet(avatarInfo.id);
                    if (petRespectRemaining - 1 >= 1) hideMenu = false;
                    break;
                case 'buyfood':
                    CreateLinkEvent('catalog/open/' + GetConfigurationValue('catalog.links')['pets.buy_food']);
                    break;
                case 'train':
                    roomSession?.requestPetCommands(avatarInfo.id);
                    break;
                case 'treat':
                    SendMessageComposer(new PetRespectComposer(avatarInfo.id));
                    break;
                case 'compost':
                    roomSession?.compostPlant(avatarInfo.id);
                    break;
                case 'pick_up':
                    roomSession?.pickupPet(avatarInfo.id);
                    break;
            }

            if (hideMenu) onClose();
        },
        [avatarInfo, petRespectRemaining, respectPet, roomSession, onClose]
    );

    if (!avatarInfo) return null;

    const buttons = [
        { action: 'buyfood', label: LocalizeText('infostand.button.buyfood'), show: !isMonsterplant },
        { action: 'train', label: LocalizeText('infostand.button.train'), show: avatarInfo.isOwner && !isMonsterplant },
        {
            action: 'treat',
            label: LocalizeText('infostand.button.pettreat'),
            show: !avatarInfo.dead && isMonsterplant && ratio(avatarInfo.energy, avatarInfo.maximumEnergy) < 0.98
        },
        { action: 'compost', label: LocalizeText('infostand.button.compost'), show: roomSession?.isRoomOwner && isMonsterplant },
        { action: 'pick_up', label: LocalizeText('inventory.pets.pickup'), show: avatarInfo.isOwner },
        {
            action: 'respect',
            label: LocalizeText('infostand.button.petrespect', ['count'], [petRespectRemaining.toString()]),
            show: petRespectRemaining > 0 && !isMonsterplant,
            accent: true
        }
    ].filter((button) => button.show);

    const alive = !avatarInfo.dead;

    return (
        <div className="nitro-furni-stand-wrap nitro-pet-stand-wrap">
            <div className="nitro-furni-stand">
                <button type="button" className="nitro-furni-stand__close" aria-label={LocalizeText('generic.close')} onClick={onClose} />
                <div className="nitro-furni-stand__stage">
                    <LayoutPetImageView direction={4} figure={avatarInfo.petFigure} posture={avatarInfo.posture} />
                    {isMonsterplant && (
                        <div className="nitro-furni-stand__plate">
                            <LayoutRarityLevelView level={avatarInfo.rarityLevel} />
                        </div>
                    )}
                </div>
                <div className="nitro-furni-stand__body">
                    <span className="nitro-furni-stand__name" title={avatarInfo.name}>
                        {avatarInfo.name}
                    </span>
                    <p className="nitro-furni-stand__desc">{LocalizeText(`pet.breed.${avatarInfo.petType}.${avatarInfo.petBreed}`)}</p>
                    <div className="nitro-furni-stand__meters">
                        {isMonsterplant ? (
                            <>
                                <PetMeter
                                    kind="wellbeing"
                                    label={LocalizeText('infostand.pet.text.wellbeing')}
                                    value={alive && remainingTimeToLive > 0 ? clockOf(remainingTimeToLive) : '00:00:00'}
                                    fraction={alive ? ratio(remainingTimeToLive, avatarInfo.maximumTimeToLive) : 0}
                                />
                                {remainingGrowTime > 0 && (
                                    <div className="nitro-furni-stand__meter">
                                        <span className="nitro-furni-stand__meter-label">{LocalizeText('infostand.pet.text.growth')}</span>
                                        <LayoutCounterTimeView
                                            day={ConvertSeconds(remainingGrowTime).split(':')[0]}
                                            hour={ConvertSeconds(remainingGrowTime).split(':')[1]}
                                            minutes={ConvertSeconds(remainingGrowTime).split(':')[2]}
                                            seconds={ConvertSeconds(remainingGrowTime).split(':')[3]}
                                        />
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                <PetMeter
                                    kind="happiness"
                                    label={LocalizeText('infostand.pet.text.happiness')}
                                    value={`${avatarInfo.happyness}/${avatarInfo.maximumHappyness}`}
                                    fraction={ratio(avatarInfo.happyness, avatarInfo.maximumHappyness)}
                                />
                                <PetMeter
                                    kind="experience"
                                    label={LocalizeText('infostand.pet.text.experience')}
                                    value={`${avatarInfo.experience}/${avatarInfo.levelExperienceGoal}`}
                                    fraction={ratio(avatarInfo.experience, avatarInfo.levelExperienceGoal)}
                                />
                                <PetMeter
                                    kind="energy"
                                    label={LocalizeText('infostand.pet.text.energy')}
                                    value={`${avatarInfo.energy}/${avatarInfo.maximumEnergy}`}
                                    fraction={ratio(avatarInfo.energy, avatarInfo.maximumEnergy)}
                                />
                            </>
                        )}
                    </div>
                    <div className="nitro-furni-stand__chips">
                        {alive && (
                            <div className="nitro-furni-stand__chip">
                                <span className="nitro-furni-stand__chip-value">
                                    {LocalizeText('pet.level', ['level', 'maxlevel'], [avatarInfo.level.toString(), avatarInfo.maximumLevel.toString()])}
                                </span>
                            </div>
                        )}
                        {isMonsterplant ? (
                            <div className="nitro-furni-stand__chip">
                                <span className="nitro-furni-stand__chip-value">
                                    {LocalizeText(
                                        'infostand.pet.text.raritylevel',
                                        ['level'],
                                        [LocalizeText(`infostand.pet.raritylevel.${avatarInfo.rarityLevel}`)]
                                    )}
                                </span>
                            </div>
                        ) : (
                            <div className="nitro-furni-stand__chip">
                                <span className="nitro-furni-stand__chip-value">
                                    {LocalizeText('infostand.text.petrespect', ['count'], [avatarInfo.respect.toString()])}
                                </span>
                            </div>
                        )}
                        <div className="nitro-furni-stand__chip">
                            <span className="nitro-furni-stand__chip-value">{LocalizeText('pet.age', ['age'], [avatarInfo.age.toString()])}</span>
                        </div>
                        <div className="nitro-furni-stand__chip">
                            <UserProfileIconView userId={avatarInfo.ownerId} />
                            <span className="nitro-furni-stand__chip-value">{LocalizeText('infostand.text.petowner', ['name'], [avatarInfo.ownerName])}</span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="nitro-furni-stand__actions">
                {buttons.map((button) => (
                    <button
                        key={button.action}
                        type="button"
                        className={`nitro-furni-stand__pill${button.accent ? ' nitro-furni-stand__pill--accent' : ''}`}
                        onClick={() => processButtonAction(button.action)}
                    >
                        {button.label}
                    </button>
                ))}
            </div>
        </div>
    );
};
