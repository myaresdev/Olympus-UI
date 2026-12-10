import { act, cleanup, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PluginUiEnvironment, PluginUiHostApi, pluginUiStore } from '../../api/plugin-ui/PluginUiStore';
import { PluginUiSlotView } from './PluginUiSlotView';

const entries: Record<string, unknown> = {};
const sources = new Map<string, string>();

const environment: PluginUiEnvironment = {
    React,
    importModule: async (url) => ({ default: entries[sources.get(url)] }),
    createUrl: (content) => {
        const url = `blob:test/${sources.size + 1}`;

        sources.set(url, String.fromCharCode(...new Uint8Array(content)));

        return url;
    },
    revokeUrl: () => {},
    send: () => {},
    takeKeyboard: () => () => {},
    Window: ({ title, children }) => <section aria-label={title}>{children}</section>,
    warn: () => {}
};

const load = async (ids: string[]) => {
    for (const id of ids) pluginUiStore.addFile(id, 'ui/entry.js', 'text/javascript', btoa(id));

    await act(async () => {
        await pluginUiStore.setModules(
            ids.map((id) => ({ id, api: 1, entry: 'ui/entry.js', fileCount: 1 })),
            environment
        );
    });
};

afterEach(() => {
    cleanup();
    act(() => pluginUiStore.clear(environment));
});

describe('PluginUiSlotView', () => {
    it('adds nothing to the page while no plugin uses the slot', async () => {
        const { container } = render(<PluginUiSlotView slot="chatTop" className="above-chat" />);

        expect(container.innerHTML).toBe('');

        entries.silent = () => ({});
        await load(['silent']);

        expect(container.innerHTML).toBe('');
    });

    it('shows what a module puts in the slot, and takes it away when the module goes', async () => {
        entries.cars = () => ({ slots: { chatTop: () => <span data-testid="dashboard">cruscotto</span> } });

        const { container } = render(<PluginUiSlotView slot="chatTop" className="above-chat" />);

        await load(['cars']);

        const slot = container.querySelector('[data-plugin-ui-slot="chatTop"]');

        expect(slot.className).toBe('above-chat');
        expect(slot.textContent).toBe('cruscotto');

        await load([]);

        expect(container.innerHTML).toBe('');
    });

    it('keeps the slots apart: a window is not drawn above the chat bar', async () => {
        entries.cars = ({ Window }: PluginUiHostApi) => ({
            slots: {
                chatTop: () => <span>cruscotto</span>,
                window: () => <Window title="Garage">modelli</Window>
            }
        });

        const { container } = render(
            <>
                <PluginUiSlotView slot="chatTop" className="above-chat" />
                <PluginUiSlotView slot="window" className="contents" />
            </>
        );

        await load(['cars']);

        expect(container.querySelector('[data-plugin-ui-slot="chatTop"]').textContent).toBe('cruscotto');

        const windows = container.querySelector('[data-plugin-ui-slot="window"]');

        expect(windows.className).toBe('contents');
        expect(windows.querySelector('section').getAttribute('aria-label')).toBe('Garage');
        expect(windows.textContent).toBe('modelli');
    });

    it('a module that crashes while drawing takes only itself away', async () => {
        entries.crash = () => ({
            slots: {
                chatTop: () => {
                    throw new Error('module bug');
                }
            }
        });
        entries.cars = () => ({ slots: { chatTop: () => <span>cruscotto</span> } });

        const { container } = render(<PluginUiSlotView slot="chatTop" />);

        await load(['crash', 'cars']);

        expect(container.textContent).toBe('cruscotto');
    });
});
