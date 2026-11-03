import { useEffect, useState } from 'react';
import { getSetupState } from '../../api/setup';
import { useUserRank } from '../session';

/** The plugin's `olympus.ui.setup.min.rank`; `null` until the API answered (or when it is not there at all). */
let cachedMinRank: number | null | undefined;
let pending: Promise<number | null> | null = null;

const loadMinRank = (): Promise<number | null> => {
    if (cachedMinRank !== undefined) return Promise.resolve(cachedMinRank);
    if (!pending) {
        pending = getSetupState()
            .then((state) => (state.completed ? state.auth['min.rank'] : null))
            .catch(() => null)
            .then((minRank) => {
                cachedMinRank = minRank;
                pending = null;

                return minRank;
            });
    }

    return pending;
};

export const resetSetupMinRankCache = () => {
    cachedMinRank = undefined;
    pending = null;
};

/** Same rule the plugin applies to the setup password: `users.rank` at or above its minimum rank. */
export const canReopenSetup = (rankId: number, minRank: number | null): boolean => minRank !== null && rankId > 0 && rankId >= minRank;

/**
 * Whether the current user may reopen the hotel setup from Settings. The minimum rank is asked to
 * the plugin the first time a settings window becomes visible, then kept for the session.
 */
export const useSetupReopen = (enabled: boolean): boolean => {
    const { id: rankId } = useUserRank();
    const [minRank, setMinRank] = useState<number | null>(cachedMinRank ?? null);

    useEffect(() => {
        if (!enabled || cachedMinRank !== undefined) return;

        let alive = true;

        void loadMinRank().then((loaded) => alive && setMinRank(loaded));

        return () => {
            alive = false;
        };
    }, [enabled]);

    return canReopenSetup(rankId, minRank);
};
