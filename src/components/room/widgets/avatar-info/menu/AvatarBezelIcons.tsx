import { FC, ReactNode, useId } from 'react';
import signExclamation from '../../../../../assets/images/avatar-menu/air/sign-exclamation.png';
import signHeart from '../../../../../assets/images/avatar-menu/air/sign-heart.png';
import signRed from '../../../../../assets/images/avatar-menu/air/sign-red.png';
import signSkull from '../../../../../assets/images/avatar-menu/air/sign-skull.png';
import signSmile from '../../../../../assets/images/avatar-menu/air/sign-smile.png';
import signSoccer from '../../../../../assets/images/avatar-menu/air/sign-soccer.png';
import signYellow from '../../../../../assets/images/avatar-menu/air/sign-yellow.png';

/**
 * Monoline glyphs for the avatar bezel, all on the 24px grid with the 1.75px
 * round stroke the theme's inline SVG icons use. Drawn with paths only, except
 * the signs: the sign artwork is the Habbo sign itself, not UI iconography, so
 * the AIR sprites are placed at their native size.
 */
export type SignSpriteId = 'sign-heart' | 'sign-skull' | 'sign-exclamation' | 'sign-smile' | 'sign-soccer' | 'sign-yellow' | 'sign-red';

export type BezelIconId =
    | 'tshirt'
    | 'hand'
    | 'music'
    | 'sign-card'
    | 'sparkles'
    | 'armchair'
    | 'dots'
    | 'chevron-left'
    | 'chevron-right'
    | 'chevron-down'
    | 'chair'
    | 'stand'
    | 'heart'
    | 'smile'
    | 'zzz'
    | 'drop'
    | 'mug'
    | 'pencil'
    | 'trophy'
    | 'bolt'
    | 'id-card'
    | 'search'
    | 'lock'
    | 'dance-1'
    | 'dance-2'
    | 'dance-3'
    | 'dance-4'
    | 'sign-0'
    | 'sign-1'
    | 'sign-2'
    | 'sign-3'
    | 'sign-4'
    | 'sign-5'
    | 'sign-6'
    | 'sign-7'
    | 'sign-8'
    | 'sign-9'
    | 'sign-10'
    | 'user-plus'
    | 'swap'
    | 'whisper'
    | 'thumbs-up'
    | 'eye'
    | 'eye-off'
    | 'flag'
    | 'shield'
    | 'star'
    | 'gift'
    | 'boot'
    | 'mic-off'
    | 'ban'
    | 'key'
    | 'bell'
    | 'heart-off'
    | 'bobba'
    | 'clock'
    | 'infinity'
    | 'num-18'
    | 'num-24'
    | 'num-60'
    | 'paw'
    | 'box'
    | 'cart'
    | 'horseshoe'
    | 'leaf'
    | SignSpriteId;

interface SignSprite {
    src: string;
    width: number;
    height: number;
    /* A white glyph in the AIR sheet: drawn as a mask filled with the current colour. */
    mask?: boolean;
}

export const SIGN_SPRITES: Record<SignSpriteId, SignSprite> = {
    'sign-heart': { src: signHeart, width: 15, height: 13 },
    'sign-skull': { src: signSkull, width: 12, height: 12 },
    'sign-exclamation': { src: signExclamation, width: 7, height: 17 },
    'sign-smile': { src: signSmile, width: 7, height: 14, mask: true },
    'sign-soccer': { src: signSoccer, width: 20, height: 20 },
    'sign-yellow': { src: signYellow, width: 11, height: 19 },
    'sign-red': { src: signRed, width: 11, height: 19 }
};

type GlyphId = Exclude<BezelIconId, SignSpriteId>;

const isSignSprite = (icon: BezelIconId): icon is SignSpriteId => icon in SIGN_SPRITES;

