import {
    GetSessionDataManager,
    RelationshipStatusInfoEvent,
    RelationshipStatusInfoMessageParser,
    RoomSessionFavoriteGroupUpdateEvent,
    RoomSessionUserBadgesEvent,
    RoomSessionUserFigureUpdateEvent,
    UserRelationshipsComposer
} from '@olympus/renderer';
import React, { CSSProperties, Dispatch, FC, FocusEvent, KeyboardEvent, SetStateAction, useCallback, useEffect, useState } from 'react';
import { FaChevronRight, FaHome, FaPencilAlt, FaStar, FaUsers } from 'react-icons/fa';
import {
    AvatarInfoUser,
    CloneObject,
    CreateLinkEvent,
    GetConfigurationValue,
    GetGroupInformation,
    GetUserProfile,
    LocalizeText,
    localizeWithFallback,
    SendMessageComposer
} from '../../../../../api';
import { Base, Column, LayoutAvatarImageView, LayoutBadgeImageView, Text, UserIdentityView } from '../../../../../common';
import { useDevicePixelRatio, useGroupBadge, useMessageEvent, useNitroEvent, useRoom } from '../../../../../hooks';
import { BackgroundsView } from '../../../../backgrounds/BackgroundsView';
import { InfoStandBadgeSlotView } from './InfoStandBadgeSlotView';
import { getInfostandFigure, useInfostandZoom } from './InfoStandFigureScale';
import { InfoStandWidgetUserRelationshipsView } from './InfoStandWidgetUserRelationshipsView';
import { InfoStandWidgetUserTagsView } from './InfoStandWidgetUserTagsView';

// The card's own labels are not in every ExternalTexts set; fall back to English.
const infostandText = (key: string, fallback: string) => {
    const text = LocalizeText(key);

    return text !== key ? text : fallback;
};

interface InfoStandWidgetUserViewProps {
    avatarInfo: AvatarInfoUser;
    setAvatarInfo: Dispatch<SetStateAction<AvatarInfoUser>>;
    onClose: () => void;
}

