import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PLUGIN_UI_API_VERSION, PluginUiEnvironment, PluginUiHostApi, PluginUiStore } from './PluginUiStore';

const JS = btoa('export default () => ({})');

/* Stands for the client's window: the store only hands it over, with the module's name. */
const ClientWindow = () => null;
const PNG = btoa('\x89PNG');

interface FakeEnvironment extends PluginUiEnvironment {
    modules: Map<string, { default?: unknown }>;
    urls: Map<string, { bytes: number[]; contentType: string }>;
    revoked: string[];
    sent: [string, string][];
    warnings: string[];
    keyboards: ((event: KeyboardEvent) => void)[];
}

/* Every created address resolves to the module registered under the same content type + first bytes key. */
const environment = (entries: Record<string, unknown> = {}): FakeEnvironment => {
    const fake: FakeEnvironment = {
        React,
        modules: new Map(),
        urls: new Map(),
        revoked: [],
        sent: [],
        warnings: [],
        keyboards: [],
        importModule: async (url) => {
            const text = String.fromCharCode(...fake.urls.get(url).bytes);

            if (!(text in entries)) throw new Error(`nothing to import at ${url}`);

            return { default: entries[text] };
        },
        createUrl: (content, contentType) => {
            const url = `blob:test/${fake.urls.size + 1}`;

            fake.urls.set(url, { bytes: Array.from(new Uint8Array(content)), contentType });

            return url;
        },
        revokeUrl: (url) => {
            fake.revoked.push(url);
        },
        send: (moduleId, text) => {
            fake.sent.push([moduleId, text]);
        },
        takeKeyboard: (listener) => {
            fake.keyboards.push(listener);

            return () => {
                fake.keyboards.splice(fake.keyboards.indexOf(listener), 1);
            };
        },
        Window: ClientWindow,
        warn: (message) => {
            fake.warnings.push(message);
        }
    };

    return fake;
};

const Dashboard = () => null;