const digit = (value: string): ReactNode => (
    <text
        dominantBaseline="central"
        fill="currentColor"
        fontFamily="var(--ui-font)"
        fontSize="15"
        fontWeight="700"
        stroke="none"
        textAnchor="middle"
        x="12"
        y="12"
    >
        {value}
    </text>
);

const GLYPHS: Record<GlyphId, ReactNode> = {
    tshirt: <path d="M16 4l4 3-2 3-2-1v11H8V9l-2 1-2-3 4-3a4 4 0 0 0 8 0z" />,
    hand: (
        <>
            <path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11" />
            <path d="M10 10V4.5a1.5 1.5 0 0 1 3 0V10" />
            <path d="M13 10V5.5a1.5 1.5 0 0 1 3 0V12" />
            <path d="M16 12V9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-12 0v-2.5a1.5 1.5 0 0 1 3 0" />
        </>
    ),
    music: (
        <>
            <path d="M9 18V5l10-2v13" />
            <circle cx="7" cy="18" r="2" />
            <circle cx="17" cy="16" r="2" />
        </>
    ),
    'sign-card': (
        <>
            <rect height="12" rx="2" width="18" x="3" y="4" />
            <path d="M8 10h8" />
            <path d="M12 16v5" />
        </>
    ),
    sparkles: (
        <>
            <path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z" />
            <path d="M19 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
        </>
    ),
    armchair: (
        <>
            <path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4" />
            <path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z" />
            <path d="M6 20v1M18 20v1" />
        </>
    ),
    dots: (
        <>
            <circle cx="6" cy="12" fill="currentColor" r="1.4" stroke="none" />
            <circle cx="12" cy="12" fill="currentColor" r="1.4" stroke="none" />
            <circle cx="18" cy="12" fill="currentColor" r="1.4" stroke="none" />
        </>
    ),
    'chevron-left': <path d="M14 6l-6 6 6 6" />,
    'chevron-right': <path d="M9 6l6 6-6 6" />,
    'chevron-down': <path d="M6 9l6 6 6-6" />,
    chair: (
        <>
            <path d="M7 12V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v7" />
            <path d="M5 12h14v3H5z" />
            <path d="M7 15v5M17 15v5" />
        </>
    ),
    stand: (
        <>
            <circle cx="12" cy="5" r="2" />
            <path d="M12 8v7" />
            <path d="M8 11h8" />
            <path d="M9 21l3-6 3 6" />
        </>
    ),
    heart: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />,
    smile: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M8 14s1.5 2 4 2 4-2 4-2" />
            <path d="M9 9.5h.01M15 9.5h.01" />
        </>
    ),
    zzz: (
        <>
            <path d="M4 14h5l-5 6h5" />
            <path d="M11 8h5l-5 6h5" />
            <path d="M16 3h4l-4 5h4" />
        </>
    ),
    drop: (
        <>
            <path d="M12 3v11" />
            <path d="M8 10l4 4 4-4" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </>
    ),
    mug: (
        <>
            <path d="M5 8h10v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
            <path d="M15 10h2a2.5 2.5 0 0 1 0 5h-2" />
            <path d="M4 21h13" />
        </>
    ),
    pencil: (
        <>
            <path d="M4 20l4-1L19 8a2 2 0 0 0-3-3L5 16l-1 4z" />
            <path d="M14 6l4 4" />
        </>
    ),
    trophy: (
        <>
            <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
            <path d="M8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3" />
            <path d="M12 13v4M9 20h6M10 17h4" />
        </>
    ),
    bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z" />,
    'id-card': (
        <>
            <rect height="14" rx="2" width="18" x="3" y="5" />
            <circle cx="8.5" cy="11" r="2" />
            <path d="M13 9h5M13 13h5M6 16h5" />
        </>
    ),
    search: (
        <>
            <circle cx="11" cy="11" r="6" />
            <path d="M20 20l-4.5-4.5" />
        </>
    ),
    lock: (
        <>
            <rect height="10" rx="2" width="14" x="5" y="11" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
    ),
    'dance-1': digit('1'),
    'dance-2': digit('2'),
    'dance-3': digit('3'),
    'dance-4': digit('4'),
    'sign-0': digit('0'),
    'sign-1': digit('1'),
    'sign-2': digit('2'),
    'sign-3': digit('3'),
    'sign-4': digit('4'),
    'sign-5': digit('5'),
    'sign-6': digit('6'),
    'sign-7': digit('7'),
    'sign-8': digit('8'),
    'sign-9': digit('9'),
    'sign-10': digit('10'),
    'user-plus': (
        <>
            <circle cx="9" cy="8" r="3.5" />
            <path d="M3 20v-1a6 6 0 0 1 12 0v1" />
            <path d="M18 8v6M15 11h6" />
        </>
    ),
    swap: (
        <>
            <path d="M4 8h13l-3-3M20 16H7l3 3" />
        </>
    ),
    whisper: (
        <>
            <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H6a2 2 0 0 1-2-2z" />
            <path d="M8 9h8M8 12h5" />
        </>
    ),
    'thumbs-up': (
        <>
            <path d="M7 11v9H4v-9z" />
            <path d="M7 11l4-7a2 2 0 0 1 3 2v4h4a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7" />
        </>
    ),
    eye: (
        <>
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
        </>
    ),
    'eye-off': (
        <>
            <path d="M3 3l18 18" />
            <path d="M10.6 5.2A10.6 10.6 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9" />
            <path d="M6.6 6.6C3.6 8.6 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </>
    ),
    flag: (
        <>
            <path d="M5 21V4" />
            <path d="M5 4h11l-1.5 3.5L16 11H5" />
        </>
    ),
    shield: (
        <>
            <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
            <path d="M9 12l2 2 4-4" />
        </>
    ),
    star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
    gift: (
        <>
            <rect height="5" rx="1" width="18" x="3" y="8" />
            <path d="M5 13v7h14v-7M12 8v12" />
            <path d="M12 8c-1.5-3-6-3-6-.5S10.5 8 12 8c1.5 0 6 0 6-2.5S13.5 5 12 8z" />
        </>
    ),
    boot: (
        <>
            <path d="M7 3h6v8l6 3v3H7z" />
            <path d="M7 17v3h12v-3" />
        </>
    ),
    'mic-off': (
        <>
            <path d="M3 3l18 18" />
            <path d="M9 9v3a3 3 0 0 0 5 2.2" />
            <path d="M15 10V6a3 3 0 0 0-6 0v1" />
            <path d="M5 11a7 7 0 0 0 11.5 5.3M19 11a7 7 0 0 1-.6 2.8" />
            <path d="M12 18v3" />
        </>
    ),
    ban: (
        <>
            <circle cx="12" cy="12" r="8" />
            <path d="M6.3 6.3l11.4 11.4" />
        </>
    ),
    key: (
        <>
            <circle cx="8" cy="14" r="4" />
            <path d="M11 11l9-9M16 6l3 3M14 8l2 2" />
        </>
    ),
    bell: (
        <>
            <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
            <path d="M10 21h4" />
        </>
    ),
    'heart-off': (
        <>
            <path d="M3 3l18 18" />
            <path d="M8.6 8.6A4.6 4.6 0 0 0 4 10.5c0 4.5 8 9.5 8 9.5s2.3-1.4 4.4-3.4" />
            <path d="M12 6.2a4.6 4.6 0 0 1 8 4.3c0 1.1-.5 2.3-1.3 3.4" />
        </>
    ),
    bobba: (
        <>
            <path d="M7 16a4 4 0 0 1-1-7.9A5 5 0 0 1 15.6 7a4 4 0 0 1 1.4 9H7z" />
            <path d="M12 10v3M10.5 11.5h3" />
            <path d="M8 19l-1 2M12 19v2M16 19l1 2" />
        </>
    ),
    clock: (
        <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
        </>
    ),
    infinity: <path d="M8 9a3 3 0 0 0 0 6c2.5 0 3.5-3 5-3s2.5 3 5 3a3 3 0 0 0 0-6c-2.5 0-3.5 3-5 3S10.5 9 8 9z" />,
    'num-18': digit('18'),
    'num-24': digit('24'),
    'num-60': digit('60'),
    paw: (
        <>
            <ellipse cx="7" cy="9.5" rx="1.6" ry="2.2" />
            <ellipse cx="17" cy="9.5" rx="1.6" ry="2.2" />
            <ellipse cx="10" cy="5.5" rx="1.6" ry="2.2" />
            <ellipse cx="14" cy="5.5" rx="1.6" ry="2.2" />
            <path d="M12 11.5c-3 0-5.5 2.6-5.5 5 0 1.5 1 2.5 2.4 2.5 1.2 0 2-.8 3.1-.8s1.9.8 3.1.8c1.4 0 2.4-1 2.4-2.5 0-2.4-2.5-5-5.5-5z" />
        </>
    ),
    box: (
        <>
            <path d="M3 8l9-4 9 4-9 4-9-4z" />
            <path d="M3 8v8l9 4 9-4V8" />
            <path d="M12 12v8" />
        </>
    ),
    cart: (
        <>
            <path d="M3 4h2l2.4 11h10.2L20 7H6.2" />
            <circle cx="9" cy="19" r="1.5" />
            <circle cx="16.5" cy="19" r="1.5" />
        </>
    ),
    horseshoe: (
        <>
            <path d="M6 19v-8a6 6 0 0 1 12 0v8" />
            <path d="M4.5 17.5h3M16.5 17.5h3" />
            <circle cx="6" cy="13" r=".5" />
            <circle cx="18" cy="13" r=".5" />
            <circle cx="12" cy="5.5" r=".5" />
        </>
    ),
    leaf: (
        <>
            <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z" />
            <path d="M5 19l8-8" />
        </>
    )
};

