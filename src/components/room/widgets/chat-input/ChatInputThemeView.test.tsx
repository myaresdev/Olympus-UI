import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatInputThemeView } from './ChatInputThemeView';

vi.mock('../../../../api', async () => {
    const uiTheme = await import('../../../../api/ui-theme/uiTheme');

    return { ...uiTheme, localizeWithFallback: (_key: string, fallback: string) => fallback };
});

vi.mock('./ChatInputBubbleTail', () => ({ ChatInputBubbleTail: () => null }));

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const trigger = () => document.querySelector('.swf-chat-theme-trigger') as HTMLElement;
const activeIcon = (button: HTMLElement) => button.querySelector('.swf-chat-theme-icon.is-active') as HTMLElement;

const chooseRow = (row: number) => {
    render(<ChatInputThemeView />);
    fireEvent.click(trigger());
    fireEvent.click(document.querySelector(`.swf-chat-theme-row:nth-of-type(${row}) .swf-chat-theme-choice`) as HTMLElement);

    return trigger();
};

describe('chat theme trigger', () => {
    it('keeps the three glyphs stacked so the swap can animate, only one active', () => {
        const button = chooseRow(1);

        expect(button.querySelectorAll('.swf-chat-theme-icon')).toHaveLength(3);
        expect(button.querySelectorAll('.swf-chat-theme-icon.is-active')).toHaveLength(1);
    });

    it('shows the sun once Light is chosen', () => {
        const button = chooseRow(1);

        expect(button).toHaveAttribute('data-theme-mode', 'light');
        expect(activeIcon(button)).toHaveAttribute('data-mode', 'light');
        expect(activeIcon(button).querySelector('circle[r="4"]')).not.toBeNull();
    });

    it('shows the moon once Dark is chosen', () => {
        const button = chooseRow(2);

        expect(button).toHaveAttribute('data-theme-mode', 'dark');
        expect(activeIcon(button)).toHaveAttribute('data-mode', 'dark');
        expect(activeIcon(button).querySelector('circle')).toBeNull();
    });

    it('shows the palette once the custom colour is chosen', () => {
        const button = chooseRow(3);

        expect(button).toHaveAttribute('data-theme-mode', 'custom');
        expect(activeIcon(button)).toHaveAttribute('data-mode', 'custom');
        expect(activeIcon(button).querySelectorAll('circle[r="1"]')).toHaveLength(3);
    });
});
