export interface ThrottledApplier<T> {
    push: (value: T) => void;
    dispose: () => void;
}

/* Applies the first value at once, then at most one value per interval, always
   ending on the latest one pushed. */
export const createThrottledApplier = <T>(apply: (value: T) => void, interval: number): ThrottledApplier<T> => {
    let pending: T | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
        timer = null;

        if (pending === null) return;

        const value = pending;

        pending = null;
        apply(value);
        timer = setTimeout(flush, interval);
    };

    return {
        push: (value: T) => {
            if (timer) {
                pending = value;

                return;
            }

            apply(value);
            timer = setTimeout(flush, interval);
        },
        dispose: () => {
            if (timer) clearTimeout(timer);

            timer = null;
            pending = null;
        }
    };
};
