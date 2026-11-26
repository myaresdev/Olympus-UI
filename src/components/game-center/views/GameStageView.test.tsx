/* @vitest-environment jsdom */
import { GameUnloadedMessageComposer } from '@olympus/renderer';
import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStageView } from './GameStageView';

const state = vi.hoisted(() => ({ gameURL: '' as string | null, setGameURL: vi.fn(), send: vi.fn() }));

vi.mock('../../../hooks', () => ({
    useGameCenter: () => ({ gameURL: state.gameURL, setGameURL: state.setGameURL, selectedGame: { gameId: 7 } })
}));
vi.mock('../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../api')>()),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    SendMessageComposer: state.send
}));

describe('GameStageView', () => {
    beforeEach(() => {
        state.gameURL = null;
        state.setGameURL.mockReset();
        state.send.mockReset();
    });

    it('never frames a javascript: URL from the server', () => {
        state.gameURL = 'javascript:alert(1)';
        const { container } = render(<GameStageView />);

        expect(container.querySelector('iframe')).toBeNull();
    });

    it('frames a web game sandboxed and without a referrer', () => {
        state.gameURL = 'https://games.example/play';
        const { container } = render(<GameStageView />);
        const frame = container.querySelector('iframe');

        expect(frame?.getAttribute('src')).toBe('https://games.example/play');
        expect(frame?.getAttribute('sandbox')).toContain('allow-scripts');
        expect(frame?.referrerPolicy).toBe('no-referrer');
    });

    it('tells the server the framed game was unloaded once it navigates away', () => {
        state.gameURL = 'https://games.example/play';
        const { container } = render(<GameStageView />);
        const frame = container.querySelector('iframe');

        fireEvent.load(frame);
        expect(state.send).not.toHaveBeenCalled();

        fireEvent.load(frame);
        expect(state.setGameURL).toHaveBeenCalledWith(null);
        expect(state.send).toHaveBeenCalledTimes(1);
        expect(state.send.mock.calls[0][0]).toBeInstanceOf(GameUnloadedMessageComposer);
    });
});
