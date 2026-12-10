import type * as ReactNamespace from 'react';
import type { ComponentType, ReactNode } from 'react';

/**
 * Interfaces that belong to emulator plugins. A plugin jar may carry a client module (one
 * JavaScript file and its pictures); the emulator sends the files over the game socket after login
 * and this store runs them. With no such plugin on the emulator the list is empty and the client
 * is exactly what it is without this file.
 *
 * A module is an ES module whose default export receives the host API below and returns the
 * components it wants shown, by slot. It imports nothing: React comes from the host, so the module
 * and the client share one copy. The API is versioned: a module written for a newer version than
 * PLUGIN_UI_API_VERSION is not run.
 *
 * Version 2 adds takeKeyboard. Version 3 adds the "window" slot and Window, the client's own
 * window. A module that can do without them may declare version 1 and look for the function
 * before calling it: a slot an older client does not know is simply not shown.
 */
export const PLUGIN_UI_API_VERSION = 3;

/**
 * Where a module may show something. chatTop: just above the chat bar, centred, in a room.
 * window: nowhere in particular, in a room or out of it; it is for what a module draws inside
 * the host's Window, which places itself. Since version 3.
 */
export const PLUGIN_UI_SLOTS = ['chatTop', 'window'] as const;

export type PluginUiSlotName = (typeof PLUGIN_UI_SLOTS)[number];
export type PluginUiSlots = Partial<Record<PluginUiSlotName, ComponentType>>;

/* The server refuses a longer text: dropped here with a warning instead of silently there. */
const MAX_TEXT_CHARS = 4096;

/** A window of the client: its frame, its title bar that drags it and its close button. What is inside is the module's. */
export interface PluginUiWindowProps {
    title: string;
    /** In pixels; the client keeps it within what a window may be. */
    width?: number;
    /** The close button of the title bar was clicked: the module stops drawing the window. */
    onClose?: () => void;
    children?: ReactNode;
}

export interface PluginUiHostApi {
    readonly apiVersion: number;
    readonly moduleId: string;
    readonly React: typeof ReactNamespace;
    /** A text to the module's own plugin on the emulator; an object goes as JSON. */
    send(message: string | object): void;
    /** Texts from the module's own plugin. Returns the function that stops listening. */
    onMessage(listener: (text: string) => void): () => void;
    /** Address of a file the plugin declared, by its path under ui/ ("img/wheel.png"); empty when there is none. */
    asset(name: string): string;
    /**
     * The room's keyboard goes to the listener (keydown and keyup events) until the returned function is
     * called: keys pressed with no text field selected neither select the chat bar nor walk the avatar.
     * The chat bar is still written in after a click on it or Enter. Since version 2.
     */
    takeKeyboard(listener: (event: KeyboardEvent) => void): () => void;
    /**
     * A window like the client's own: the same frame, theme and title bar, dragged by it and put back
     * where the user left it. A module has one, drawn from its "window" slot while it wants it up.
     * Since version 3.
     */
    readonly Window: ComponentType<PluginUiWindowProps>;
}

export interface PluginUiModuleInstance {
    slots?: PluginUiSlots;
    dispose?: () => void;
}

export interface PluginUiDeclaration {
    id: string;
    api: number;
    entry: string;
    fileCount: number;
}

export interface PluginUiMounted {
    id: string;
    slots: PluginUiSlots;
}

/** What the store needs from the outside: the browser and the socket in the client, fakes in a test. */
export interface PluginUiEnvironment {
    React: typeof ReactNamespace;
    importModule(url: string): Promise<{ default?: unknown }>;
    createUrl(content: ArrayBuffer, contentType: string): string;
    revokeUrl(url: string): void;
    send(moduleId: string, text: string): void;
    /** Lends the room's keyboard to the listener; returns the function that gives it back. */
    takeKeyboard(listener: (event: KeyboardEvent) => void): () => void;
    /** The client's window, drawn for the module named. */
    Window: ComponentType<PluginUiWindowProps & { moduleId: string }>;
    warn(message: string, error?: unknown): void;
}

interface ReceivedFile {
    contentType: string;
    base64: string;
}

interface RunningModule {
    mounted: PluginUiMounted;
    urls: string[];
    listeners: Set<(text: string) => void>;
    dispose: (() => void) | null;
}

const decode = (base64: string): ArrayBuffer => {
    const binary = atob(base64);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);

    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);

    return buffer;
};

const EMPTY: readonly PluginUiMounted[] = [];

export class PluginUiStore {
    private received = new Map<string, Map<string, ReceivedFile>>();
    private running = new Map<string, RunningModule>();
    private snapshot: readonly PluginUiMounted[] = EMPTY;
    private subscribers = new Set<() => void>();
    private generation = 0;

    public subscribe = (onChange: () => void): (() => void) => {
        this.subscribers.add(onChange);

        return () => {
            this.subscribers.delete(onChange);
        };
    };

    public getSnapshot = (): readonly PluginUiMounted[] => this.snapshot;

    /** A file of a module; the list that says what to run comes after all of them. */
    public addFile(moduleId: string, name: string, contentType: string, base64: string): void {
        let files = this.received.get(moduleId);

        if (!files) {
            files = new Map();
            this.received.set(moduleId, files);
        }

        files.set(name, { contentType, base64 });
    }

