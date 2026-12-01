/** Why the client cannot talk to the emulator: the plugin never served the config, or the game socket never opened. */
export interface EmulatorUnreachable {
    kind: 'config' | 'socket';
    url: string;
    error: string;
}

const BOOT_KEY = '__olympusEmulatorUnreachable';

/**
 * The plugin always writes `setup.completed` into the config it serves, so when the config
 * is expected from the emulator and that key is missing, nothing answered at the other end:
 * emulator down, plugin not installed or a wrong `emulatorConfigBaseUrl`.
 */
export const detectConfigUnreachable = (emulatorConfigUrl: string, servedByPlugin: boolean, error: unknown): EmulatorUnreachable | null => {
    if (!emulatorConfigUrl || servedByPlugin) return null;

    return { kind: 'config', url: emulatorConfigUrl, error: describeError(error) };
};

export const describeError = (error: unknown): string => {
    if (!error) return '';
    if (error instanceof Error) return error.message;

    return String(error);
};

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export const isLoopbackHost = (hostname: string): boolean => LOOPBACK_HOSTS.has(hostname.toLowerCase());

/**
 * Players must not see internal addresses or stack traces: the technical block shows only
 * when the page itself runs on the emulator's machine, or with the same debug switch the
 * secure-assets layer uses (`?secureDebug=1`, `localStorage nitro.secure.debug=1`).
 */
export const shouldShowEmulatorDetails = (hostname: string, search: string, storageFlag: string | null): boolean => {
    if (isLoopbackHost(hostname)) return true;
    if (new URLSearchParams(search).get('secureDebug') === '1') return true;

    return storageFlag === '1';
};

export const emulatorDetailsEnabled = (): boolean => {
    try {
        return shouldShowEmulatorDetails(window.location.hostname, window.location.search, localStorage.getItem('nitro.secure.debug'));
    } catch {
        return false;
    }
};

export const setBootEmulatorUnreachable = (problem: EmulatorUnreachable | null) => {
    (window as any)[BOOT_KEY] = problem;
};

export const getBootEmulatorUnreachable = (): EmulatorUnreachable | null => ((window as any)[BOOT_KEY] as EmulatorUnreachable | undefined) ?? null;
