import { FC, PropsWithChildren, RefObject, useEffect, useId, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { PearPhoneIcons } from './PearPhoneIcons';
import { PHONE_BEZEL, PHONE_HEIGHT, PHONE_RING, PHONE_WIDTH, pearClipPath, pearPath, pearSideButtons } from './pearPhoneShape';

/* fixed geometry: computed once, not on every render or clock tick */
const PHONE_OUTLINE = pearPath();
const PHONE_CLIP = pearClipPath();
const PHONE_KEYS = pearSideButtons();

const formatClock = (date: Date): string => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const msToNextMinute = (date: Date): number => 60000 - (date.getSeconds() * 1000 + date.getMilliseconds());

export interface PearPhoneShellProps {
    phoneRef: RefObject<HTMLDivElement>;
    /** From useWindowFitZoom: the phone is drawn for a monitor and zoomed to the viewport. */
    zoom: number;
    /** Body modifier: live, roll, photo, edit, checkout, messenger. */
    variant: string;
    className?: string;
    /** Home bar press: the app hands the phone back to the launcher. Omitted on the launcher itself. */
    onHome?: () => void;
}

/**
 * The pear-shaped phone every "device" window is drawn in: side keys behind a
 * clipped body with punch-hole lens and status bar, white ring and dark bezel
 * on top as strokes of the same outline. The screen content goes in children,
 * positioned against the 480x671 body (see pearPhoneShape.ts).
 */
export const PearPhoneShell: FC<PropsWithChildren<PearPhoneShellProps>> = ({ phoneRef, zoom, variant, className = '', onHome = null, children }) => {
    const [clock, setClock] = useState(() => formatClock(new Date()));
    const gradientId = useId();
    const phoneStyle = (zoom === 1) ? { width: PHONE_WIDTH, height: PHONE_HEIGHT } : { width: PHONE_WIDTH, height: PHONE_HEIGHT, zoom };

    useEffect(() => {
        // tick exactly on the minute change, like a real status bar
        let timer = 0;
        const tick = () => {
            const now = new Date();

            setClock(formatClock(now));
            timer = window.setTimeout(tick, msToNextMinute(now));
        };

        timer = window.setTimeout(tick, msToNextMinute(new Date()));

        return () => window.clearTimeout(timer);
    }, []);

    return (
        <div ref={phoneRef} className={`nitro-camera-phone${className ? ` ${className}` : ''}`} style={phoneStyle}>
            <svg className="nitro-camera-phone__shell" viewBox={`0 0 ${PHONE_WIDTH} ${PHONE_HEIGHT}`} aria-hidden="true">
                {PHONE_KEYS.map((button, index) => (
                    <rect
                        key={index}
                        className="nitro-camera-phone__key"
                        x={-button.length / 2}
                        y={-4}
                        width={button.length}
                        height={8}
                        rx={3}
                        transform={`translate(${button.x} ${button.y}) rotate(${button.angle})`}
                    />
                ))}
            </svg>
            <div className={`nitro-camera-phone__body nitro-camera-phone__body--${variant} drag-handler`} style={{ clipPath: PHONE_CLIP }}>
                <div className="nitro-camera-phone__lens" aria-hidden="true" />
                <div className="nitro-camera-phone__status" aria-hidden="true">
                    <span>{clock}</span>
                    <span className="nitro-camera-phone__status-icons">
                        <PearPhoneIcons.Signal />
                        <PearPhoneIcons.Battery />
                    </span>
                </div>
                {children}
                {onHome ? (
                    <button type="button" className="nitro-camera-phone__home" aria-label={localizeWithFallback('phone.home', 'Home')} title={localizeWithFallback('phone.home', 'Home')} onClick={onHome} />
                ) : (
                    <div className="nitro-camera-phone__home" aria-hidden="true" />
                )}
            </div>
            <svg className="nitro-camera-phone__ring" viewBox={`0 0 ${PHONE_WIDTH} ${PHONE_HEIGHT}`} aria-hidden="true" style={{ clipPath: PHONE_CLIP }}>
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset="1" stopColor="#dfe3ea" />
                    </linearGradient>
                </defs>
                <path d={PHONE_OUTLINE} fill="none" stroke="#0b0e14" strokeWidth={(PHONE_RING + PHONE_BEZEL) * 2} />
                <path d={PHONE_OUTLINE} fill="none" stroke={`url(#${gradientId})`} strokeWidth={PHONE_RING * 2} />
            </svg>
        </div>
    );
};
