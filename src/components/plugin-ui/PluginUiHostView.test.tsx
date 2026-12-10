import { GetCommunication, IConnectionStateSnapshot, NitroEventType, PluginUiRequestComposer } from '@olympus/renderer';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { PluginUiEnvironment, pluginUiStore } from '../../api/plugin-ui/PluginUiStore';
import { clearMockEventDispatcher, mockEventDispatcher } from '../../olympus-renderer.mock';
import { PluginUiHostView } from './PluginUiHostView';

describe('PluginUiHostView', () => {
    let snapshot: IConnectionStateSnapshot;
    const send = vi.fn();
    const requests = () => send.mock.calls.filter(([composer]) => composer instanceof PluginUiRequestComposer).length;

    const connection = (authenticated: boolean) => {
        snapshot = { ...snapshot, phase: authenticated ? 'connected' : 'reconnecting', authenticated };
        act(() => mockEventDispatcher.dispatchEvent({ type: NitroEventType.CONNECTION_STATE_CHANGED }));
    };

    beforeEach(() => {
        clearMockEventDispatcher();
        send.mockClear();
        snapshot = { phase: 'connected', reconnectAttempt: 0, maxReconnectAttempts: 7, authenticated: true, closeCode: null, closeReason: '' };
        vi.mocked(GetCommunication).mockReturnValue({
            connection: {
                send,
                get connectionState() {
                    return snapshot;
                }
            },
            registerMessageEvent: vi.fn(),
            removeMessageEvent: vi.fn()
        } as never);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('asks the emulator once when the hotel opens', () => {
        const { rerender } = render(<PluginUiHostView />);

        rerender(<PluginUiHostView />);

        expect(requests()).toBe(1);
    });

    it('takes the modules away when the connection is lost and asks again after the new login', () => {
        const clear = vi.spyOn(pluginUiStore, 'clear');

        render(<PluginUiHostView />);
        expect(requests()).toBe(1);

        connection(false);
        expect(clear).toHaveBeenCalledTimes(1);
        expect(requests()).toBe(1);

        connection(true);
        expect(requests()).toBe(2);
    });

    it('is where the windows of the modules are drawn', async () => {
        const source = new Map<string, string>();
        const environment: PluginUiEnvironment = {
            React,
            importModule: async () => ({ default: () => ({ slots: { window: () => <span>garage</span> } }) }),
            createUrl: () => {
                const url = `blob:test/${source.size + 1}`;

                source.set(url, url);

                return url;
            },
            revokeUrl: () => {},
            send: () => {},
            takeKeyboard: () => () => {},
            Window: () => null,
            warn: () => {}
        };

        const { container } = render(<PluginUiHostView />);

        expect(container.innerHTML).toBe('');

        pluginUiStore.addFile('cars', 'ui/entry.js', 'text/javascript', btoa('cars'));
        await act(async () => {
            await pluginUiStore.setModules([{ id: 'cars', api: 1, entry: 'ui/entry.js', fileCount: 1 }], environment);
        });

        const windows = container.querySelector('[data-plugin-ui-slot="window"]');

        expect(windows.className).toBe('contents');
        expect(windows.textContent).toBe('garage');

        act(() => pluginUiStore.clear(environment));

        expect(container.innerHTML).toBe('');
    });

    it('asks nothing before the login is complete', () => {
        snapshot = { ...snapshot, phase: 'authenticating', authenticated: false };

        render(<PluginUiHostView />);

        expect(requests()).toBe(0);
    });
});
