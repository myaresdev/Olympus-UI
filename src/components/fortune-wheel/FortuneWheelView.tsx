import { AddLinkEventTracker, ILinkEventTracker, IWheelPrize, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, TransitionEvent, useEffect, useMemo, useRef, useState } from 'react';
import { LocalizeText } from '../../api';
import { LayoutAvatarImageView, LayoutCurrencyIcon } from '../../common';
import { useFortuneWheel, useHasPermission } from '../../hooks';
import { NitroCard } from '../../layout';
import { FortuneWheelSettingsView } from './FortuneWheelSettingsView';
import { WheelWinReveal } from './WheelWinReveal';
import { renderPrizeIcon } from './wheelPrizeIcon';

// Flat theme palette (paper / soft accent / accent rim). Exposed as CSS custom
// properties so a runtime theme can recolor the wheel without changing defaults.
const SLICE_COLORS = ['var(--wheel-slice-1, var(--ui-surface, #ffffff))', 'var(--wheel-slice-2, var(--ui-accent-soft, #feedbc))'];
const RIM = 'var(--wheel-rim, var(--ui-accent, #ffc638))';
const DIVIDER = 'var(--wheel-divider, rgba(232, 171, 19, .35))';
const HUB = 'var(--wheel-hub, var(--ui-surface, #ffffff))';
const WHEEL_SIZE = 420;
// Mirrors .wheel-layout (row from 640px) and .wheel-stage gap in FortuneWheelView.css.
const WHEEL_ROW_LAYOUT = '(min-width: 640px)';
const WHEEL_STAGE_GAP = 6;
// Same query as the touch block in FortuneWheelView.css. The slice icons are drawn
// for a 420px wheel on a monitor; on a phone the wheel shrinks and the screen is
// smaller, so they are blown up to read 1.3x the desktop size, within the slice.
const TOUCH_LAYOUT = '(pointer: coarse), (hover: none)';
const TOUCH_ICON_BOOST = 1.3;
const MAX_ICON_SCALE = 2.4;
const ICON_RADIUS = 150;
const FULL_TURNS = 5;

// Spin motion (wind-back → fast spin past target → settle back).
const WINDBACK_DEG = 14;
const OVERSHOOT_DEG = 16;
const WINDBACK_MS = 250;
const SPIN_MS = 4000;
const SETTLE_MS = 550;

type SpinPhase = 'idle' | 'windback' | 'spin' | 'settle';

