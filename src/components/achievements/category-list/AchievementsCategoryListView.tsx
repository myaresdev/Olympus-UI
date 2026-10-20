import { Dispatch, FC, SetStateAction } from 'react';
import { IAchievementCategory } from '../../../api';
import { AchievementsCategoryListItemView } from './AchievementsCategoryListItemView';

interface AchievementsCategoryListViewProps {
    categories: IAchievementCategory[];
    selectedCategoryCode: string;
    setSelectedCategoryCode: Dispatch<SetStateAction<string>>;
}

export const AchievementsCategoryListView: FC<AchievementsCategoryListViewProps> = (props) => {
    const { categories = [], selectedCategoryCode = null, setSelectedCategoryCode = null } = props;

    return (
        <div className="achievements-categories">
            {categories.map((category) => (
                <AchievementsCategoryListItemView
                    key={category.code}
                    category={category}
                    selectedCategoryCode={selectedCategoryCode}
                    setSelectedCategoryCode={setSelectedCategoryCode}
                />
            ))}
        </div>
    );
};
