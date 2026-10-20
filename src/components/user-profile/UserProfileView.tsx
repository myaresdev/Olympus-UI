import {
    ExtendedProfileChangedMessageEvent,
    GetSessionDataManager,
    RelationshipStatusInfoEvent,
    RelationshipStatusInfoMessageParser,
    RoomEngineObjectEvent,
    RoomObjectCategory,
    RoomObjectType,
    UserCurrentBadgesComposer,
    UserCurrentBadgesEvent,
    UserProfileEvent,
    UserProfileParser,
    UserRelationshipsComposer
} from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaStar, FaUser, FaUserFriends, FaUsers } from 'react-icons/fa';
import {
    ensureBadgeLeaderboardLoaded,
    GetRoomSession,
    GetUserProfile,
    getBadgesRank,
    LocalizeText,
    localizeWithFallback,
    SanitizeHtml,
    SendMessageComposer
} from '../../api';
import { frankStop, rooms as profileRoomsIcon } from '../../assets/images/user-profile';
import { useIsUserBlocked, useMessageEvent, useNitroEvent, useNotification } from '../../hooks';
import { NitroCard } from '../../layout';
import { BadgesContainerView } from './BadgesContainerView';
import { FriendsContainerView } from './FriendsContainerView';
import { GroupsContainerView } from './GroupsContainerView';
import { RoomsContainerView } from './RoomsContainerView';
import { UserContainerView } from './UserContainerView';
import { profileText } from './userProfile.helpers';

type ProfileTab = 'badges' | 'friends' | 'groups' | 'rooms';