export const FortuneWheelView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const { freeSpins, extraSpins, spinCost, spinCostType, prizes, recentWins, pendingPrizeId, isSpinning, open, spin, buySpin, finishSpin } =
        useFortuneWheel();
    const canManage = useHasPermission('acc_wheeladmin');

    const [rotation, setRotation] = useState(0);
    const [phase, setPhase] = useState<SpinPhase>('idle');
    const [revealPrize, setRevealPrize] = useState<IWheelPrize | null>(null);
    const [wheelScale, setWheelScale] = useState(1);
    const [iconScale, setIconScale] = useState(1);

    const rotationRef = useRef(0);
    const targetRef = useRef(0);
    const phaseRef = useRef<SpinPhase>('idle');
    const wonPrizeRef = useRef<IWheelPrize | null>(null);
    const prizesRef = useRef<IWheelPrize[]>([]);
    const wheelHostRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    prizesRef.current = prizes;

    const reducedMotion = useMemo(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);

    const setSpinPhase = (next: SpinPhase) => {
        phaseRef.current = next;
        setPhase(next);
    };

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'fortune-wheel/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (isVisible) open();
    }, [isVisible, open]);

    // Keep the wheel fitting its container without rewriting the px-based
    // slice/icon math: scale the whole wheel to the width it gets and, when the
    // stage sits beside the winners with a fixed height (a phone held sideways),
    // to the height left under the texts and the pills.
    useEffect(() => {
        const host = wheelHostRef.current;
        const stage = stageRef.current;
        if (!host || !stage || typeof ResizeObserver === 'undefined') return;

        const measure = () => {
            let scale = Math.min(1, (host.clientWidth || WHEEL_SIZE) / WHEEL_SIZE);

            if (window.matchMedia(WHEEL_ROW_LAYOUT).matches) {
                const siblings = Array.from(stage.children).filter((child) => child !== host) as HTMLElement[];
                const taken = siblings.reduce((sum, child) => sum + child.offsetHeight, 0) + WHEEL_STAGE_GAP * siblings.length;
                const budget = stage.clientHeight - taken;

                if (budget > 0) scale = Math.min(scale, budget / WHEEL_SIZE);
            }

            setWheelScale((prev) => (Math.abs(prev - scale) < 0.005 ? prev : scale));

            const boost = window.matchMedia(TOUCH_LAYOUT).matches ? Math.min(MAX_ICON_SCALE, TOUCH_ICON_BOOST / scale) : 1;
            setIconScale((prev) => (Math.abs(prev - boost) < 0.005 ? prev : boost));
        };

        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(host);
        observer.observe(stage);

        return () => observer.disconnect();
    }, [isVisible]);

    // Drive the spin animation when the server reports the winning slice.
    useEffect(() => {
        if (pendingPrizeId < 0) return;

        const list = prizesRef.current;
        const idx = list.findIndex((prize) => prize.id === pendingPrizeId);

        if (!list.length || idx < 0) {
            finishSpin();
            return;
        }

        wonPrizeRef.current = list[idx];

        const sliceAngle = 360 / list.length;
        const centerAngle = (idx + 0.5) * sliceAngle;
        const current = rotationRef.current;
        const target = current - (current % 360) + FULL_TURNS * 360 + (360 - centerAngle);
        targetRef.current = target;

        // A closed window has no wheel whose transition could end the spin, so it ended never: the spin button
        // stayed disabled until a reload. Land on the prize at once; the reveal waits for the next open.
        if (!isVisible) {
            setSpinPhase('idle');
            rotationRef.current = target;
            setRotation(target);
            setRevealPrize(list[idx]);
            finishSpin();
            return;
        }

        if (reducedMotion) {
            // Single straightforward move to the target, no flourish.
            setSpinPhase('spin');
            rotationRef.current = target;
            setRotation(target);
            return;
        }

        // Phase 1: tiny anticipation wind-back before the spin.
        setSpinPhase('windback');
        const back = current - WINDBACK_DEG;
        rotationRef.current = back;
        setRotation(back);
    }, [pendingPrizeId, finishSpin, reducedMotion, isVisible]);

    const finishReveal = () => {
        setSpinPhase('idle');
        setRevealPrize(wonPrizeRef.current);
        finishSpin();
    };

    const handleTransitionEnd = (event: TransitionEvent<HTMLDivElement>) => {
        // Only react to the wheel's own transform transition finishing. Child
        // elements (prize icons, badges) can emit their own bubbling
        // transitionend events; without this guard they'd advance the spin
        // phase machine early and reveal the prize before the wheel stops.
        if (event.target !== event.currentTarget || event.propertyName !== 'transform') return;

        switch (phaseRef.current) {
            case 'windback':
                // Phase 2: spin fast, overshooting the target slightly.
                setSpinPhase('spin');
                rotationRef.current = targetRef.current + OVERSHOOT_DEG;
                setRotation(rotationRef.current);
                return;
            case 'spin':
                if (reducedMotion) {
                    finishReveal();
                    return;
                }
                // Phase 3: settle back from the overshoot onto the target.
                setSpinPhase('settle');
                rotationRef.current = targetRef.current;
                setRotation(rotationRef.current);
                return;
            case 'settle':
                finishReveal();
                return;
        }
    };

    const sliceAngle = prizes.length ? 360 / prizes.length : 0;

    const background = useMemo(() => {
        if (!prizes.length) return SLICE_COLORS[0];

        const stops = prizes.map((_, i) => `${SLICE_COLORS[i % 2]} ${i * sliceAngle}deg ${(i + 1) * sliceAngle}deg`).join(', ');
        return `conic-gradient(${stops})`;
    }, [prizes, sliceAngle]);

    const wheelTransition = useMemo(() => {
        switch (phase) {
            case 'windback':
                return `transform ${WINDBACK_MS}ms ease-in`;
            case 'spin':
                return `transform ${SPIN_MS}ms cubic-bezier(0.12,0.78,0.2,1)`;
            case 'settle':
                return `transform ${SETTLE_MS}ms ease-out`;
            default:
                return 'none';
        }
    }, [phase]);

    if (!isVisible) return null;

    const canSpin = freeSpins + extraSpins > 0 && !isSpinning && prizes.length > 0;

    return (
        <NitroCard className="ui-flat ui-flat--forms wheel-card w-[780px] max-w-[96vw]" uniqueKey="fortune-wheel">
            <NitroCard.Header headerText={LocalizeText('wheel.title')} onCloseClick={() => setIsVisible(false)} />
            <NitroCard.Content>
                <div className="wheel-body">
                    <div className="wheel-layout">
                        <div ref={stageRef} className="wheel-stage">
                            <div ref={wheelHostRef} className="wheel-host" style={{ height: WHEEL_SIZE * wheelScale }}>
                                <div
                                    className="absolute left-1/2 top-0"
                                    style={{
                                        width: WHEEL_SIZE,
                                        height: WHEEL_SIZE,
                                        transform: `translateX(-50%) scale(${wheelScale})`,
                                        transformOrigin: 'top center'
                                    }}
                                >
                                    <div className="wheel-pointer" style={{ borderTopColor: RIM }} />
                                    <div
                                        className="wheel-disc"
                                        style={{ background, borderColor: RIM, transform: `rotate(${rotation}deg)`, transition: wheelTransition }}
                                        onTransitionEnd={handleTransitionEnd}
                                    >
                                        {prizes.map((_, i) => (
                                            <div
                                                key={`divider-${i}`}
                                                className="wheel-divider"
                                                style={{ height: `${WHEEL_SIZE / 2}px`, transform: `translateX(-1px) rotate(${i * sliceAngle}deg)`, background: DIVIDER }}
                                            />
                                        ))}
                                        {prizes.map((prize, i) => {
                                            const centerAngle = (i + 0.5) * sliceAngle;
                                            return (
                                                <div
                                                    key={prize.id}
                                                    className="absolute left-1/2 top-1/2"
                                                    style={{ transform: `rotate(${centerAngle}deg) translateY(-${ICON_RADIUS}px) rotate(-${centerAngle}deg)` }}
                                                >
                                                    <div className="wheel-slice-icon -translate-x-1/2 -translate-y-1/2" style={{ transform: `scale(${iconScale})` }}>
                                                        {renderPrizeIcon(prize)}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <div className="wheel-hub" style={{ borderColor: RIM, background: HUB }} />
                                </div>
                            </div>
                            <p className="ui-pane__title wheel-free">{LocalizeText('wheel.free.today', ['count'], [freeSpins.toString()])}</p>
                            <p className="ui-note">{LocalizeText('wheel.extra', ['count'], [extraSpins.toString()])}</p>
                            <div className="wheel-actions">
                                <button type="button" className="ui-pill ui-pill--accent" disabled={!canSpin} onClick={() => spin()}>
                                    {LocalizeText('wheel.spin')}
                                </button>
                                <button type="button" className="ui-pill" onClick={() => buySpin()}>
                                    {LocalizeText('wheel.buy')} {spinCost}
                                    <LayoutCurrencyIcon type={spinCostType} />
                                </button>
                                {canManage && (
                                    <button type="button" className="ui-pill" onClick={() => setIsSettingsOpen(true)}>
                                        {LocalizeText('wheel.settings')}
                                    </button>
                                )}
                            </div>
                        </div>
                        <aside className="ui-pane wheel-winners">
                            <p className="ui-pane__title">{LocalizeText('wheel.winners')}</p>
                            <div className="wheel-winners__list">
                                {recentWins.map((win, i) => (
                                    <div key={i} className="ui-row wheel-winners__row">
                                        <span className="ui-row__icon wheel-winners__avatar">
                                            <LayoutAvatarImageView figure={win.look} headOnly compactHead compactHeadSize={36} direction={2} />
                                        </span>
                                        <span className="ui-row__copy">
                                            <span className="ui-row__title">{win.username}</span>
                                            <span className="ui-row__desc">{win.prizeLabel}</span>
                                        </span>
                                    </div>
                                ))}
                                {!recentWins.length && <p className="ui-note">{LocalizeText('wheel.winners.empty')}</p>}
                            </div>
                        </aside>
                    </div>
                    {revealPrize && <WheelWinReveal prize={revealPrize} onDismiss={() => setRevealPrize(null)} />}
                </div>
            </NitroCard.Content>
            {canManage && isSettingsOpen && <FortuneWheelSettingsView onClose={() => setIsSettingsOpen(false)} />}
        </NitroCard>
    );
};
