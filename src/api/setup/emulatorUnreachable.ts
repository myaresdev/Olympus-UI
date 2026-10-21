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

export const setBootEmulatorUnreachable = (problem: EmulatorUnreachable | null) => {
    (window as any)[BOOT_KEY] = problem;
};

export const getBootEmulatorUnreachable = (): EmulatorUnreachable | null => ((window as any)[BOOT_KEY] as EmulatorUnreachable | undefined) ?? null;
