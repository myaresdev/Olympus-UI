import { CSSProperties, FC, KeyboardEvent, useCallback, useId, useMemo, useRef, useState } from 'react';
import { BezelIcon, BezelIconId } from './AvatarBezelIcons';

/**
 * The bezel: one SVG band of equal ring segments over the avatar's head and a
 * pill floating above its apex that shows the title, or the hovered item's name
 * while the pointer is on a segment. All geometry is computed here from the
 * radii below; the CSS only paints. ContextMenuView centres the wrapper on the
 * avatar and rests its bottom edge BEZEL_DROP px below the top of the head (see
 * AvatarInfoWidgetOwnAvatarView), so the head sits inside the arc instead of under it.
 */
export const BEZEL_WIDTH = 280;
export const BEZEL_HEIGHT = 116;
export const BEZEL_CX = 140;
/* The arc centre sits below the SVG: only the cap of the ring is drawn, and the
   band's lowest points stay 23px above the wrapper's bottom edge. */
export const BEZEL_CY = 167;
export const BEZEL_R_IN = 129;
export const BEZEL_R_OUT = 165;
/* Icons sit inward of the middle so the sub-menu mark fits between them and the rim. */
/* Icons ride a little above the band's centre line so the submenu mark fits
   under them, inside the inner edge. */
export const BEZEL_ICON_RADIUS = 147;
/* Corner radius of the band's ends, the theme's --ui-radius-md: the 16px card
   radius on a 36px band would read as a half circle again. */
export const BEZEL_CAP = 10;
/* 110 degrees on a 165px radius: a shallow cap over the head, not a ring around it. */
export const BEZEL_SWEEP = 110;
export const BEZEL_CROWN_HEIGHT = 32;
/* Air between the crown and the band's outer edge: the two never overlap. */
export const BEZEL_CROWN_GAP = 6;
/* Room above the SVG for the crown and its gap. */
export const BEZEL_TOP = BEZEL_CROWN_HEIGHT + BEZEL_CROWN_GAP;
export const BEZEL_ICON_SIZE = 22;
export const BEZEL_MARK_SIZE = 9;
export const BEZEL_MARK_RADIUS = 133;
/* The tail under the band's apex, same 18x10 as the chat bar bubbles
   (.swf-chat-bubble-tail): it points at the head the menu belongs to. */
export const BEZEL_TAIL_WIDTH = 18;
export const BEZEL_TAIL_HEIGHT = 10;
/* At room zoom 1 the avatar's bounding box starts this far above the drawn head
   (measured on a standing figure without a hat; hats use that air). */
export const AVATAR_BOX_HEAD_TOP = 36;

export interface BezelItem {
    id: string;
    icon: BezelIconId;
    label: string;
    onClick: () => void;
    disabled?: boolean;
    hasSub?: boolean;
    locked?: boolean;
    variant?: 'back';
}

export interface AvatarBezelMenuProps {
    items: BezelItem[];
    title: string;
    titleVariant: 'name' | 'sub';
    onTitleClick?: () => void;
    onEscape?: () => void;
}

const fixed = (value: number) => Number(value.toFixed(3));

export const polar = (cx: number, cy: number, r: number, degrees: number) => {
    const radians = (degrees * Math.PI) / 180;

    return { x: fixed(cx + r * Math.sin(radians)), y: fixed(cy - r * Math.cos(radians)) };
};

export const arcSegmentPath = (cx: number, cy: number, rIn: number, rOut: number, a0: number, a1: number) => {
    const o0 = polar(cx, cy, rOut, a0);
    const o1 = polar(cx, cy, rOut, a1);
    const i0 = polar(cx, cy, rIn, a0);
    const i1 = polar(cx, cy, rIn, a1);
    const large = a1 - a0 > 180 ? 1 : 0;

    return `M${o0.x} ${o0.y}A${rOut} ${rOut} 0 ${large} 1 ${o1.x} ${o1.y}L${i1.x} ${i1.y}A${rIn} ${rIn} 0 ${large} 0 ${i0.x} ${i0.y}Z`;
};

