import { CreateLinkEvent, GetSessionDataManager, RequestFriendComposer, UserProfileParser } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaBan, FaChartBar, FaCog, FaRegCalendarAlt, FaRegClock, FaRegSmile, FaTshirt, FaUserPlus } from 'react-icons/fa';
import { FriendlyTime, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../api';
import { level as profileLevelIcon } from '../../assets/images/user-profile';
import { LayoutAvatarImageView, UserIdentityView } from '../../common';
import { FeaturedBadgeView } from './BadgesContainerView';
import { stripPlaceholders } from './userProfile.helpers';

interface UserContainerViewProps {
    userProfile: UserProfileParser;
    userBadges?: string[];
    isBlocked?: boolean;
    onToggleBlock?: () => void;
}

/* The hero of the profile: the avatar on its lit stage, and beside it the
   name, motto, status chip, featured badge, the three fact chips and, on the
   own profile, the two edit chips. */
export const UserContainerView: FC<UserContainerViewProps> = (props) => {
    const { userProfile = null, userBadges = [], isBlocked = false, onToggleBlock = null } = props;

    const [requestSent, setRequestSent] = useState(userProfile.requestSent);
    const isOwnProfile = userProfile.id === GetSessionDataManager().userId;
    const canSendFriendRequest = !requestSent && !isOwnProfile && !userProfile.isMyFriend && !userProfile.requestSent;
    const stageBackgroundClass = `background-${userProfile.backgroundId ?? 'default'}`;
    const stageStandClass = `stand-${userProfile.standId ?? 'default'}`;
    const stageOverlayClass = `overlay-${userProfile.overlayId ?? 'default'}`;
    // onlineStatus: 1 online, 0 offline, 2 hidden (sent only to the user themself); -1 = server without the block, isOnline decides.
    const isHiddenPresence = userProfile.onlineStatus === 2;
    const isOnline = userProfile.onlineStatus === 1 || (userProfile.onlineStatus < 0 && userProfile.isOnline);
    const level = userProfile.level ?? 0;

    const addFriend = () => {
        setRequestSent(true);
        SendMessageComposer(new RequestFriendComposer(userProfile.username));
    };

    useEffect(() => {
        setRequestSent(userProfile.requestSent);
    }, [userProfile]);

    return (
        <section className="nitro-extended-profile__hero">
            <div className={`nitro-extended-profile__stage profile-background ${stageBackgroundClass}`}>
                <div className={`nitro-extended-profile__stage-stand profile-stand ${stageStandClass}`} />
                <div className="nitro-extended-profile__podium" aria-hidden="true" />
                <LayoutAvatarImageView figure={userProfile.figure} direction={2} classNames={['nitro-extended-profile__avatar-image']} />
                <div className={`nitro-extended-profile__stage-overlay profile-overlay ${stageOverlayClass}`} />
            </div>

            <div className="nitro-extended-profile__facts">
                <div className="nitro-extended-profile__head">
                    <div className="nitro-extended-profile__headline">
                        <UserIdentityView
                            className="nitro-extended-profile__username"
                            displayOrder={userProfile.displayOrder}
                            nickIcon={userProfile.nickIcon}
                            prefixColor={userProfile.prefixColor}
                            prefixEffect={userProfile.prefixEffect}
                            prefixFont={userProfile.prefixFont}
                            prefixIcon={userProfile.prefixIcon}
                            prefixText={userProfile.prefixText}
                            username={userProfile.username}
                        />
                        <span
                            className={`nitro-extended-profile__presence${isOnline ? ' is-online' : ''}${isHiddenPresence ? ' is-hidden' : ''}`}
                            title={isHiddenPresence ? localizeWithFallback('extendedprofile.hidden', 'Stato online nascosto') : undefined}
                            aria-hidden={!isHiddenPresence}
                        />
                    </div>
                    <p className="nitro-extended-profile__motto">{userProfile.motto || '\u00A0'}</p>
                    {canSendFriendRequest && (
                        <button type="button" className="nitro-extended-profile__chip nitro-extended-profile__chip--action" onClick={addFriend}>
                            <FaUserPlus className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-value">{LocalizeText('extendedprofile.addasafriend')}</span>
                        </button>
                    )}
                    {!canSendFriendRequest && (
                        <div className="nitro-extended-profile__chip nitro-extended-profile__chip--status">
                            <FaRegSmile className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-value">
                                {isOwnProfile && LocalizeText('extendedprofile.me')}
                                {userProfile.isMyFriend && LocalizeText('extendedprofile.friend')}
                                {(requestSent || userProfile.requestSent) && LocalizeText('extendedprofile.friendrequestsent')}
                            </span>
                        </div>
                    )}
                    {!isOwnProfile && onToggleBlock && (
                        <button
                            type="button"
                            className={`nitro-extended-profile__chip nitro-extended-profile__chip--block${isBlocked ? ' is-active' : ''}`}
                            aria-pressed={isBlocked}
                            onClick={onToggleBlock}
                        >
                            <FaBan className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-value">
                                {isBlocked
                                    ? localizeWithFallback('extendedprofile.unblock_player.title', 'Sblocca utente')
                                    : localizeWithFallback('extendedprofile.block_player.title', 'Blocca utente')}
                            </span>
                        </button>
                    )}
                </div>

                <FeaturedBadgeView badgeCode={userBadges[0]} isOwnProfile={isOwnProfile} className="nitro-extended-profile__featured--hero" />

                <div className="nitro-extended-profile__stats">
                    <div className="nitro-extended-profile__chip nitro-extended-profile__chip--fact">
                        <FaRegCalendarAlt className="nitro-extended-profile__chip-icon" />
                        <span className="nitro-extended-profile__chip-copy">
                            <span className="nitro-extended-profile__chip-label">{stripPlaceholders(LocalizeText('extendedprofile.created'))}</span>
                            <span className="nitro-extended-profile__chip-value">{userProfile.registration}</span>
                        </span>
                    </div>
                    <div className="nitro-extended-profile__chip nitro-extended-profile__chip--fact">
                        <FaRegClock className="nitro-extended-profile__chip-icon" />
                        <span className="nitro-extended-profile__chip-copy">
                            <span className="nitro-extended-profile__chip-label">{stripPlaceholders(LocalizeText('extendedprofile.last.login'))}</span>
                            <span className="nitro-extended-profile__chip-value">
                                {userProfile.secondsSinceLastVisit < 0 ? '-' : FriendlyTime.format(userProfile.secondsSinceLastVisit, '.ago', 2)}
                            </span>
                        </span>
                    </div>
                    {level > 0 && (
                        <div
                            className="nitro-extended-profile__chip nitro-extended-profile__chip--fact nitro-extended-profile__chip--level"
                            title={`${LocalizeText('extendedprofile.achievementscore')} ${userProfile.achievementPoints}`}
                        >
                            <img className="nitro-extended-profile__chip-icon nitro-extended-profile__chip-icon--level" src={profileLevelIcon} alt="" />
                            <span className="nitro-extended-profile__chip-copy">
                                <span className="nitro-extended-profile__chip-label">{LocalizeText('generic.level')}</span>
                                <span className="nitro-extended-profile__chip-value">{level}</span>
                            </span>
                        </div>
                    )}
                    {level <= 0 && (
                        <button
                            type="button"
                            className="nitro-extended-profile__chip nitro-extended-profile__chip--fact"
                            onClick={() => CreateLinkEvent('achievements/toggle')}
                        >
                            <FaChartBar className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-copy">
                                <span className="nitro-extended-profile__chip-label">{LocalizeText('extendedprofile.achievementscore')}</span>
                                <span className="nitro-extended-profile__chip-value">{userProfile.achievementPoints}</span>
                            </span>
                        </button>
                    )}
                </div>

                {isOwnProfile && (
                    <div className="nitro-extended-profile__actions">
                        <button
                            type="button"
                            className="nitro-extended-profile__chip nitro-extended-profile__chip--link"
                            onClick={() => CreateLinkEvent('avatar-editor/show')}
                        >
                            <FaTshirt className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-value">{LocalizeText('extended.profile.change.looks')}</span>
                        </button>
                        <button
                            type="button"
                            className="nitro-extended-profile__chip nitro-extended-profile__chip--link"
                            onClick={() => CreateLinkEvent('inventory/show/badges')}
                        >
                            <FaCog className="nitro-extended-profile__chip-icon" />
                            <span className="nitro-extended-profile__chip-value">{LocalizeText('extended.profile.change.badges')}</span>
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
};
