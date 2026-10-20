import { FC } from 'react';
import { FaChevronRight, FaPlus } from 'react-icons/fa';
import { CreateLinkEvent, LocalizeBadgeName } from '../../api';
import { LayoutBadgeImageView } from '../../common';
import { profileText } from './userProfile.helpers';

const GRID_COLUMNS = 4;
const MIN_SLOTS = GRID_COLUMNS * 2;

interface FeaturedBadgeViewProps {
    badgeCode: string;
    isOwnProfile: boolean;
    className?: string;
}

/* The yellow "featured badge" card: the first badge the user wears. On the
   own profile it opens the badge inventory, where the selection is made. */
export const FeaturedBadgeView: FC<FeaturedBadgeViewProps> = ({ badgeCode, isOwnProfile, className = '' }) => {
    if (!badgeCode) return null;

    const content = (
        <>
            <span className="nitro-extended-profile__featured-art">
                <LayoutBadgeImageView badgeCode={badgeCode} />
            </span>
            <span className="nitro-extended-profile__featured-copy">
                <span className="nitro-extended-profile__featured-label">{profileText('extendedprofile.featured.badge', 'Distintivo in evidenza')}</span>
                <span className="nitro-extended-profile__featured-name">{LocalizeBadgeName(badgeCode)}</span>
            </span>
            {isOwnProfile && <FaChevronRight className="nitro-extended-profile__featured-chevron" />}
        </>
    );

    if (!isOwnProfile) return <div className={`nitro-extended-profile__featured ${className}`}>{content}</div>;

    return (
        <button type="button" className={`nitro-extended-profile__featured ${className}`} onClick={() => CreateLinkEvent('inventory/show/badges')}>
            {content}
        </button>
    );
};

interface BadgesContainerViewProps {
    badges: string[];
    isOwnProfile: boolean;
}

export const BadgesContainerView: FC<BadgesContainerViewProps> = ({ badges, isOwnProfile }) => {
    const slotCount = Math.max(MIN_SLOTS, Math.ceil(badges.length / GRID_COLUMNS) * GRID_COLUMNS);
    const slots = Array.from({ length: slotCount }, (_, index) => badges[index] ?? null);

    return (
        <div className="nitro-extended-profile-badges">
            <div className="nitro-extended-profile-badges__grid">
                {slots.map((badgeCode, index) => {
                    if (badgeCode) {
                        return (
                            <div key={index} className="nitro-extended-profile-badges__tile">
                                <LayoutBadgeImageView badgeCode={badgeCode} highlightRarity showInfo showRarityInfo />
                            </div>
                        );
                    }

                    if (!isOwnProfile) return <div key={index} className="nitro-extended-profile-badges__tile nitro-extended-profile-badges__tile--empty" />;

                    return (
                        <button
                            key={index}
                            type="button"
                            className="nitro-extended-profile-badges__tile nitro-extended-profile-badges__tile--empty"
                            title={profileText('extended.profile.change.badges', 'Cambia Distintivi')}
                            onClick={() => CreateLinkEvent('inventory/show/badges')}
                        >
                            <span className="nitro-extended-profile-badges__plus">
                                <FaPlus />
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
