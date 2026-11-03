import { createNitroStore } from './createNitroStore';

/** The one pear phone runs one app at a time; `home` is the launcher, `none` a phone put away. */
export type PearPhoneApp = 'none' | 'home' | 'camera' | 'messenger' | 'gram';

interface PearPhoneState {
    app: PearPhoneApp;
    open: (app: PearPhoneApp) => void;
    close: () => void;
}

/** DraggableWindow key shared by every app so the phone keeps its place when the app switches. */
export const PEAR_PHONE_WINDOW_KEY = 'pear-phone';

export const usePearPhoneStore = createNitroStore<PearPhoneState>((set) => ({
    app: 'none',
    open: (app) => set({ app }),
    close: () => set({ app: 'none' })
}));

export const openPearPhoneApp = (app: PearPhoneApp): void => usePearPhoneStore.getState().open(app);
export const closePearPhone = (): void => usePearPhoneStore.getState().close();
export const getPearPhoneApp = (): PearPhoneApp => usePearPhoneStore.getState().app;
