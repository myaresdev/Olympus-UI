import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginUiWindowView } from './PluginUiWindowView';

vi.mock('../../common', () => ({
    NitroCardView: ({ children, uniqueKey, className, style }: { children: ReactNode; uniqueKey: string; className: string; style: CSSProperties }) => (
        <div data-testid={`window-${uniqueKey}`} className={className} style={style}>
            {children}
        </div>
    ),
    NitroCardContentView: ({ children }: { children: ReactNode }) => <div data-testid="content">{children}</div>,
    NitroCardHeaderView: ({ headerText, onCloseClick }: { headerText: string; onCloseClick: () => void }) => (
        <div>
            <h1>{headerText}</h1>
            <button type="button" onClick={onCloseClick}>
                close
            </button>
        </div>
    )
}));

afterEach(cleanup);

describe('PluginUiWindowView', () => {
    it('is a client window of the flat theme, kept apart for each module', () => {
        render(
            <PluginUiWindowView moduleId="cars" title="Gestione veicoli" width={720}>
                <span>modelli</span>
            </PluginUiWindowView>
        );

        const card = screen.getByTestId('window-plugin-ui-cars');

        expect(card.className).toContain('ui-flat');
        expect(card.style.width).toBe('720px');
        expect(screen.getByRole('heading').textContent).toBe('Gestione veicoli');
        expect(screen.getByTestId('content').textContent).toBe('modelli');
    });

    it('tells the module when its close button is clicked, and does not mind a module that does not listen', () => {
        const onClose = vi.fn();
        const { rerender } = render(<PluginUiWindowView moduleId="cars" title="Garage" onClose={onClose} />);

        fireEvent.click(screen.getByRole('button'));

        expect(onClose).toHaveBeenCalledTimes(1);

        rerender(<PluginUiWindowView moduleId="cars" title="Garage" />);
        fireEvent.click(screen.getByRole('button'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('keeps the width a module asks for within what a window may be', () => {
        const width = (asked: number) => {
            const { unmount } = render(<PluginUiWindowView moduleId="cars" title="Garage" width={asked} />);
            const found = screen.getByTestId('window-plugin-ui-cars').style.width;

            unmount();

            return found;
        };

        expect(width(40)).toBe('280px');
        expect(width(5000)).toBe('960px');
        expect(width(undefined)).toBe('520px');
        expect(width(Number.NaN)).toBe('520px');
    });
});