export const InfoStandWidgetUserView: FC<InfoStandWidgetUserViewProps> = (props) => {
    const { avatarInfo = null, setAvatarInfo = null, onClose = null } = props;
    const [motto, setMotto] = useState<string>(null);
    const [isEditingMotto, setIsEditingMotto] = useState(false);
    const [relationships, setRelationships] = useState<RelationshipStatusInfoMessageParser>(null);
    const [backgroundId, setBackgroundId] = useState<number>(null);
    const [standId, setStandId] = useState<number>(null);
    const [overlayId, setOverlayId] = useState<number>(null);
    const [cardBackgroundId, setCardBackgroundId] = useState<number>(null);
    const [borderId, setBorderId] = useState<number>(null);
    const [isVisible, setIsVisible] = useState(false);
    const { roomSession = null } = useRoom();
    // Reactive: follows the group badge cache, which the snapshot in avatarInfo does not.
    const liveGroupBadgeId = useGroupBadge(avatarInfo?.groupId ?? -1);

    const infostandBackgroundClass = `background-${backgroundId ?? 'default'}`;
    const infostandStandClass = `stand-${standId ?? 'default'}`;
    const infostandOverlayClass = `overlay-${overlayId ?? 'default'}`;
    const infostandCardBackgroundClass = cardBackgroundId ? `card-background-${cardBackgroundId}` : '';
    const infostandBorderClass = borderId ? `border-${borderId}` : '';
    // The lit stage (spotlight and light pool) is the look for an unpersonalised card; any
    // picked background, stand or overlay replaces it instead of being drawn on top of it.
    const hasCustomLook = [backgroundId, standId, overlayId].some((id) => (id ?? 0) > 0);
    // As on the avatar editor stage: a whole number of device pixels per sprite pixel,
    // nearest to the room's 2x, stepping down until the figure fits the stage.
    const devicePixelRatio = useDevicePixelRatio() || 1;
    const laptopZoom = useInfostandZoom();
    const { pixels: figurePixels, scale: figureScale } = getInfostandFigure(devicePixelRatio, laptopZoom);
    const handleProfileClick = useCallback(() => {
        GetUserProfile(avatarInfo.webID);
    }, [avatarInfo.webID]);

    const handleEditClick = useCallback((event: React.MouseEvent) => {
        event.stopPropagation();
        setIsVisible((prev) => !prev);
    }, []);

    const saveMotto = (motto: string) => {
        if (!isEditingMotto || motto.length > mottoMaxLength || !roomSession) return;

        roomSession.sendMottoMessage(motto);
        setIsEditingMotto(false);
    };

    const onMottoBlur = (event: FocusEvent<HTMLInputElement>) => saveMotto(event.target.value);

    const onMottoKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        event.stopPropagation();

        switch (event.key) {
            case 'Enter':
                saveMotto((event.target as HTMLInputElement).value);
                return;
        }
    };

    useNitroEvent<RoomSessionUserBadgesEvent>(RoomSessionUserBadgesEvent.RSUBE_BADGES, (event) => {
        if (!avatarInfo || avatarInfo.webID !== event.userId) return;

        // Deduplicate badges from server
        const seen = new Set<string>();
        const dedupedBadges = event.badges.map((code) => {
            if (!code || seen.has(code)) return '';
            seen.add(code);
            return code;
        });

        const oldBadges = avatarInfo.badges.join('');

        if (oldBadges === dedupedBadges.join('')) return;

        setAvatarInfo((prevValue) => {
            if (!prevValue) return prevValue;

            const newValue = CloneObject(prevValue);
            newValue.badges = dedupedBadges;
            return newValue;
        });
    });

    useNitroEvent<RoomSessionUserFigureUpdateEvent>(RoomSessionUserFigureUpdateEvent.USER_FIGURE, (event) => {
        if (!avatarInfo || avatarInfo.roomIndex !== event.roomIndex) return;

        setAvatarInfo((prevValue) => {
            if (!prevValue) return prevValue;

            const newValue = CloneObject(prevValue);
            newValue.figure = event.figure;
            newValue.motto = event.customInfo;
            newValue.achievementScore = event.activityPoints;
            newValue.nickIcon = event.nickIcon;
            newValue.prefixText = event.prefixText;
            newValue.prefixColor = event.prefixColor;
            newValue.prefixIcon = event.prefixIcon;
            newValue.prefixEffect = event.prefixEffect;
            newValue.displayOrder = event.displayOrder;
            newValue.backgroundId = event.backgroundId;
            newValue.standId = event.standId;
            newValue.overlayId = event.overlayId;
            newValue.cardBackgroundId = event.cardBackgroundId ?? 0;
            newValue.borderId = event.borderId ?? 0;
            return newValue;
        });
    });

    useNitroEvent<RoomSessionFavoriteGroupUpdateEvent>(RoomSessionFavoriteGroupUpdateEvent.FAVOURITE_GROUP_UPDATE, (event) => {
        if (!avatarInfo || avatarInfo.roomIndex !== event.roomIndex) return;

        setAvatarInfo((prevValue) => {
            if (!prevValue) return prevValue;

            const newValue = CloneObject(prevValue);
            const clearGroup = event.status === -1 || event.habboGroupId <= 0;

            newValue.groupId = clearGroup ? -1 : event.habboGroupId;
            newValue.groupName = clearGroup ? null : event.habboGroupName;
            newValue.groupBadgeId = clearGroup ? null : GetSessionDataManager().getGroupBadge(event.habboGroupId);
            return newValue;
        });
    });

    useMessageEvent<RelationshipStatusInfoEvent>(RelationshipStatusInfoEvent, (event) => {
        const parser = event.getParser();

        if (!avatarInfo || avatarInfo.webID !== parser.userId) return;

        setRelationships(parser);
    });

    useEffect(() => {
        setIsEditingMotto(false);
        setMotto(avatarInfo.motto);
        setBackgroundId(avatarInfo.backgroundId);
        setStandId(avatarInfo.standId);
        setOverlayId(avatarInfo.overlayId);
        setCardBackgroundId(avatarInfo.cardBackgroundId ?? 0);
        setBorderId(avatarInfo.borderId ?? 0);

        SendMessageComposer(new UserRelationshipsComposer(avatarInfo.webID));

        return () => {
            setRelationships(null);
        };
    }, [avatarInfo]);

    if (!avatarInfo) return null;

    const isOwnUser = avatarInfo.type === AvatarInfoUser.OWN_USER;
    const mottoMaxLength = GetConfigurationValue<number>('motto.max.length', 38);
    const showAchievementScore = GetConfigurationValue<boolean>('activity.point.display.enabled', true);
    const badgeSlots = Array.from({ length: GetConfigurationValue<number>('user.badges.max.slots', 8) }, (_, slotIndex) => slotIndex);
    const hasGroup = avatarInfo.groupId > 0;
    const groupBadgeId = liveGroupBadgeId || avatarInfo.groupBadgeId;

    return (
        <>
            <div className={`nitro-infostand nitro-infostand--user pointer-events-auto z-30 profile-card-background ${infostandCardBackgroundClass}`} style={{ '--infostand-figure-scale': figureScale } as CSSProperties}>
                {borderId ? <Base className={`infostand-border ${infostandBorderClass}`} /> : null}
                <button type="button" className="nitro-infostand__close" aria-label="Close" onClick={onClose} />
                <div className="nitro-infostand__stage">
                    <button
                        type="button"
                        className="nitro-infostand__home"
                        aria-label={LocalizeText('infostand.profile.link.tooltip')}
                        onClick={handleProfileClick}
                    >
                        <FaHome />
                    </button>
                    <div className={`nitro-infostand__avatar-well profile-background ${infostandBackgroundClass}${hasCustomLook ? ' is-custom' : ''}`} onClick={handleProfileClick}>
                        <Base position="absolute" className={`profile-stand ${infostandStandClass}`} />
                        <LayoutAvatarImageView direction={2} figure={avatarInfo.figure} pixelScale={figurePixels} />
                        <Base position="absolute" className={`profile-overlay ${infostandOverlayClass}`} />
                    </div>
                    {isOwnUser && (
                        <Base
                            className="background-edit-icon background-edit-position"
                            style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                            onClick={handleEditClick}
                            aria-label="Edit profile background"
                        />
                    )}
                </div>
                <div className="nitro-infostand__body">
                    <div className="nitro-infostand__title-row">
                        <button type="button" className="nitro-infostand__profile-link" onClick={handleProfileClick}>
                            <UserIdentityView
                                className="nitro-infostand__identity"
                                displayOrder={avatarInfo.displayOrder}
                                nameClassName="nitro-infostand__name"
                                nickIcon={avatarInfo.nickIcon}
                                prefixColor={avatarInfo.prefixColor}
                                prefixEffect={avatarInfo.prefixEffect}
                                prefixFont={avatarInfo.prefixFont}
                                prefixIcon={avatarInfo.prefixIcon}
                                prefixText={avatarInfo.prefixText}
                                username={avatarInfo.name}
                            />
                        </button>
                        {showAchievementScore && isOwnUser && (
                            <button
                                type="button"
                                className="nitro-infostand__score nitro-infostand__score-link"
                                title={localizeWithFallback('achievements.title', 'Achievement')}
                                onClick={() => CreateLinkEvent('achievements/show')}
                            >
                                <FaStar className="nitro-infostand__score-star" />
                                <span className="nitro-infostand__score-label">{LocalizeText('infostand.text.achievement_score').replace(/:\s*$/, '')}</span>
                                <span className="nitro-infostand__score-value">{avatarInfo.achievementScore}</span>
                            </button>
                        )}
                        {showAchievementScore && !isOwnUser && (
                            <div className="nitro-infostand__score" title={LocalizeText('infostand.text.achievement_score')}>
                                <FaStar className="nitro-infostand__score-star" />
                                <span className="nitro-infostand__score-label">{LocalizeText('infostand.text.achievement_score').replace(/:\s*$/, '')}</span>
                                <span className="nitro-infostand__score-value">{avatarInfo.achievementScore}</span>
                            </div>
                        )}
                    </div>
                    <div className="nitro-infostand__motto">
                        <FaPencilAlt className="nitro-infostand__pen" />
                        {!isOwnUser && (
                            <Text fullWidth pointer textBreak wrap className="nitro-infostand__motto-text">
                                {motto}
                            </Text>
                        )}
                        {isOwnUser && !isEditingMotto && (
                            <Text
                                fullWidth
                                pointer
                                textBreak
                                wrap
                                className={`nitro-infostand__motto-text ${motto ? '' : 'is-placeholder'}`}
                                onClick={() => setIsEditingMotto(true)}
                            >
                                {motto || LocalizeText('infostand.motto.change')}
                            </Text>
                        )}
                        {isOwnUser && isEditingMotto && (
                            <>
                                <input
                                    autoFocus={true}
                                    className="motto-input"
                                    maxLength={mottoMaxLength}
                                    type="text"
                                    value={motto}
                                    onBlur={onMottoBlur}
                                    onChange={(event) => setMotto(event.target.value)}
                                    onKeyDown={onMottoKeyDown}
                                />
                                <span className="nitro-infostand__motto-count">
                                    {motto.length}/{mottoMaxLength}
                                </span>
                            </>
                        )}
                    </div>
                    <div className="nitro-infostand__badges">
                        <div className="nitro-infostand__groups-cta">
                            {hasGroup ? (
                                <button
                                    type="button"
                                    className="nitro-infostand__groups-badge is-link"
                                    title={avatarInfo.groupName}
                                    onClick={() => GetGroupInformation(avatarInfo.groupId)}
                                >
                                    <LayoutBadgeImageView badgeCode={groupBadgeId} customTitle={avatarInfo.groupName} isGroup={true} />
                                </button>
                            ) : (
                                <div className="nitro-infostand__groups-badge" aria-hidden="true">
                                    <FaUsers />
                                </div>
                            )}
                            <button type="button" className="nitro-infostand__groups-link" onClick={handleProfileClick}>
                                <span className="nitro-infostand__groups-title">{infostandText('infostand.groups.all', 'Tutti i gruppi')}</span>
                                <FaChevronRight className="nitro-infostand__groups-chevron" />
                            </button>
                        </div>
                        <div className="nitro-infostand__badge-grid">
                            {badgeSlots.map((slotIndex) => (
                                <div key={slotIndex} className="nitro-infostand__badge-circle">
                                    <InfoStandBadgeSlotView slotIndex={slotIndex} badgeCode={avatarInfo.badges[slotIndex]} isOwnUser={isOwnUser} />
                                </div>
                            ))}
                        </div>
                    </div>
                    {avatarInfo.carryItem > 0 && (
                        <Text small wrap className="nitro-infostand__handitem">
                            {LocalizeText('infostand.text.handitem', ['item'], [LocalizeText('handitem' + avatarInfo.carryItem)])}
                        </Text>
                    )}
                    <InfoStandWidgetUserRelationshipsView relationships={relationships} />
                    {GetConfigurationValue('user.tags.enabled') && (
                        <Column className="mt-1" gap={1}>
                            <InfoStandWidgetUserTagsView tags={GetSessionDataManager().tags} />
                        </Column>
                    )}
                </div>
            </div>
            {isVisible && avatarInfo.type === AvatarInfoUser.OWN_USER && (
                <div className="backgrounds-view-container">
                    <BackgroundsView
                        setIsVisible={setIsVisible}
                        selectedBackground={backgroundId}
                        setSelectedBackground={setBackgroundId}
                        selectedStand={standId}
                        setSelectedStand={setStandId}
                        selectedOverlay={overlayId}
                        setSelectedOverlay={setOverlayId}
                        selectedCardBackground={cardBackgroundId}
                        setSelectedCardBackground={setCardBackgroundId}
                        selectedBorder={borderId}
                        setSelectedBorder={setBorderId}
                    />
                </div>
            )}
        </>
    );
};