export const arcPath = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    const p0 = polar(cx, cy, r, a0);
    const p1 = polar(cx, cy, r, a1);
    const large = a1 - a0 > 180 ? 1 : 0;

    return `M${p0.x} ${p0.y}A${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
};

export const segmentAngles = (count: number, sweep = BEZEL_SWEEP) => {
    const step = sweep / count;
    const start = -sweep / 2;

    return Array.from({ length: count }, (_, index) => {
        const a0 = start + index * step;
        const a1 = a0 + step;

        return { a0, a1, mid: (a0 + a1) / 2 };
    });
};

const degrees = (radians: number) => (radians * 180) / Math.PI;

/* A ring slice whose corners at the a0 end (capStart) and the a1 end (capEnd) are
   rounded like a card's corners: each corner arc is tangent to the outer (or inner)
   circle and to the radial end line. A corner circle of radius cap whose centre is
   on the radius rOut - cap touches the end line where that centre is cap away from
   it, i.e. at asin(cap / (rOut - cap)) before the end angle. With a cap of 0 the
   end is the plain radial line, so the cells tile the band exactly. */
export const roundedBandPath = (cx: number, cy: number, rIn: number, rOut: number, a0: number, a1: number, capStart: number, capEnd = capStart) => {
    const large = a1 - a0 > 180 ? 1 : 0;
    const end = (cap: number, angle: number, sign: 1 | -1) => {
        if (!cap) return { outer: polar(cx, cy, rOut, angle), inner: polar(cx, cy, rIn, angle), corners: '' };

        const outerShift = degrees(Math.asin(cap / (rOut - cap)));
        const innerShift = degrees(Math.asin(cap / (rIn + cap)));
        const outerFoot = (rOut - cap) * Math.cos(Math.asin(cap / (rOut - cap)));
        const innerFoot = (rIn + cap) * Math.cos(Math.asin(cap / (rIn + cap)));
        const outer = polar(cx, cy, rOut, angle - sign * outerShift);
        const inner = polar(cx, cy, rIn, angle - sign * innerShift);
        const footOuter = polar(cx, cy, outerFoot, angle);
        const footInner = polar(cx, cy, innerFoot, angle);
        const corner = (to: { x: number; y: number }) => `A${cap} ${cap} 0 0 1 ${to.x} ${to.y}`;
        const corners =
            sign === 1
                ? `${corner(footOuter)}L${footInner.x} ${footInner.y}${corner(inner)}`
                : `${corner(footInner)}L${footOuter.x} ${footOuter.y}${corner(outer)}`;

        return { outer, inner, corners };
    };
    const start = end(capStart, a0, -1);
    const finish = end(capEnd, a1, 1);
    const closeEnd = finish.corners || `L${finish.inner.x} ${finish.inner.y}`;

    return (
        `M${start.outer.x} ${start.outer.y}A${rOut} ${rOut} 0 ${large} 1 ${finish.outer.x} ${finish.outer.y}${closeEnd}` +
        `A${rIn} ${rIn} 0 ${large} 0 ${start.inner.x} ${start.inner.y}${start.corners}Z`
    );
};

export const BEZEL_BAND_PATH = roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, -BEZEL_SWEEP / 2, BEZEL_SWEEP / 2, BEZEL_CAP);
/* Top and bottom of the band, for the vertical gradient of the active segment. */
export const BEZEL_BAND_TOP = BEZEL_CY - BEZEL_R_OUT;
export const BEZEL_BAND_BOTTOM = polar(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_SWEEP / 2).y;

const crownStyle: CSSProperties = { top: BEZEL_TOP + BEZEL_CY - BEZEL_R_OUT - BEZEL_CROWN_GAP };

/* The tail hangs from the inner edge where the band meets its two base corners;
   its fill starts 1px inside the band to cover the rim under it. */
const tailBaseY = fixed(BEZEL_CY - Math.sqrt(BEZEL_R_IN ** 2 - (BEZEL_TAIL_WIDTH / 2) ** 2));
const tailTipY = fixed(BEZEL_CY - BEZEL_R_IN + BEZEL_TAIL_HEIGHT);
const tailLeft = BEZEL_CX - BEZEL_TAIL_WIDTH / 2;
const tailRight = BEZEL_CX + BEZEL_TAIL_WIDTH / 2;
export const BEZEL_TAIL_FILL_PATH = `M${tailLeft} ${fixed(tailBaseY - 1)}L${tailRight} ${fixed(tailBaseY - 1)}L${BEZEL_CX} ${tailTipY}Z`;
export const BEZEL_TAIL_RIM_PATH = `M${tailLeft} ${tailBaseY}L${BEZEL_CX} ${tailTipY}L${tailRight} ${tailBaseY}`;
/* Where the tail's tip is, from the top of the wrapper. */
export const BEZEL_TAIL_TIP = BEZEL_TOP + tailTipY;

export const AvatarBezelMenu: FC<AvatarBezelMenuProps> = ({ items, title, titleVariant, onTitleClick = null, onEscape = null }) => {
    const [hovered, setHovered] = useState<number>(null);
    const [focused, setFocused] = useState<number>(null);
    const segmentRefs = useRef<SVGGElement[]>([]);
    const uid = useId().replace(/\W/g, '');
    const activeFillId = `bezel-active-fill-${uid}`;
    const cellClipId = (index: number) => `bezel-cell-clip-${uid}-${index}`;
    const count = Math.max(items.length, 1);
    const angles = useMemo(() => segmentAngles(count), [count]);
    /* Each cell is its own outline: the first and last take the band's rounded ends. */
    const cells = useMemo(
        () =>
            angles.map(({ a0, a1 }, index) =>
                roundedBandPath(BEZEL_CX, BEZEL_CY, BEZEL_R_IN, BEZEL_R_OUT, a0, a1, index === 0 ? BEZEL_CAP : 0, index === count - 1 ? BEZEL_CAP : 0)
            ),
        [angles, count]
    );

    const activeIndex = hovered ?? focused;
    const label = (activeIndex !== null && items[activeIndex]?.label) || null;

    const focusSegment = useCallback(
        (from: number, direction: 1 | -1) => {
            for (let step = 1; step <= items.length; step++) {
                const index = (from + direction * step + items.length) % items.length;

                if (!items[index].disabled) {
                    segmentRefs.current[index]?.focus();
                    return;
                }
            }
        },
        [items]
    );

    const onSegmentKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
        switch (event.key) {
            case 'ArrowRight':
            case 'ArrowDown':
                event.preventDefault();
                focusSegment(index, 1);
                break;
            case 'ArrowLeft':
            case 'ArrowUp':
                event.preventDefault();
                focusSegment(index, -1);
                break;
            case 'Enter':
            case ' ':
                event.preventDefault();
                if (!items[index].disabled) items[index].onClick();
                break;
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape' || !onEscape) return;

        event.preventDefault();
        event.stopPropagation();
        onEscape();
    };

    return (
        <div className="bezel" onKeyDown={onKeyDown}>
            <svg
                aria-label={title}
                className="bezel-svg"
                height={BEZEL_HEIGHT}
                role="menu"
                style={{ top: BEZEL_TOP }}
                viewBox={`0 0 ${BEZEL_WIDTH} ${BEZEL_HEIGHT}`}
                width={BEZEL_WIDTH}
            >
                <defs>
                    {cells.map((cell, index) => (
                        <clipPath key={cell} id={cellClipId(index)}>
                            <path d={cell} />
                        </clipPath>
                    ))}
                    <linearGradient gradientUnits="userSpaceOnUse" id={activeFillId} x1="0" x2="0" y1={BEZEL_BAND_TOP} y2={BEZEL_BAND_BOTTOM}>
                        <stop className="bezel-active-fill__top" offset="0" />
                        <stop className="bezel-active-fill__bottom" offset="1" />
                    </linearGradient>
                </defs>
                <g className="bezel-band">
                    <path className="bezel-band__fill" d={BEZEL_BAND_PATH} />
                    <g className="bezel-segs">
                        {items.map((item, index) => {
                            const { mid } = angles[index];
                            const iconCenter = polar(BEZEL_CX, BEZEL_CY, BEZEL_ICON_RADIUS, mid);
                            const markCenter = polar(BEZEL_CX, BEZEL_CY, BEZEL_MARK_RADIUS, mid);
                            const classes = ['bezel-seg'];
                            const active = activeIndex === index;

                            if (item.variant === 'back') classes.push('bezel-seg--back');
                            if (item.disabled) classes.push('is-disabled');
                            if (item.locked) classes.push('is-locked');
                            if (active) classes.push('is-active');

                            return (
                                <g
                                    key={item.id}
                                    ref={(element) => {
                                        segmentRefs.current[index] = element;
                                    }}
                                    aria-disabled={item.disabled ? 'true' : undefined}
                                    aria-label={item.label}
                                    className={classes.join(' ')}
                                    data-item={item.id}
                                    role="button"
                                    tabIndex={item.disabled ? -1 : 0}
                                    onBlur={() => setFocused((current) => (current === index ? null : current))}
                                    onClick={() => {
                                        if (!item.disabled) item.onClick();
                                    }}
                                    onFocus={() => setFocused(index)}
                                    onKeyDown={(event) => onSegmentKeyDown(event, index)}
                                    onMouseEnter={() => setHovered(index)}
                                    onMouseLeave={() => setHovered((current) => (current === index ? null : current))}
                                >
                                    <path
                                        className="bezel-seg__fill"
                                        d={cells[index]}
                                        style={active && item.variant !== 'back' ? { fill: `url(#${activeFillId})` } : undefined}
                                    />
                                    <path className="bezel-seg__edge" clipPath={`url(#${cellClipId(index)})`} d={cells[index]} />
                                    <g className="bezel-seg__icon">
                                        <BezelIcon
                                            icon={item.icon}
                                            size={BEZEL_ICON_SIZE}
                                            x={iconCenter.x - BEZEL_ICON_SIZE / 2}
                                            y={iconCenter.y - BEZEL_ICON_SIZE / 2}
                                        />
                                    </g>
                                    {(item.hasSub || item.locked) && (
                                        <g className="bezel-seg__mark">
                                            <BezelIcon
                                                icon={item.locked ? 'lock' : 'chevron-right'}
                                                size={BEZEL_MARK_SIZE}
                                                x={markCenter.x - BEZEL_MARK_SIZE / 2}
                                                y={markCenter.y - BEZEL_MARK_SIZE / 2}
                                            />
                                        </g>
                                    )}
                                </g>
                            );
                        })}
                    </g>
                    <path className="bezel-band__rim" d={BEZEL_BAND_PATH} />
                    <path className="bezel-tail__fill" d={BEZEL_TAIL_FILL_PATH} />
                    <path className="bezel-tail__rim" d={BEZEL_TAIL_RIM_PATH} />
                </g>
            </svg>
            <button
                aria-label={title}
                className={`bezel-crown bezel-crown--${titleVariant}${label ? ' is-naming' : ''}`}
                style={crownStyle}
                type="button"
                onClick={() => onTitleClick?.()}
            >
                <span aria-live="polite" className="bezel-crown__text">
                    {label ?? title}
                </span>
                {titleVariant === 'name' && !label && <BezelIcon className="bezel-crown__chevron" icon="chevron-down" size={12} />}
            </button>
        </div>
    );
};