    /** Runs the listed modules in place of those running. One that fails is reported and left out; the others run. */
    public async setModules(declarations: readonly PluginUiDeclaration[], environment: PluginUiEnvironment): Promise<void> {
        const generation = ++this.generation;
        const received = this.received;

        this.received = new Map();
        this.stopAll(environment);

        for (const declaration of declarations) {
            // a newer list arrived, or everything was cleared, while this one was loading
            if (generation !== this.generation) return;
            if (this.running.has(declaration.id)) continue;

            let module: RunningModule | null = null;

            try {
                module = await this.start(declaration, received.get(declaration.id), environment);
            } catch (error) {
                environment.warn(`[PluginUi] ${declaration.id}: not loaded`, error);
            }

            if (!module) continue;

            // a newer list arrived while this one was loading: what it started is not wanted any more
            if (generation !== this.generation) {
                this.stop(module, environment);
                return;
            }

            this.running.set(declaration.id, module);
            this.publish();
        }
    }

    /** A text from the emulator plugin to its module. */
    public receive(moduleId: string, text: string, environment: PluginUiEnvironment): void {
        const module = this.running.get(moduleId);

        if (!module) return;

        for (const listener of Array.from(module.listeners)) {
            try {
                listener(text);
            } catch (error) {
                environment.warn(`[PluginUi] ${moduleId}: failed on a message`, error);
            }
        }
    }

    /** Stops every module and forgets the files received so far. */
    public clear(environment: PluginUiEnvironment): void {
        this.generation++;
        this.received = new Map();
        this.stopAll(environment);
    }

    private async start(declaration: PluginUiDeclaration, files: Map<string, ReceivedFile> | undefined, environment: PluginUiEnvironment): Promise<RunningModule | null> {
        const { id, api, entry, fileCount } = declaration;

        if (!Number.isInteger(api) || api < 1 || api > PLUGIN_UI_API_VERSION) {
            environment.warn(`[PluginUi] ${id}: written for client API ${api}, this client has ${PLUGIN_UI_API_VERSION}: not loaded`);
            return null;
        }

        if (!files || files.size < fileCount || !files.has(entry)) {
            environment.warn(`[PluginUi] ${id}: ${files ? files.size : 0} of ${fileCount} files arrived: not loaded`);
            return null;
        }

        const urls = new Map<string, string>();
        const listeners = new Set<(text: string) => void>();
        const keyboards = new Set<() => void>();
        const module: RunningModule = { mounted: { id, slots: {} }, urls: [], listeners, dispose: null };
        let stopped = false;

        try {
            for (const [name, file] of files) {
                const url = environment.createUrl(decode(file.base64), file.contentType);

                urls.set(name, url);
                module.urls.push(url);
            }

            // one function for as long as the module runs: a new one at every draw would close and open the window again
            const Window = (props: PluginUiWindowProps) => environment.React.createElement(environment.Window, { ...props, moduleId: id });

            const host: PluginUiHostApi = Object.freeze({
                apiVersion: PLUGIN_UI_API_VERSION,
                moduleId: id,
                React: environment.React,
                send: (message: string | object) => {
                    if (stopped) return;

                    const text = typeof message === 'string' ? message : JSON.stringify(message);

                    if (typeof text !== 'string' || text.length > MAX_TEXT_CHARS) {
                        environment.warn(`[PluginUi] ${id}: a message of more than ${MAX_TEXT_CHARS} characters is not sent`);
                        return;
                    }

                    environment.send(id, text);
                },
                onMessage: (listener: (text: string) => void) => {
                    if (typeof listener !== 'function' || stopped) return () => {};

                    listeners.add(listener);

                    return () => {
                        listeners.delete(listener);
                    };
                },
                asset: (name: string) => urls.get(`ui/${name}`) ?? urls.get(name) ?? '',
                takeKeyboard: (listener: (event: KeyboardEvent) => void) => {
                    if (typeof listener !== 'function' || stopped) return () => {};

                    const release = environment.takeKeyboard((event) => {
                        try {
                            listener(event);
                        } catch (error) {
                            environment.warn(`[PluginUi] ${id}: failed on a key`, error);
                        }
                    });

                    keyboards.add(release);

                    return () => {
                        keyboards.delete(release);
                        release();
                    };
                },
                Window
            });

            const imported = await environment.importModule(urls.get(entry));
            const create = imported?.default;

            if (typeof create !== 'function') throw new Error(`${entry} has no default export function`);

            const instance = ((await create(host)) ?? {}) as PluginUiModuleInstance;

            for (const slot of PLUGIN_UI_SLOTS) {
                const view = instance.slots?.[slot];

                if (typeof view === 'function' || (typeof view === 'object' && view !== null)) module.mounted.slots[slot] = view;
            }

            const dispose = instance.dispose;

            module.dispose = () => {
                stopped = true;
                listeners.clear();

                // a module that goes away never keeps the keyboard
                for (const release of keyboards) release();

                keyboards.clear();

                if (typeof dispose === 'function') dispose.call(instance);
            };

            return module;
        } catch (error) {
            stopped = true;
            listeners.clear();

            for (const release of keyboards) release();

            keyboards.clear();
            for (const url of module.urls) environment.revokeUrl(url);

            throw error;
        }
    }

    private stop(module: RunningModule, environment: PluginUiEnvironment): void {
        try {
            module.dispose?.();
        } catch (error) {
            environment.warn(`[PluginUi] ${module.mounted.id}: failed while closing`, error);
        }

        for (const url of module.urls) environment.revokeUrl(url);
    }

    private stopAll(environment: PluginUiEnvironment): void {
        if (!this.running.size) return;

        const modules = Array.from(this.running.values());

        this.running.clear();
        this.publish();

        for (const module of modules) this.stop(module, environment);
    }

    private publish(): void {
        this.snapshot = this.running.size ? Array.from(this.running.values(), (module) => module.mounted) : EMPTY;

        for (const subscriber of Array.from(this.subscribers)) subscriber();
    }
}

export const pluginUiStore = new PluginUiStore();