interface BezelIconProps {
    icon: BezelIconId;
    size?: number;
    x?: number;
    y?: number;
    className?: string;
}

/* Native-size sprite centred in the icon box, on whole pixels so the pixel art stays
   crisp. Its own <svg>, like the glyphs: nested in the bezel's, standalone in the sheet. */
const SignSpriteIcon: FC<BezelIconProps & { icon: SignSpriteId }> = ({ icon, size = 22, x, y, className }) => {
    const maskId = `bezel-sign-mask-${useId().replace(/\W/g, '')}`;
    const { src, width, height, mask } = SIGN_SPRITES[icon];
    const left = Math.round((size - width) / 2);
    const top = Math.round((size - height) / 2);
    const image = <image height={height} href={src} style={{ imageRendering: 'pixelated' }} width={width} x={left} y={top} />;

    return (
        <svg aria-hidden="true" className={className} focusable="false" height={size} viewBox={`0 0 ${size} ${size}`} width={size} x={x} y={y}>
            {mask ? (
                <>
                    <mask id={maskId} maskUnits="userSpaceOnUse" height={height} width={width} x={left} y={top}>
                        {image}
                    </mask>
                    <rect fill="currentColor" height={height} mask={`url(#${maskId})`} width={width} x={left} y={top} />
                </>
            ) : (
                image
            )}
        </svg>
    );
};

const BezelGlyph: FC<BezelIconProps & { icon: GlyphId }> = ({ icon, size = 22, x, y, className }) => (
    <svg
        aria-hidden="true"
        className={className}
        fill="none"
        focusable="false"
        height={size}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.75}
        viewBox="0 0 24 24"
        width={size}
        x={x}
        y={y}
    >
        {GLYPHS[icon]}
    </svg>
);

export const BezelIcon: FC<BezelIconProps> = (props) =>
    isSignSprite(props.icon) ? <SignSpriteIcon {...props} icon={props.icon} /> : <BezelGlyph {...props} icon={props.icon} />;
