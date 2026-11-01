import './pixiPatch';

import { GetConfiguration } from '@olympus/renderer';
import { adoptLoginTokenFromUrl } from './api/auth/urlToken';
import { DerivedPetConfig, derivePetConfig, PetDefinition } from './api/nitro/PetData';
import { detectConfigUnreachable, setBootEmulatorUnreachable } from './api/setup/emulatorUnreachable';
import { parseJsonDocument, UiJsonMode } from './json/JsonDocumentParser';
import { configFileUrl, getClientMode, installSecureFetch } from './secure-assets';

declare const __NITRO_JSON_MODE__: UiJsonMode | undefined;

const resolveJsonMode = (): UiJsonMode => {
    try {
        if (typeof __NITRO_JSON_MODE__ !== 'undefined' && __NITRO_JSON_MODE__) {
            if (__NITRO_JSON_MODE__ === 'legacy' || __NITRO_JSON_MODE__ === 'jsonc' || __NITRO_JSON_MODE__ === 'auto') return __NITRO_JSON_MODE__;
        }
    } catch {}

    return 'auto';
};

const ensureMobileViewport = () => {
    let viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');

    if (!viewport) {
        viewport = document.createElement('meta');
        viewport.name = 'viewport';
        document.head.appendChild(viewport);
    }

    viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
};

ensureMobileViewport();

const setBootDebug = (message: string) => {
    try {
        (window as any).__nitroBootDebug = message;
        const secureNode = document.getElementById('nitro-secure-debug');

        if (secureNode) secureNode.textContent = `${secureNode.textContent}\n${message}`;
    } catch {}
};

const deployBaseUrl = (): string => {
    try {
        const loaderBase = (window as any).__nitroLoaderBase;
        if (typeof loaderBase === 'string' && loaderBase.length) return new URL('..', loaderBase).toString();
    } catch {}

    try {
        const moduleUrl = (import.meta as any).url;
        if (typeof moduleUrl === 'string' && moduleUrl.length) return new URL('..', new URL('.', moduleUrl)).toString();
    } catch {}

    try {
        const base = (import.meta as any).env?.BASE_URL;
        if (typeof base === 'string' && base.length) {
            const trimmed = base.replace(/^\/+/, '').replace(/\/+$/, '');
            return trimmed ? `${window.location.origin}/${trimmed}/` : `${window.location.origin}/`;
        }
    } catch {}

    return `${window.location.origin}/`;
};

const loadClientMode = async () => {
    try {
        if ((window as any).__nitroClientMode) return;

        const url = new URL('configuration/client-mode.json', deployBaseUrl());
        url.searchParams.set('v', Date.now().toString(36));

        const response = await fetch(url.toString());

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const text = await response.text();
        const mode = resolveJsonMode();

        (window as any).__nitroClientMode = parseJsonDocument(text, mode, url.toString());
        setBootDebug(`boot: client-mode loaded (mode=${mode})`);
    } catch (error) {
        setBootDebug(`boot: client-mode fallback ${error?.message || error}`);
    }
};

const loadPetConfig = async (): Promise<DerivedPetConfig | null> => {
    try {
        const url = configFileUrl('pets.json', true);
        const response = await fetch(url);

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const text = await response.text();
        const parsed = parseJsonDocument(text, resolveJsonMode(), url) as { pets?: unknown } | unknown[];
        const list = Array.isArray(parsed) ? parsed : (parsed as { pets?: unknown })?.pets;
        const derived = derivePetConfig(list as PetDefinition[]);

        setBootDebug(derived ? 'boot: pet config loaded' : 'boot: pets.json empty, using config pet.types');

        return derived;
    } catch (error) {
        setBootDebug(`boot: pets.json fallback ${error?.message || error}`);

        return null;
    }
};

// The login secrets in the address - the SSO ticket and the CMS login token - come out of it before the first fetch,
// so none of them reaches the history, a bookmark or the Referer of a request.
const search = new URLSearchParams(window.location.search);

if (search.has('sso')) {
    try {
        const url = new URL(window.location.href);

        url.searchParams.delete('sso');
        window.history.replaceState(window.history.state, '', url.toString());
    } catch {}
}

try {
    adoptLoginTokenFromUrl();
} catch (error) {
    setBootDebug(`boot: login token from the address not kept ${error?.message || error}`);
}

await loadClientMode();

installSecureFetch();
setBootDebug('boot: secure fetch installed');

const clientMode = getClientMode();
const petConfig = await loadPetConfig();

(window as any).NitroSecureApiUrl = clientMode.apiBaseUrl || window.location.origin;
(window as any).NitroClientMode = clientMode;
(window as any).NitroConfig = {
    'config.urls': [configFileUrl('renderer-config.json', true), configFileUrl('ui-config.json', true)],
    ...(petConfig ?? {}),
    'sso.ticket': search.get('sso') || null,
    'forward.type': search.get('room') ? 2 : -1,
    'forward.id': search.get('room') || 0,
    'friend.id': search.get('friend') || 0
};

setBootDebug('boot: NitroConfig assigned');

// Load renderer-config.json + ui-config.json BEFORE rendering React. Otherwise
// the first paint triggers a flood of "Missing configuration key" warnings for
// every key components read synchronously (asset.url, login.endpoint, …) until
// prepare()'s deferred init() finally lands. Doing it here makes the config
// already populated by the time index.tsx mounts <App/>.
let configInitError: unknown = null;

try {
    await GetConfiguration().init();
    setBootDebug('boot: configuration init done');
} catch (error) {
    configInitError = error;
    setBootDebug(`boot: configuration init failed ${error?.message || error}`);
}

// When the config comes from the emulator plugin, a config without setup.completed
// means nothing answered (emulator down, plugin missing, wrong base URL): index.tsx
// then shows the emulator page instead of starting the renderer against nothing.
try {
    const emulatorConfigUrl = clientMode.emulatorConfigBaseUrl ? configFileUrl('renderer-config.json') : '';

    setBootEmulatorUnreachable(detectConfigUnreachable(emulatorConfigUrl, GetConfiguration().definitions.has('setup.completed'), configInitError));
} catch {
    setBootEmulatorUnreachable(null);
}

if ((window as any).__olympusEmulatorUnreachable) setBootDebug('boot: emulator unreachable, showing the emulator page');

// The emulator plugin serves the config with `setup.completed: false` until the
// hotel owner has filled the setup page: index.tsx then mounts <SetupView/>
// instead of <App/>, so the renderer never starts against half-empty URLs.
try {
    const configuration = GetConfiguration();

    (window as any).__olympusSetupPending =
        configuration.definitions.has('setup.completed') && configuration.getValue<boolean>('setup.completed', true) === false;
} catch {
    (window as any).__olympusSetupPending = false;
}

if ((window as any).__olympusSetupPending) setBootDebug('boot: setup pending, showing the setup page');

import('./index')
    .then(() => setBootDebug('boot: app bundle imported'))
    .catch((error) => {
        setBootDebug(`boot: import failed ${error?.message || error}`);
        throw error;
    });
