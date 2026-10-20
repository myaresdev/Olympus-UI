import { AchievementData } from '@olympus/renderer';
import { FC } from 'react';
import { useAchievements } from '../../../hooks';
import { AchievementBadgeView } from '../AchievementBadgeView';

interface AchievementListItemViewProps {
    achievement: AchievementData;
}

export const AchievementListItemView: FC<AchievementListItemViewProps> = (props) => {
    const { achievement = null } = props;
    const { selectedAchievement = null, setSelectedAchievementId = null } = useAchievements();

    if (!achievement) return null;

    const classes = ['achievements-tile'];

    if (selectedAchievement === achievement) classes.push('is-selected');
    if (achievement.unseen > 0) classes.push('is-unseen');

    return (
        <button type="button" className={classes.join(' ')} onClick={() => setSelectedAchievementId(achievement.achievementId)}>
            <AchievementBadgeView achievement={achievement} />
        </button>
    );
};