describe('PluginUiStore', () => {
    it('runs a module once its files have arrived and gives it the host API', async () => {
        let host: PluginUiHostApi = null;
        const received: string[] = [];
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                host = api;
                api.onMessage((text) => received.push(text));

                return { slots: { chatTop: Dashboard } };
            }
        });
        const store = new PluginUiStore();
        const onChange = vi.fn();

        store.subscribe(onChange);
        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        store.addFile('cars', 'ui/img/wheel.png', 'image/png', PNG);
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 2 }], env);

        expect(store.getSnapshot()).toEqual([{ id: 'cars', slots: { chatTop: Dashboard } }]);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(env.warnings).toEqual([]);

        expect(host.apiVersion).toBe(PLUGIN_UI_API_VERSION);
        expect(host.moduleId).toBe('cars');
        expect(host.React).toBe(React);

        const wheel = host.asset('img/wheel.png');

        expect(env.urls.get(wheel)).toEqual({ bytes: [0x89, 0x50, 0x4e, 0x47], contentType: 'image/png' });
        expect(host.asset('ui/img/wheel.png')).toBe(wheel);
        expect(host.asset('img/missing.png')).toBe('');

        host.send({ t: 'lights', v: 'low' });
        host.send('plain');
        expect(env.sent).toEqual([
            ['cars', '{"t":"lights","v":"low"}'],
            ['cars', 'plain']
        ]);

        store.receive('cars', '{"t":"state","on":true}', env);
        store.receive('someone-else', 'not for cars', env);
        expect(received).toEqual(['{"t":"state","on":true}']);
    });

    it('keeps what a module puts in the window slot, and gives it the client window under its own name', async () => {
        let host: PluginUiHostApi = null;
        const Garage = () => null;
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                host = api;

                return { slots: { chatTop: Dashboard, window: Garage } };
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);

        expect(store.getSnapshot()).toEqual([{ id: 'cars', slots: { chatTop: Dashboard, window: Garage } }]);
        expect(typeof host.Window).toBe('function');

        const onClose = () => {};
        const drawn = (host.Window as (props: object) => React.ReactElement)({ title: 'Garage', width: 700, onClose });

        expect(drawn.type).toBe(ClientWindow);
        expect(drawn.props).toEqual({ title: 'Garage', width: 700, onClose, moduleId: 'cars' });
    });

    it('stays empty, and tells nobody, when the emulator has no plugin interface', async () => {
        const env = environment();
        const store = new PluginUiStore();
        const before = store.getSnapshot();
        const onChange = vi.fn();

        store.subscribe(onChange);
        await store.setModules([], env);

        expect(store.getSnapshot()).toBe(before);
        expect(store.getSnapshot()).toEqual([]);
        expect(onChange).not.toHaveBeenCalled();
        expect(env.urls.size).toBe(0);
    });

    it('does not run a module written for a newer client API, and runs the others', async () => {
        const env = environment({ 'old-entry': () => ({ slots: { chatTop: Dashboard } }) });
        const store = new PluginUiStore();

        store.addFile('future', 'ui/a.js', 'text/javascript', JS);
        store.addFile('old', 'ui/b.js', 'text/javascript', btoa('old-entry'));
        await store.setModules(
            [
                { id: 'future', api: PLUGIN_UI_API_VERSION + 1, entry: 'ui/a.js', fileCount: 1 },
                { id: 'old', api: 1, entry: 'ui/b.js', fileCount: 1 }
            ],
            env
        );

        expect(store.getSnapshot().map((module) => module.id)).toEqual(['old']);
        expect(env.warnings).toHaveLength(1);
        expect(env.warnings[0]).toContain('future');
        expect(env.warnings[0]).toContain(`client API ${PLUGIN_UI_API_VERSION + 1}`);
    });

    it('does not run a module whose files did not all arrive', async () => {
        const env = environment({ 'cars-entry': () => ({}) });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 2 }], env);
        await store.setModules([{ id: 'ghost', api: 1, entry: 'ui/ghost.js', fileCount: 1 }], env);

        expect(store.getSnapshot()).toEqual([]);
        expect(env.warnings).toHaveLength(2);
        expect(env.warnings[0]).toContain('1 of 2 files');
        expect(env.warnings[1]).toContain('0 of 1 files');
    });

    it('reports a module that fails to start, frees its files and runs the others', async () => {
        const env = environment({
            'broken-entry': () => {
                throw new Error('module bug');
            },
            'fine-entry': () => ({ slots: { chatTop: Dashboard, somewhereElse: Dashboard } })
        });
        const store = new PluginUiStore();

        store.addFile('broken', 'ui/a.js', 'text/javascript', btoa('broken-entry'));
        store.addFile('nodefault', 'ui/n.js', 'text/javascript', btoa('missing-entry'));
        store.addFile('fine', 'ui/b.js', 'text/javascript', btoa('fine-entry'));
        await store.setModules(
            [
                { id: 'broken', api: 1, entry: 'ui/a.js', fileCount: 1 },
                { id: 'nodefault', api: 1, entry: 'ui/n.js', fileCount: 1 },
                { id: 'fine', api: 1, entry: 'ui/b.js', fileCount: 1 }
            ],
            env
        );

        // a slot this client does not know is left out, not an error
        expect(store.getSnapshot()).toEqual([{ id: 'fine', slots: { chatTop: Dashboard } }]);
        expect(env.warnings).toEqual(['[PluginUi] broken: not loaded', '[PluginUi] nodefault: not loaded']);
        expect(env.revoked).toEqual(['blob:test/1', 'blob:test/2']);
    });

    it('closes the running modules when a new list arrives', async () => {
        let host: PluginUiHostApi = null;
        const dispose = vi.fn();
        const received: string[] = [];
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                host = api;
                api.onMessage((text) => received.push(text));

                return { slots: { chatTop: Dashboard }, dispose };
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);
        await store.setModules([], env);

        expect(store.getSnapshot()).toEqual([]);
        expect(dispose).toHaveBeenCalledTimes(1);
        expect(env.revoked).toEqual(['blob:test/1']);

        host.send('after the end');
        store.receive('cars', 'after the end', env);
        expect(env.sent).toEqual([]);
        expect(received).toEqual([]);
    });

    it('clear stops everything and forgets the files received so far', async () => {
        const dispose = vi.fn();
        const env = environment({ 'cars-entry': () => ({ slots: { chatTop: Dashboard }, dispose }) });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);
        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        store.clear(env);
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);

        expect(dispose).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot()).toEqual([]);
    });

    it('does not send a text the emulator would refuse', async () => {
        let host: PluginUiHostApi = null;
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                host = api;

                return {};
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);

        host.send('x'.repeat(4097));
        host.send('x'.repeat(4096));

        expect(env.sent).toHaveLength(1);
        expect(env.warnings).toHaveLength(1);
    });

    it('a listener that throws does not stop the others', async () => {
        const received: string[] = [];
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                api.onMessage(() => {
                    throw new Error('listener bug');
                });
                api.onMessage((text) => received.push(text));

                return {};
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 1, entry: 'ui/dashboard.js', fileCount: 1 }], env);
        store.receive('cars', 'hello', env);

        expect(received).toEqual(['hello']);
        expect(env.warnings).toEqual(['[PluginUi] cars: failed on a message']);
    });

    it('lends the keyboard to a module, which gives it back', async () => {
        const keys: string[] = [];
        let release: () => void = null;
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                release = api.takeKeyboard((event) => {
                    if (event.key === 'x') throw new Error('key bug');

                    keys.push(event.key);
                });

                return {};
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 2, entry: 'ui/dashboard.js', fileCount: 1 }], env);

        expect(env.keyboards).toHaveLength(1);

        env.keyboards[0]({ key: 'w' } as KeyboardEvent);
        env.keyboards[0]({ key: 'x' } as KeyboardEvent);

        expect(keys).toEqual(['w']);
        expect(env.warnings).toEqual(['[PluginUi] cars: failed on a key']);

        release();
        release();

        expect(env.keyboards).toHaveLength(0);
    });

    it('takes the keyboard back from a module that stops without giving it back', async () => {
        let host: PluginUiHostApi = null;
        const env = environment({
            'cars-entry': (api: PluginUiHostApi) => {
                host = api;
                api.takeKeyboard(() => {});

                return {};
            }
        });
        const store = new PluginUiStore();

        store.addFile('cars', 'ui/dashboard.js', 'text/javascript', btoa('cars-entry'));
        await store.setModules([{ id: 'cars', api: 2, entry: 'ui/dashboard.js', fileCount: 1 }], env);

        expect(env.keyboards).toHaveLength(1);

        store.clear(env);

        expect(env.keyboards).toHaveLength(0);

        // stopped: it cannot take it again
        host.takeKeyboard(() => {});

        expect(env.keyboards).toHaveLength(0);
    });
});
