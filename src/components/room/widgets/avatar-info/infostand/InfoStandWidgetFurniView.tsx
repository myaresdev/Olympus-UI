import {
    CrackableDataType,
    CreateLinkEvent,
    GetRoomEngine,
    GetSoundManager,
    GroupInformationComposer,
    GroupInformationEvent,
    NowPlayingEvent,
    RoomControllerLevel,
    RoomObjectCategory,
    RoomObjectOperationType,
    RoomObjectVariable,
    RoomRemoveBackgroundComposer,
    RoomWidgetEnumItemExtradataParameter,
    RoomWidgetFurniInfoUsagePolicyEnum,
    SetObjectDataMessageComposer,
    SongInfoReceivedEvent,
    StringDataType
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { FaShoppingCart, FaUser } from 'react-icons/fa';
import {
    AvatarInfoFurni,
    GetConfigurationValue,
    GetGroupInformation,
    IPhotoData,
    isSafeExternalUrl,
    LocalizeText,
    SendMessageComposer
} from '../../../../../api';
import {
    LayoutBadgeImageView,
    LayoutCurrencyIcon,
    LayoutLimitedEditionCompactPlateView,
    LayoutRarityLevelView,
    LayoutRoomObjectImageView,
    UserProfileIconView
} from '../../../../../common';
import { useMessageEvent, useNitroEvent, useRareValues, useRoom, useWiredTools } from '../../../../../hooks';
import { NitroInput } from '../../../../../layout';
import { ImagePositionEditorView } from './ImagePositionEditorView';

interface InfoStandWidgetFurniViewProps {
    avatarInfo: AvatarInfoFurni;
    onClose: () => void;
}

const PICKUP_MODE_NONE: number = 0;
const PICKUP_MODE_EJECT: number = 1;
const PICKUP_MODE_FULL: number = 2;

export const InfoStandWidgetFurniView: FC<InfoStandWidgetFurniViewProps> = (props) => {
    const { avatarInfo = null, onClose = null } = props;
    const { roomSession = null } = useRoom();
    const { openInspectionForFurni, showInspectButton } = useWiredTools();
    const { getValue: getRareValue } = useRareValues();
    const rareValue = useMemo(() => (avatarInfo ? getRareValue(avatarInfo.spriteId) : null), [avatarInfo, getRareValue]);

    // Photos (interaction type external_image) carry their thumbnail URL in
    // the room object's stuff data; show the actual photo instead of the
    // generic furni sprite.
    const externalImagePhotoUrl = useMemo(() => {
        if (!avatarInfo || !roomSession) return null;

        const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, avatarInfo.id, avatarInfo.category);

        if (!roomObject || roomObject.type.indexOf('external_image') !== 0) return null;

        try {
            const photoData = JSON.parse(roomObject.model.getValue<string>(RoomObjectVariable.FURNITURE_DATA)) as IPhotoData;
            const photoUrl = photoData?.w ?? null;

            return photoUrl && isSafeExternalUrl(photoUrl) ? photoUrl : null;
        } catch {
            return null;
        }
    }, [avatarInfo, roomSession]);
    const descriptionsEnabled = GetConfigurationValue<boolean>('furni.descriptions.enabled', true);
    const [pickupMode, setPickupMode] = useState(0);
    const [canMove, setCanMove] = useState(false);
    const [canRotate, setCanRotate] = useState(false);
    const [canUse, setCanUse] = useState(false);
    const [canRemoveBackground, setCanRemoveBackground] = useState(false);
    const [furniKeys, setFurniKeys] = useState<string[]>([]);
    const [furniValues, setFurniValues] = useState<string[]>([]);
    const [customKeys, setCustomKeys] = useState<string[]>([]);
    const [customValues, setCustomValues] = useState<string[]>([]);
    const [isCrackable, setIsCrackable] = useState(false);
    const [crackableHits, setCrackableHits] = useState(0);
    const [crackableTarget, setCrackableTarget] = useState(0);
    const [godMode, setGodMode] = useState(false);
    const [groupName, setGroupName] = useState<string>(null);
    const [isJukeBox, setIsJukeBox] = useState<boolean>(false);
    const [isSongDisk, setIsSongDisk] = useState<boolean>(false);
    const [isBranded, setIsBranded] = useState<boolean>(false);
    const [showPositionEditor, setShowPositionEditor] = useState<boolean>(false);
    const [songId, setSongId] = useState<number>(-1);
    const [songName, setSongName] = useState<string>('');
    const [songCreator, setSongCreator] = useState<string>('');
    const showOwnerProfileIcon = useMemo(() => {
        const ownerName = (avatarInfo?.ownerName || '').trim().toLowerCase();

        return !!avatarInfo && avatarInfo.ownerId > 0 && ownerName !== 'builders club';
    }, [avatarInfo]);

    useNitroEvent<NowPlayingEvent>(
        NowPlayingEvent.NPE_SONG_CHANGED,
        (event) => {
            setSongId(event.id);
        },
        isJukeBox || isSongDisk
    );

    useNitroEvent<NowPlayingEvent>(
        SongInfoReceivedEvent.SIR_TRAX_SONG_INFO_RECEIVED,
        (event) => {
            if (event.id !== songId) return;

            const songInfo = GetSoundManager().musicController.getSongInfo(event.id);

            if (!songInfo) return;

            setSongName(songInfo.name);
            setSongCreator(songInfo.creator);
        },
        isJukeBox || isSongDisk
    );

    useEffect(() => {
        let pickupMode = PICKUP_MODE_NONE;
        let canMove = false;
        let canRotate = false;
        let canUse = false;
        let removeBackgroundAllowed = false;
        let furniKeyss: string[] = [];
        let furniValuess: string[] = [];
        let customKeyss: string[] = [];
        let customValuess: string[] = [];
        let isCrackable = false;
        let crackableHits = 0;
        let crackableTarget = 0;
        let godMode = false;
        let furniIsJukebox = false;
        let furniIsSongDisk = false;
        let furniSongId = -1;

        const isValidController = avatarInfo.roomControllerLevel >= RoomControllerLevel.GUEST;

        if (isValidController || avatarInfo.isOwner || avatarInfo.isRoomOwner || avatarInfo.isAnyRoomController) {
            canMove = true;
            canRotate = !avatarInfo.isWallItem;
            if (avatarInfo.roomControllerLevel >= RoomControllerLevel.MODERATOR) godMode = true;
            if (avatarInfo.maskType && avatarInfo.maskType.length) removeBackgroundAllowed = true;
        }

        if (
            avatarInfo.usagePolicy === RoomWidgetFurniInfoUsagePolicyEnum.EVERYBODY ||
            (avatarInfo.usagePolicy === RoomWidgetFurniInfoUsagePolicyEnum.CONTROLLER && isValidController) ||
            (avatarInfo.extraParam === RoomWidgetEnumItemExtradataParameter.JUKEBOX && isValidController) ||
            (avatarInfo.extraParam === RoomWidgetEnumItemExtradataParameter.USABLE_PRODUCT && isValidController)
        )
            canUse = true;

        if (avatarInfo.extraParam) {
            if (avatarInfo.extraParam === RoomWidgetEnumItemExtradataParameter.CRACKABLE_FURNI) {
                const stuffData = avatarInfo.stuffData as CrackableDataType;

                canUse = true;
                isCrackable = true;
                crackableHits = stuffData?.hits ?? 0;
                crackableTarget = stuffData?.target ?? 0;
            } else if (avatarInfo.extraParam === RoomWidgetEnumItemExtradataParameter.JUKEBOX) {
                const playlist = GetSoundManager().musicController.getRoomItemPlaylist();

                if (playlist) {
                    furniSongId = playlist.currentSongId;
                }

                furniIsJukebox = true;
            } else if (avatarInfo.extraParam.indexOf(RoomWidgetEnumItemExtradataParameter.SONGDISK) === 0) {
                furniSongId = parseInt(avatarInfo.extraParam.substr(RoomWidgetEnumItemExtradataParameter.SONGDISK.length));

                furniIsSongDisk = true;
            }

            if (godMode) {
                const extraParam = avatarInfo.extraParam.substr(RoomWidgetEnumItemExtradataParameter.BRANDING_OPTIONS.length);

                if (extraParam) {
                    const parts = extraParam.split('\t');

                    for (const part of parts) {
                        const value = part.split('=');

                        if (value && value.length === 2) {
                            furniKeyss.push(value[0]);
                            furniValuess.push(value[1]);
                        }
                    }
                }
            }
        }

        if (godMode) {
            const roomObject = GetRoomEngine().getRoomObject(
                roomSession.roomId,
                avatarInfo.id,
                avatarInfo.isWallItem ? RoomObjectCategory.WALL : RoomObjectCategory.FLOOR
            );

            if (roomObject) {
                const customVariables = roomObject.model.getValue<string[]>(RoomObjectVariable.FURNITURE_CUSTOM_VARIABLES);
                const furnitureData = roomObject.model.getValue<{ [index: string]: string }>(RoomObjectVariable.FURNITURE_DATA);

                if (customVariables && customVariables.length) {
                    for (const customVariable of customVariables) {
                        customKeyss.push(customVariable);
                        customValuess.push(furnitureData[customVariable] || '');
                    }
                }
            }
        }

        if (avatarInfo.isOwner || avatarInfo.isAnyRoomController) pickupMode = PICKUP_MODE_FULL;
        else if (avatarInfo.isRoomOwner || avatarInfo.roomControllerLevel >= RoomControllerLevel.GUILD_ADMIN) pickupMode = PICKUP_MODE_EJECT;

        if (avatarInfo.isStickie) pickupMode = PICKUP_MODE_NONE;

        setPickupMode(pickupMode);
        setCanMove(canMove);
        setCanRotate(canRotate);
        setCanUse(canUse);
        setCanRemoveBackground(removeBackgroundAllowed);
        setFurniKeys(furniKeyss);
        setFurniValues(furniValuess);
        setCustomKeys(customKeyss);
        setCustomValues(customValuess);
        setIsCrackable(isCrackable);
        setCrackableHits(crackableHits);
        setCrackableTarget(crackableTarget);
        setGodMode(godMode);
        setGroupName(null);
        setIsJukeBox(furniIsJukebox);
        setIsSongDisk(furniIsSongDisk);
        setSongId(furniSongId);
        setIsBranded(!!avatarInfo.extraParam && avatarInfo.extraParam.indexOf(RoomWidgetEnumItemExtradataParameter.BRANDING_OPTIONS) === 0);

        if (avatarInfo.groupId) SendMessageComposer(new GroupInformationComposer(avatarInfo.groupId, false));
    }, [roomSession, avatarInfo]);

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();

        if (!avatarInfo || avatarInfo.groupId !== parser.id || parser.flag) return;

        if (groupName) setGroupName(null);

        setGroupName(parser.title);
    });

    useEffect(() => {
        const songInfo = GetSoundManager().musicController.getSongInfo(songId);

        setSongName(songInfo?.name ?? '');
        setSongCreator(songInfo?.creator ?? '');
    }, [songId]);

    const onFurniSettingChange = useCallback(
        (index: number, value: string) => {
            const clone = Array.from(furniValues);

            clone[index] = value;

            setFurniValues(clone);
        },
        [furniValues]
    );

    const onCustomVariableChange = useCallback(
        (index: number, value: string) => {
            const clone = Array.from(customValues);

            clone[index] = value;

            setCustomValues(clone);
        },
        [customValues]
    );

    const getFurniSettingsAsString = useCallback(() => {
        if (furniKeys.length === 0 || furniValues.length === 0) return '';

        let data = '';

        let i = 0;

        while (i < furniKeys.length) {
            const key = furniKeys[i];
            const value = furniValues[i];

            data = data + (key + '=' + value + '\t');

            i++;
        }

        return data;
    }, [furniKeys, furniValues]);

    const getBrandingOffset = useCallback(
        (key: string): number => {
            const index = furniKeys.indexOf(key);
            if (index < 0) return 0;
            const value = parseInt(furniValues[index]);
            return isNaN(value) ? 0 : value;
        },
        [furniKeys, furniValues]
    );

    const hasBrandingOffsets = isBranded && furniKeys.indexOf('offsetX') >= 0;

    // Persist the position from the editor: rebuild the branding map with the
    // new offsets and send it (same path as Save), then reflect it in the fields.
    const savePositionEditor = useCallback(
        (x: number, y: number, z: number, scale: number, alpha: number) => {
            const map = new Map<string, string>();
            const clone = Array.from(furniValues);
            let hasScale = false;
            let hasAlpha = false;

            for (let i = 0; i < furniKeys.length; i++) {
                const key = furniKeys[i];
                let value = furniValues[i];

                if (key === 'offsetX') value = String(x);
                else if (key === 'offsetY') value = String(y);
                else if (key === 'offsetZ') value = String(z);
                else if (key === 'scale') {
                    value = String(scale);
                    hasScale = true;
                } else if (key === 'alpha') {
                    value = String(alpha);
                    hasAlpha = true;
                }

                clone[i] = value;
                map.set(key, value);
            }

            // older branding furni may not carry scale/alpha keys yet — always send them
            if (!hasScale) map.set('scale', String(scale));
            if (!hasAlpha) map.set('alpha', String(alpha));

            GetRoomEngine().modifyRoomObjectDataWithMap(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_SAVE_STUFF_DATA, map);
            setFurniValues(clone);
        },
        [avatarInfo, furniKeys, furniValues]
    );

    const processButtonAction = useCallback(
        (action: string) => {
            if (!action || action === '') return;

            let objectData: string = null;

            switch (action) {
                case 'buy_one':
                    CreateLinkEvent(`catalog/open/offerId/${avatarInfo.purchaseOfferId}`);
                    return;
                case 'move':
                    GetRoomEngine().processRoomObjectOperation(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_MOVE);
                    break;
                case 'rotate':
                    GetRoomEngine().processRoomObjectOperation(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_ROTATE_POSITIVE);
                    break;
                case 'pickup':
                    if (pickupMode === PICKUP_MODE_FULL) {
                        GetRoomEngine().processRoomObjectOperation(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_PICKUP);
                    } else {
                        GetRoomEngine().processRoomObjectOperation(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_EJECT);
                    }
                    break;
                case 'use':
                    GetRoomEngine().useRoomObject(avatarInfo.id, avatarInfo.category);
                    break;
                case 'remove_background':
                    SendMessageComposer(new RoomRemoveBackgroundComposer());
                    break;
                case 'save_branding_configuration': {
                    const mapData = new Map<string, string>();
                    const dataParts = getFurniSettingsAsString().split('\t');

                    if (dataParts) {
                        for (const part of dataParts) {
                            const [key, value] = part.split('=', 2);

                            mapData.set(key, value);
                        }
                    }

                    GetRoomEngine().modifyRoomObjectDataWithMap(avatarInfo.id, avatarInfo.category, RoomObjectOperationType.OBJECT_SAVE_STUFF_DATA, mapData);
                    break;
                }
                case 'save_custom_variables': {
                    const map = new Map();

                    for (let i = 0; i < customKeys.length; i++) {
                        const key = customKeys[i];
                        const value = customValues[i];

                        if (key && key.length && value && value.length) map.set(key, value);
                    }

                    SendMessageComposer(new SetObjectDataMessageComposer(avatarInfo.id, map));
                    break;
                }
            }
        },
        [avatarInfo, pickupMode, customKeys, customValues, getFurniSettingsAsString]
    );

    const getGroupBadgeCode = useCallback(() => {
        const stringDataType = avatarInfo.stuffData as StringDataType;

        if (!stringDataType || !(stringDataType instanceof StringDataType)) return null;

        return stringDataType.getValue(2);
    }, [avatarInfo]);

    if (!avatarInfo) return null;

    const fieldRows = (keys: string[], values: string[], onChange: (index: number, value: string) => void) =>
        keys.map((key, index) => (
            <label key={key} className="nitro-furni-stand__field">
                <span className="nitro-furni-stand__field-label">{key}</span>
                <NitroInput
                    type="text"
                    className="nitro-furni-stand__field-input"
                    value={values[index]}
                    onChange={(event) => onChange(index, event.target.value)}
                />
            </label>
        ));

    return (
        <div className="nitro-furni-stand-wrap">
            <div className="nitro-furni-stand">
                <button type="button" className="nitro-furni-stand__close" aria-label="Close" onClick={onClose} />
                {!isBranded && (
                    <div className="nitro-furni-stand__stage">
                        {externalImagePhotoUrl ? (
                            <img alt="" className="nitro-furni-stand__photo" draggable={false} src={externalImagePhotoUrl} />
                        ) : (
                            <LayoutRoomObjectImageView
                                category={avatarInfo.category}
                                objectId={avatarInfo.id}
                                roomId={roomSession.roomId}
                                style={{ maxWidth: 96, maxHeight: 96, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }}
                            />
                        )}
                        {avatarInfo.stuffData.isUnique && (
                            <div className="nitro-furni-stand__plate">
                                <LayoutLimitedEditionCompactPlateView
                                    uniqueNumber={avatarInfo.stuffData.uniqueNumber}
                                    uniqueSeries={avatarInfo.stuffData.uniqueSeries}
                                />
                            </div>
                        )}
                        {avatarInfo.stuffData.rarityLevel > -1 && (
                            <div className="nitro-furni-stand__plate">
                                <LayoutRarityLevelView level={avatarInfo.stuffData.rarityLevel} />
                            </div>
                        )}
                    </div>
                )}
                <div className="nitro-furni-stand__body">
                    <span className="nitro-furni-stand__name" title={avatarInfo.name}>
                        {avatarInfo.name}
                    </span>
                    {avatarInfo.description && descriptionsEnabled && <p className="nitro-furni-stand__desc">{avatarInfo.description}</p>}
                    <div className="nitro-furni-stand__chips">
                        <div className="nitro-furni-stand__chip">
                            {showOwnerProfileIcon ? <UserProfileIconView userId={avatarInfo.ownerId} /> : <FaUser className="nitro-furni-stand__chip-icon" />}
                            <span className="nitro-furni-stand__chip-value">{LocalizeText('furni.owner', ['name'], [avatarInfo.ownerName])}</span>
                        </div>
                        {avatarInfo.purchaseOfferId > 0 && (
                            <button
                                type="button"
                                className="nitro-furni-stand__chip nitro-furni-stand__chip--accent"
                                onClick={() => processButtonAction('buy_one')}
                            >
                                <FaShoppingCart className="nitro-furni-stand__chip-icon" />
                                <span className="nitro-furni-stand__chip-value">{LocalizeText('infostand.button.buy')}</span>
                            </button>
                        )}
                        {avatarInfo.groupId > 0 && (
                            <button type="button" className="nitro-furni-stand__chip" onClick={() => GetGroupInformation(avatarInfo.groupId)}>
                                <LayoutBadgeImageView badgeCode={getGroupBadgeCode()} isGroup={true} />
                                <span className="nitro-furni-stand__chip-value">{groupName}</span>
                            </button>
                        )}
                        {rareValue && rareValue.points > 0 && (
                            <button type="button" className="nitro-furni-stand__chip" onClick={() => CreateLinkEvent('rare-values/toggle')}>
                                <span className="nitro-furni-stand__chip-label">{LocalizeText('rarevalues.infostand.label')}</span>
                                <span className="nitro-furni-stand__chip-value">
                                    {rareValue.points}
                                    <LayoutCurrencyIcon type={rareValue.pointsType} />
                                </span>
                            </button>
                        )}
                        {isCrackable && (
                            <div className="nitro-furni-stand__chip">
                                <span className="nitro-furni-stand__chip-value">
                                    {LocalizeText(
                                        'infostand.crackable_furni.hits_remaining',
                                        ['hits', 'target'],
                                        [(crackableHits ?? 0).toString(), (crackableTarget ?? 0).toString()]
                                    )}
                                </span>
                            </div>
                        )}
                        {(isJukeBox || isSongDisk) && (
                            <div className="nitro-furni-stand__chip">
                                <div className="icon disk-icon" />
                                <span className="nitro-furni-stand__chip-value">
                                    {songId === -1 ? LocalizeText('infostand.jukebox.text.not.playing') : [songName, songCreator].filter(Boolean).join(' · ')}
                                </span>
                            </div>
                        )}
                    </div>
                    {godMode && furniKeys.length > 0 && (
                        <div className="nitro-furni-stand__fields">{fieldRows(furniKeys, furniValues, onFurniSettingChange)}</div>
                    )}
                    {customKeys.length > 0 && <div className="nitro-furni-stand__fields">{fieldRows(customKeys, customValues, onCustomVariableChange)}</div>}
                </div>
            </div>
            <div className="nitro-furni-stand__actions">
                {showInspectButton && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => openInspectionForFurni(avatarInfo.id, avatarInfo.category)}>
                        Inspect
                    </button>
                )}
                {canMove && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => processButtonAction('move')}>
                        {LocalizeText('infostand.button.move')}
                    </button>
                )}
                {canRotate && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => processButtonAction('rotate')}>
                        {LocalizeText('infostand.button.rotate')}
                    </button>
                )}
                {pickupMode !== PICKUP_MODE_NONE && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => processButtonAction('pickup')}>
                        {LocalizeText(pickupMode === PICKUP_MODE_EJECT ? 'infostand.button.eject' : 'infostand.button.pickup')}
                    </button>
                )}
                {canUse && (
                    <button type="button" className="nitro-furni-stand__pill nitro-furni-stand__pill--accent" onClick={() => processButtonAction('use')}>
                        {LocalizeText('infostand.button.use')}
                    </button>
                )}
                {canRemoveBackground && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => processButtonAction('remove_background')}>
                        {LocalizeText('infostand.button.remove_background')}
                    </button>
                )}
                {hasBrandingOffsets && (
                    <button type="button" className="nitro-furni-stand__pill" onClick={() => setShowPositionEditor(true)}>
                        {LocalizeText('image.position.editor.button')}
                    </button>
                )}
                {furniKeys.length > 0 && furniValues.length > 0 && furniKeys.length === furniValues.length && (
                    <button
                        type="button"
                        className="nitro-furni-stand__pill nitro-furni-stand__pill--accent"
                        onClick={() => processButtonAction('save_branding_configuration')}
                    >
                        {LocalizeText('save')}
                    </button>
                )}
                {customKeys.length > 0 && customValues.length > 0 && customKeys.length === customValues.length && (
                    <button
                        type="button"
                        className="nitro-furni-stand__pill nitro-furni-stand__pill--accent"
                        onClick={() => processButtonAction('save_custom_variables')}
                    >
                        {LocalizeText('save')}
                    </button>
                )}
            </div>
            {showPositionEditor && (
                <ImagePositionEditorView
                    roomId={roomSession.roomId}
                    objectId={avatarInfo.id}
                    isWallItem={avatarInfo.isWallItem}
                    initialX={getBrandingOffset('offsetX')}
                    initialY={getBrandingOffset('offsetY')}
                    initialZ={getBrandingOffset('offsetZ')}
                    initialScale={getBrandingOffset('scale') || 100}
                    initialAlpha={furniKeys.indexOf('alpha') >= 0 ? getBrandingOffset('alpha') : 100}
                    onClose={() => setShowPositionEditor(false)}
                    onSave={savePositionEditor}
                />
            )}
        </div>
    );
};
