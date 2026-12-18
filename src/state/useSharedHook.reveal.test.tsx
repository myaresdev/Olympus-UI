/* @vitest-environment jsdom */
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerSharedHook, SharedHookRegistry, useSharedHook } from './useSharedHook';

// React takes the timer it throttles Suspense reveals with when it is imported: frozen before that, a reveal
// that goes through the throttle never happens here.
vi.hoisted(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));

const settle = async () => {
    for (let turn = 0; turn < 20; turn++) await new Promise((done) => setImmediate(done));
};

/**
 * A consumer suspends until its host has filled the store. React commits the retry of a suspended boundary no
 * sooner than 300 ms after the last fallback went up, and hosts that read other hosts queue one such wait after
 * the other: the hotel sat on "Loading…" for about a second with nothing left to load.
 */
describe('SharedHookRegistry reveal', () => {
    const act = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previous = act.IS_REACT_ACT_ENVIRONMENT;

    beforeEach(() => {
        act.IS_REACT_ACT_ENVIRONMENT = false;
    });

    afterEach(() => {
        act.IS_REACT_ACT_ENVIRONMENT = previous;
    });

    it('shows a consumer as soon as its host is ready', async () => {
        const useSource = () => ({ value: 7 });
        const Consumer = () => <span>{useSharedHook(useSource).value}</span>;
        const container = document.body.appendChild(document.createElement('div'));
        const root = createRoot(container);

        registerSharedHook(useSource);
        root.render(
            <SharedHookRegistry fallback={<span>loading</span>}>
                <Consumer />
            </SharedHookRegistry>
        );
        await settle();

        expect(container.textContent).toBe('7');

        root.unmount();
        container.remove();
    });

    it('shows a consumer of a host that reads another host', async () => {
        const useInner = () => ({ value: 3 });
        const useOuter = () => ({ value: useSharedHook(useInner).value * 2 });
        const Consumer = () => <span>{useSharedHook(useOuter).value}</span>;
        const container = document.body.appendChild(document.createElement('div'));
        const root = createRoot(container);

        root.render(
            <SharedHookRegistry fallback={<span>loading</span>}>
                <Consumer />
            </SharedHookRegistry>
        );
        await settle();

        expect(container.textContent).toBe('6');

        root.unmount();
        container.remove();
    });
});
