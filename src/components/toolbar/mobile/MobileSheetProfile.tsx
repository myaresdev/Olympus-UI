import { CatalogGroupsComposer, GetSessionDataManager } from '@olympus/renderer';
import { FC, useEffect } from 'react';
import { FaChevronRight, FaStar, FaUsers } from 'react-icons/fa';
import { AvatarInfoUser, CreateLinkEvent, GetConfigurationValue, GetGroupInformation, GetUserProfile, SendMessageComposer } from '../../../api';
import { LayoutAvatarImageView, LayoutBadgeImageView } from '../../../common';
import { useAchievements, useInventoryBadges, useSessionInfo, useUserGroups } from '../../../hooks';
import { mobileSheetText } from './mobileSheetItems';

type ProfileCard = {
    userId: number;
    figure: string;
    name: string;
    motto: string;
    score: number;
    group: { groupId: number; groupName: string; badgeCode: string } | null;
    badges: string[];
};

/* Profile at a glance, laid out like the in-room infostand: the name opens the
   full profile, the score the achievements, the favourite group its window. No
   numbers row: the card must fit a landscape phone without scrolling. Without a
   `peer` it is the own profile from the session stores; with one, the avatar
   tapped in the room, whose data the room widget keeps fresh. */
export const MobileSheetProfile: FC<{ onAction: () => void; peer?: AvatarInfoUser | null }> = ({ onAction, peer = null }) => {
    const { userInfo = null, userFigure = null } = useSessionInfo();
    const { achievementScore = 0 } = useAchievements();
    const { data: groups = [] } = useUserGroups();
    const { activeBadgeCodes = [], requestBadges = null } = useInventoryBadges();
    const hasBadges = activeBadgeCodes.length > 0;

    /* The shared stores load once per session; the sheet re-asks so a badge or
       favourite changed from a window shows up on the next open. */
    useEffect(() => {
        if (peer) return;
        if (!hasBadges) requestBadges();
        SendMessageComposer(new CatalogGroupsComposer());
    }, [peer]);

    const card = ((): ProfileCard | null => {
        if (peer) {
            return {
                userId: peer.webID,
                figure: peer.figure,
                name: peer.name,
                motto: peer.motto,
                score: peer.achievementScore,
                group: peer.groupId > 0 && peer.groupName ? { groupId: peer.groupId, groupName: peer.groupName, badgeCode: peer.groupBadgeId } : null,
                badges: peer.badges.filter(Boolean)
            };
        }

        const figure = userInfo?.figure ?? userFigure;

        if (!userInfo || !figure) return null;

        const favouriteGroup = groups.find((group) => group.favourite) ?? null;

        return {
            userId: GetSessionDataManager().userId,
            figure,
            name: userInfo.username,
            motto: userInfo.motto,
            score: achievementScore,
            group: favouriteGroup ? { groupId: favouriteGroup.groupId, groupName: favouriteGroup.groupName, badgeCode: favouriteGroup.badgeCode } : null,
            badges: activeBadgeCodes
        };
    })();

    if (!card) return null;

    const slots = Array.from({ length: GetConfigurationValue<number>('user.badges.max.slots', 8) }, (_, index) => card.badges[index] ?? null);
    const emptyMotto = peer ? '' : mobileSheetText('mobile.sheet.profile.motto_empty', 'Scrivi un motto');

    const open = (action: () => void) => {
        onAction();
        action();
    };

    return (
        <aside className={`mobile-sheet__profile ${peer ? 'is-peer' : ''}`}>
            <div className="mobile-sheet__profile-avatar">
                <LayoutAvatarImageView figure={card.figure} direction={2} />
            </div>
            <button type="button" className="mobile-sheet__profile-name" onClick={() => open(() => GetUserProfile(card.userId))}>
                {card.name}
            </button>
            <button
                type="button"
                className="mobile-sheet__profile-score"
                title={mobileSheetText('mobile.sheet.profile.achievements', 'Traguardi')}
                onClick={() => open(() => (peer ? GetUserProfile(card.userId) : CreateLinkEvent('achievements/toggle')))}
            >
                <FaStar className="mobile-sheet__profile-score-star" />
                <span className="mobile-sheet__profile-score-value">{card.score}</span>
            </button>
            <div className="mobile-sheet__profile-motto">{card.motto || emptyMotto}</div>
            <button
                type="button"
                className={`mobile-sheet__profile-group ${card.group ? 'has-group' : ''}`}
                onClick={() => open(() => (card.group ? GetGroupInformation(card.group.groupId) : GetUserProfile(card.userId)))}
            >
                <span className="mobile-sheet__profile-group-badge">
                    {card.group ? <LayoutBadgeImageView badgeCode={card.group.badgeCode} customTitle={card.group.groupName} isGroup={true} /> : <FaUsers />}
                </span>
                <span className="mobile-sheet__profile-group-name">
                    {card.group ? card.group.groupName : mobileSheetText(peer ? 'mobile.sheet.profile.peer_no_group' : 'mobile.sheet.profile.no_group', peer ? 'Nessun gruppo' : 'Nessun gruppo preferito')}
                </span>
                <FaChevronRight className="mobile-sheet__profile-group-chevron" />
            </button>
            <div className="mobile-sheet__profile-badges" aria-label={mobileSheetText('mobile.sheet.profile.badges', 'Badge indossati')}>
                {slots.map((badgeCode, index) => (
                    <span key={index} className={`mobile-sheet__profile-badge ${badgeCode ? '' : 'is-empty'}`}>
                        {badgeCode && <LayoutBadgeImageView badgeCode={badgeCode} />}
                    </span>
                ))}
            </div>
        </aside>
    );
};
