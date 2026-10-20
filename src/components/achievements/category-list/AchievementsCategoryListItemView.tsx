import { Dispatch, FC, SetStateAction } from 'react';
import { AchievementUtilities, IAchievementCategory, LocalizeText } from '../../../api';
import { AchievementProgressBar } from '../AchievementProgressBar';

interface AchievementCategoryListItemViewProps {
    category: IAchievementCategory;
    selectedCategoryCode: string;
    setSelectedCategoryCode: Dispatch<SetStateAction<string>>;
}

export const AchievementsCategoryListItemView: FC<AchievementCategoryListItemViewProps> = (props) => {
    const { category = null, selectedCategoryCode = null, setSelectedCategoryCode = null } = props;

    if (!category) return null;

    const progress = AchievementUtilities.getAchievementCategoryProgress(category);
    const maxProgress = AchievementUtilities.getAchievementCategoryMaxProgress(category);
    const unseen = AchievementUtilities.getAchievementCategoryTotalUnseen(category);

    return (
        <button
            type="button"
            className={`achievements-category${selectedCategoryCode === category.code ? ' is-active' : ''}`}
            onClick={() => setSelectedCategoryCode(category.code)}
        >
            <span className="achievements-category__title">{LocalizeText(`quests.${category.code}.name`)}</span>
            <img
                className="achievements-category__art"
                src={AchievementUtilities.getAchievementCategoryImageUrl(category, progress)}
                alt=""
                draggable={false}
            />
            <span className="achievements-category__count">
                {progress}/{maxProgress}
            </span>
            <AchievementProgressBar progress={progress} maxProgress={maxProgress} />
            {unseen > 0 && <span className="achievements-unseen">{unseen}</span>}
        </button>
    );
};
