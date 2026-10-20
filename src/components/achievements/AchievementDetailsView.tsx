import { AchievementData } from '@olympus/renderer';
import { FC } from 'react';
import { AchievementUtilities, LocalizeBadgeDescription, LocalizeBadgeName, LocalizeText } from '../../api';
import { LayoutCurrencyIcon } from '../../common';
import { AchievementBadgeView } from './AchievementBadgeView';
import { AchievementProgressBar } from './AchievementProgressBar';

interface AchievementDetailsViewProps {
    achievement: AchievementData;
}

export const AchievementDetailsView: FC<AchievementDetailsViewProps> = (props) => {
    const { achievement = null } = props;

    if (!achievement) return null;

    const badgeCode = AchievementUtilities.getAchievementBadgeCode(achievement);
    const showReward = !achievement.finalLevel && achievement.levelRewardPointType >= 0 && achievement.levelRewardPoints > 0;
    const showProgress = achievement.displayMethod !== AchievementData.DISPLAY_METHOD_NEVER_SHOW_PROGRESS && !achievement.finalLevel;

    return (
        <div className="achievements-details">
            <div className="achievements-details__badge">
                <AchievementBadgeView achievement={achievement} scale={2} />
            </div>
            <div className="achievements-details__name">{LocalizeBadgeName(badgeCode)}</div>
            <div className="achievements-details__description">{LocalizeBadgeDescription(badgeCode)}</div>
            <div className="achievements-details__meta">
                <span className="achievements-details__level">
                    {LocalizeText(
                        'achievements.details.level',
                        ['level', 'limit'],
                        [AchievementUtilities.getAchievementLevel(achievement).toString(), achievement.levelCount.toString()]
                    )}
                </span>
                {showReward && (
                    <span className="achievements-details__reward">
                        <span>{LocalizeText('achievements.details.reward')}</span>
                        <strong>{achievement.levelRewardPoints}</strong>
                        <LayoutCurrencyIcon className="achievements-details__currency" type={achievement.levelRewardPointType} />
                    </span>
                )}
            </div>
            {showProgress && (
                <AchievementProgressBar
                    progress={achievement.currentPoints}
                    maxProgress={achievement.scoreLimit}
                    text={LocalizeText(
                        'achievements.details.progress',
                        ['progress', 'limit'],
                        [
                            (achievement.currentPoints + achievement.scoreAtStartOfLevel).toString(),
                            (achievement.scoreLimit + achievement.scoreAtStartOfLevel).toString()
                        ]
                    )}
                />
            )}
        </div>
    );
};
