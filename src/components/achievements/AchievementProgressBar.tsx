import { FC } from 'react';

interface AchievementProgressBarProps {
    progress: number;
    maxProgress: number;
    text?: string;
    className?: string;
}

export const AchievementProgressBar: FC<AchievementProgressBarProps> = ({ progress = 0, maxProgress = 0, text = null, className = '' }) => {
    const ratio = maxProgress > 0 ? Math.min(1, Math.max(0, progress) / maxProgress) : 0;
    const classes = ['achievements-bar'];

    if (text) classes.push('achievements-bar--labelled');
    if (className) classes.push(className);

    return (
        <div className={classes.join(' ')} role="progressbar" aria-valuemin={0} aria-valuemax={maxProgress} aria-valuenow={Math.max(0, progress)}>
            <div className="achievements-bar__fill" style={{ width: `${Math.round(ratio * 1000) / 10}%` }} />
            {text && <span className="achievements-bar__text">{text}</span>}
        </div>
    );
};
