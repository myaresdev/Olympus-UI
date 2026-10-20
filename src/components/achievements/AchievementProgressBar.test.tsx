import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AchievementProgressBar } from './AchievementProgressBar';

describe('AchievementProgressBar', () => {
    it('fills the share of the maximum and shows the label when given one', () => {
        const { container } = render(<AchievementProgressBar progress={32} maxProgress={128} text="32/128" />);
        const bar = container.querySelector('.achievements-bar');
        const fill = container.querySelector<HTMLElement>('.achievements-bar__fill');

        expect(bar.className).toContain('achievements-bar--labelled');
        expect(bar.getAttribute('aria-valuenow')).toBe('32');
        expect(fill.style.width).toBe('25%');
        expect(container.textContent).toBe('32/128');
    });

    it('clamps to the track and stays empty without a maximum', () => {
        const over = render(<AchievementProgressBar progress={500} maxProgress={100} />);
        const none = render(<AchievementProgressBar progress={5} maxProgress={0} />);

        expect(over.container.querySelector<HTMLElement>('.achievements-bar__fill').style.width).toBe('100%');
        expect(none.container.querySelector<HTMLElement>('.achievements-bar__fill').style.width).toBe('0%');
        expect(over.container.querySelector('.achievements-bar--labelled')).toBeNull();
    });
});
