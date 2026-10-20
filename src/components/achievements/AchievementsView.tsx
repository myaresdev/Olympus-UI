import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { AchievementUtilities, LocalizeText } from '../../api';
import { DraggableWindowPosition } from '../../common';
import { useAchievements } from '../../hooks';
import { NitroCard } from '../../layout';
import { AchievementCategoryView } from './AchievementCategoryView';
import { AchievementProgressBar } from './AchievementProgressBar';
import { AchievementsCategoryListView } from './category-list';

export const AchievementsView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const {
        achievementCategories = [],
        selectedCategoryCode = null,
        setSelectedCategoryCode = null,
        achievementScore = 0,
        getProgress = 0,
        getMaxProgress = 0,
        selectedCategory = null
    } = useAchievements();

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'achievements/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    if (!isVisible) return null;

    return (
        <NitroCard
            className="achievements-window"
            uniqueKey="achievements"
            windowPosition={DraggableWindowPosition.TOP_CENTER}
            offsetTop={-30}
            data-view={selectedCategory ? 'category' : 'categories'}
        >
            <NitroCard.Header headerText="" onCloseClick={() => setIsVisible(false)}>
                <span className="achievements-header-title">{LocalizeText('inventory.achievements')}</span>
            </NitroCard.Header>
            <NitroCard.Content>
                {!selectedCategory && (
                    <>
                        <AchievementsCategoryListView
                            categories={achievementCategories}
                            selectedCategoryCode={selectedCategoryCode}
                            setSelectedCategoryCode={setSelectedCategoryCode}
                        />
                        <div className="achievements-summary">
                            <div className="achievements-summary__row">
                                <span>
                                    {LocalizeText(
                                        'achievements.categories.totalprogress',
                                        ['progress', 'limit'],
                                        [getProgress.toString(), getMaxProgress.toString()]
                                    )}
                                </span>
                                <span className="achievements-summary__score">
                                    {LocalizeText('achievements.categories.score', ['score'], [achievementScore.toString()])}
                                </span>
                            </div>
                            <AchievementProgressBar maxProgress={getMaxProgress} progress={getProgress} />
                        </div>
                    </>
                )}
                {selectedCategory && (
                    <>
                        <div className="achievements-category-header">
                            <button
                                type="button"
                                className="achievements-back"
                                onClick={() => setSelectedCategoryCode(null)}
                                aria-label={LocalizeText('generic.back')}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M14 6l-6 6 6 6" />
                                </svg>
                            </button>
                            <div className="achievements-category-header__text">
                                <div className="achievements-category-header__name">{LocalizeText(`quests.${selectedCategory.code}.name`)}</div>
                                <div className="achievements-category-header__progress">
                                    {LocalizeText(
                                        'achievements.details.categoryprogress',
                                        ['progress', 'limit'],
                                        [selectedCategory.getProgress().toString(), selectedCategory.getMaxProgress().toString()]
                                    )}
                                </div>
                            </div>
                            <img
                                className="achievements-category-header__art"
                                src={AchievementUtilities.getAchievementCategoryImageUrl(selectedCategory, selectedCategory.getProgress())}
                                alt=""
                                draggable={false}
                            />
                        </div>
                        <AchievementCategoryView category={selectedCategory} />
                    </>
                )}
            </NitroCard.Content>
        </NitroCard>
    );
};