export const UserProfileView: FC<{}> = () => {
    const [userProfile, setUserProfile] = useState<UserProfileParser>(null);
    const [userBadges, setUserBadges] = useState<string[]>([]);
    const [userRelationships, setUserRelationships] = useState<RelationshipStatusInfoMessageParser>(null);
    const [tab, setTab] = useState<ProfileTab>('badges');
    const [badgesRank, setBadgesRank] = useState(-1);
    const isBlocked = useIsUserBlocked(userProfile?.id ?? -1);
    const { showConfirm = null } = useNotification();

    const onClose = () => {
        setUserProfile(null);
        setUserBadges([]);
        setUserRelationships(null);
    };

    const toggleBlock = () => {
        if (!userProfile) return;

        const userId = userProfile.id;
        const key = isBlocked ? 'extendedprofile.unblock_player' : 'extendedprofile.block_player';
        const apply = () => (isBlocked ? GetSessionDataManager().unblockUser(userId) : GetSessionDataManager().blockUser(userId));

        showConfirm(
            // The pack stores the line breaks as literal "\n".
            localizeWithFallback(`${key}.desc`, isBlocked ? 'Sbloccare questo utente?' : 'Bloccare questo utente?').replace(/\\n/g, '\n'),
            apply,
            null,
            null,
            null,
            localizeWithFallback(`${key}.title`, isBlocked ? 'Sblocca utente' : 'Blocca utente')
        );
    };

    const profileId = userProfile?.id ?? -1;

    // The leaderboard rank "(#N)" is not part of the profile packet: it comes from the cached badge leaderboard.
    useEffect(() => {
        let cancelled = false;

        setBadgesRank(-1);

        if (profileId <= 0) return undefined;

        ensureBadgeLeaderboardLoaded()
            .then((leaderboard) => {
                if (!cancelled) setBadgesRank(getBadgesRank(leaderboard, profileId));
            })
            .catch(() => {
                if (!cancelled) setBadgesRank(-1);
            });

        return () => {
            cancelled = true;
        };
    }, [profileId]);

    const onLeaveGroup = () => {
        if (!userProfile || userProfile.id !== GetSessionDataManager().userId) return;

        GetUserProfile(userProfile.id);
    };

    useMessageEvent<UserCurrentBadgesEvent>(UserCurrentBadgesEvent, (event) => {
        const parser = event.getParser();

        if (!userProfile || parser.userId !== userProfile.id) return;

        setUserBadges(parser.badges);
    });

    useMessageEvent<RelationshipStatusInfoEvent>(RelationshipStatusInfoEvent, (event) => {
        const parser = event.getParser();

        if (!userProfile || parser.userId !== userProfile.id) return;

        setUserRelationships(parser);
    });

    useMessageEvent<UserProfileEvent>(UserProfileEvent, (event) => {
        const parser = event.getParser();

        let isSameProfile = false;

        setUserProfile((prevValue) => {
            if (prevValue && prevValue.id) isSameProfile = prevValue.id === parser.id;

            return parser;
        });

        if (!isSameProfile) {
            setUserBadges([]);
            setUserRelationships(null);
            setTab('badges');
        }

        SendMessageComposer(new UserCurrentBadgesComposer(parser.id));
        SendMessageComposer(new UserRelationshipsComposer(parser.id));
    });

    useMessageEvent<ExtendedProfileChangedMessageEvent>(ExtendedProfileChangedMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.userId != userProfile?.id) return;

        GetUserProfile(parser.userId);
    });

    useNitroEvent<RoomEngineObjectEvent>(RoomEngineObjectEvent.SELECTED, (event) => {
        if (!userProfile) return;

        if (event.category !== RoomObjectCategory.UNIT) return;

        const userData = GetRoomSession().userDataManager.getUserDataByIndex(event.objectId);

        if (userData.type !== RoomObjectType.USER) return;

        GetUserProfile(userData.webID);
    });

    if (!userProfile) return null;

    const isOwnProfile = userProfile.id === GetSessionDataManager().userId;
    const isHiddenProfile = userProfile.isHidden && !isOwnProfile;
    const cardBackgroundId = userProfile.cardBackgroundId ?? 0;
    const cardBackgroundClass = cardBackgroundId ? `profile-card-background card-background-${cardBackgroundId}` : '';
    const tabClass = (name: ProfileTab) => `nitro-extended-profile__tab${tab === name ? ' is-active' : ''}`;

    return (
        <NitroCard className="nitro-extended-profile-window min-w-0 min-h-0 w-[780px] h-[640px]" uniqueKey="nitro-user-profile">
            <NitroCard.Header headerText={LocalizeText('extendedprofile.caption')} onCloseClick={onClose}>
                <FaUser className="nitro-extended-profile-window__title-icon" />
            </NitroCard.Header>
            <NitroCard.Content className={`nitro-extended-profile-window__content overflow-hidden !p-0 flex flex-col ${cardBackgroundClass}`}>
                {isBlocked && (
                    <div className="nitro-extended-profile__blocked-overlay">
                        <div
                            className="nitro-extended-profile__blocked-text"
                            dangerouslySetInnerHTML={{
                                __html: SanitizeHtml(
                                    localizeWithFallback('extendedprofile.blocked', 'Stai bloccando questo utente. <a href="event:profile/unblock">Sblocca</a>')
                                        .split(' href="event:profile/unblock"')
                                        .join('')
                                )
                            }}
                            onClick={(event) => {
                                if (!(event.target as HTMLElement).closest('a')) return;

                                event.preventDefault();
                                toggleBlock();
                            }}
                        />
                        <img className="nitro-extended-profile__blocked-frank" src={frankStop} alt="" draggable={false} />
                    </div>
                )}
                <UserContainerView userBadges={userBadges} userProfile={userProfile} isBlocked={isBlocked} onToggleBlock={toggleBlock} />

                {isHiddenProfile && (
                    <div className="nitro-extended-profile-window__body">
                        <p className="nitro-extended-profile__hidden">
                            {localizeWithFallback('profile.full_profile_hidden', 'Il profilo completo di questo utente è nascosto')}
                        </p>
                    </div>
                )}

                {!isHiddenProfile && (
                    <>
                        <nav className="nitro-extended-profile__tabs">
                            <button type="button" className={tabClass('badges')} onClick={() => setTab('badges')}>
                                <FaStar className="nitro-extended-profile__tab-icon" />
                                <span>{LocalizeText('inventory.badges')}</span>
                                {badgesRank > 0 && <span className="nitro-extended-profile__tab-rank">(#{badgesRank})</span>}
                            </button>
                            <button type="button" className={tabClass('friends')} onClick={() => setTab('friends')}>
                                <FaUserFriends className="nitro-extended-profile__tab-icon" />
                                <span>{profileText('friendlist.friends', 'Amici')}</span>
                            </button>
                            <button type="button" className={tabClass('groups')} onClick={() => setTab('groups')}>
                                <FaUsers className="nitro-extended-profile__tab-icon" />
                                <span>{profileText('extendedprofile.groups', 'Gruppi')}</span>
                            </button>
                            <button type="button" className={tabClass('rooms')} onClick={() => setTab('rooms')}>
                                <img className="nitro-extended-profile__tab-icon nitro-extended-profile__tab-icon--rooms" src={profileRoomsIcon} alt="" />
                                <span>{LocalizeText('extendedprofile.rooms')}</span>
                            </button>
                        </nav>

                        <div className="nitro-extended-profile-window__body">
                            <div className={`nitro-extended-profile-window__panel nitro-extended-profile-window__panel--${tab}`}>
                                {tab === 'badges' && <BadgesContainerView badges={userBadges} isOwnProfile={isOwnProfile} />}
                                {tab === 'friends' && userRelationships && (
                                    <FriendsContainerView friendsCount={userProfile.friendsCount} relationships={userRelationships} />
                                )}
                                {tab === 'friends' && !userRelationships && (
                                    <p className="nitro-extended-profile__loading">{LocalizeText('generic.loading')}</p>
                                )}
                                {tab === 'groups' && (
                                    <GroupsContainerView fullWidth groups={userProfile.groups} itsMe={isOwnProfile} onLeaveGroup={onLeaveGroup} />
                                )}
                                {tab === 'rooms' && <RoomsContainerView username={userProfile.username} />}
                            </div>
                        </div>
                    </>
                )}
            </NitroCard.Content>
        </NitroCard>
    );
};
