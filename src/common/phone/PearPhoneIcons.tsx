import { PHONE_HEIGHT, PHONE_WIDTH, pearPath, pearSideButtons } from './pearPhoneShape';

/* The dock glyph is the real shell at 1/15: one outline (bezel), the screen a shade off
   the surface, notch, home bar and the three side keys from pearSideButtons. Everything is
   currentColor so the ink follows the theme; the inset leaves room for the keys. */
const GLYPH_INSET_X = 52;
const GLYPH_INSET_Y = 36;
const GLYPH_BODY_WIDTH = PHONE_WIDTH - GLYPH_INSET_X * 2;
const GLYPH_BODY_HEIGHT = PHONE_HEIGHT - GLYPH_INSET_Y * 2;
const GLYPH_BEZEL = 34;
const GLYPH_KEY = 14;
const GLYPH_BODY = pearPath(GLYPH_BODY_WIDTH, GLYPH_BODY_HEIGHT);
const GLYPH_KEYS = pearSideButtons(GLYPH_BODY_WIDTH, GLYPH_BODY_HEIGHT).map(({ x, y, angle, length }) => {
    const tangent = (angle * Math.PI) / 180;
    const outward = x < GLYPH_BODY_WIDTH / 2 ? -1 : 1;
    const normalX = -Math.sin(tangent);
    const normalY = Math.cos(tangent);
    const sign = Math.sign(normalX) === outward ? 1 : -1;
    const push = GLYPH_BEZEL / 2 + GLYPH_KEY / 2 - 2;
    const cx = x + normalX * sign * push;
    const cy = y + normalY * sign * push;
    const dx = (Math.cos(tangent) * length) / 2;
    const dy = (Math.sin(tangent) * length) / 2;

    return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
});

const PhoneIcon = () => (
    <svg viewBox={`0 0 ${PHONE_WIDTH} ${PHONE_HEIGHT}`} width="32" height="45" aria-hidden="true">
        <g transform={`translate(${GLYPH_INSET_X} ${GLYPH_INSET_Y})`}>
            <g stroke="currentColor" strokeWidth={GLYPH_KEY} strokeLinecap="round">
                {GLYPH_KEYS.map((key) => <line key={`${key.x1}-${key.y1}`} {...key} />)}
            </g>
            <path d={GLYPH_BODY} fill="color-mix(in srgb, currentColor 10%, var(--ui-surface, #ffffff))" stroke="currentColor" strokeWidth={GLYPH_BEZEL} strokeLinejoin="round" />
            <circle cx={GLYPH_BODY_WIDTH * 0.405} cy={GLYPH_BODY_HEIGHT * 0.08} r="16" fill="currentColor" />
            <rect x={GLYPH_BODY_WIDTH * 0.47 - 50} y={GLYPH_BODY_HEIGHT * 0.925 - 9} width="100" height="18" rx="9" fill="currentColor" />
        </g>
    </svg>
);

const ChevronIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const CloseIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);

const SlidersIcon = () => (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
        </g>
        <g fill="currentColor">
            <circle cx="9" cy="7" r="2.6" />
            <circle cx="15" cy="12" r="2.6" />
            <circle cx="8" cy="17" r="2.6" />
        </g>
    </svg>
);

const SignalIcon = () => (
    <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
        <g fill="currentColor">
            <rect x="0" y="8" width="3" height="4" rx="0.8" />
            <rect x="4.3" y="5.5" width="3" height="6.5" rx="0.8" />
            <rect x="8.6" y="3" width="3" height="9" rx="0.8" />
            <rect x="13" y="0" width="3" height="12" rx="0.8" />
        </g>
    </svg>
);

const BatteryIcon = () => (
    <svg viewBox="0 0 26 12" width="26" height="12" aria-hidden="true">
        <rect x="0.75" y="0.75" width="21.5" height="10.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="23.5" y="3.5" width="2" height="5" rx="1" fill="currentColor" />
        <rect x="2.5" y="2.5" width="16" height="7" rx="1.6" fill="currentColor" />
    </svg>
);

const TrashIcon = () => (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" />
        </g>
    </svg>
);

const DownloadIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" />
        </g>
    </svg>
);

const ZoomIcon = ({ zoomed = false }: { zoomed?: boolean }) => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L20 20M7.5 10.5h6" />
            {!zoomed && <path d="M10.5 7.5v6" />}
        </g>
    </svg>
);

const SearchIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L20 20" />
        </g>
    </svg>
);

const UserIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
        </g>
    </svg>
);

const HomeIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" />
        </g>
    </svg>
);

const FollowIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3.5l7 7.5-7 7.5M19 11H4" />
        </g>
    </svg>
);

const FlagIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 21V4M5 4h11l-1.5 4L16 12H5" />
        </g>
    </svg>
);

const DirectIcon = () => (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 3L9.218 10.083" />
            <path d="M11.698 20.334L22 3.001H2l7.218 7.083 2.48 10.25z" />
        </g>
    </svg>
);

const SendIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
        </g>
    </svg>
);

const ChatIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 5.5h16v10.5H9.5L5 20v-4H4z" />
            <path d="M8 9.5h8M8 12.5h5" />
        </g>
    </svg>
);

const CameraIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
        </g>
    </svg>
);

const GramIcon = () => (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="17.2" cy="6.8" r="1.3" fill="currentColor" />
    </svg>
);

const HeartIcon = ({ filled = false }: { filled?: boolean }) => (
    /* the Instagram "Like" / "Unlike" glyphs */
    filled ? (
        <svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true">
            <path d="M34.6 3.1c-4.5 0-7.9 1.8-10.6 5.6-2.7-3.7-6.1-5.5-10.6-5.5C6 3.1 0 9.6 0 17.6c0 7.3 5.4 12 10.6 16.5.6.5 1.3 1.1 1.9 1.7l2.3 2c4.4 3.9 6.6 5.9 7.6 6.5.5.3 1.1.5 1.6.5s1.1-.2 1.6-.5c1-.6 2.8-2.2 7.8-6.8l2-1.8c.7-.6 1.3-1.2 2-1.7C42.7 29.6 48 25 48 17.6c0-8-6-14.5-13.4-14.5z" fill="currentColor" />
        </svg>
    ) : (
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938m0-2a6.04 6.04 0 0 0-4.797 2.127 6.052 6.052 0 0 0-4.787-2.127A6.985 6.985 0 0 0 .5 9.122c0 3.61 2.55 5.827 5.015 7.97.283.246.569.494.853.747l1.027.918a44.998 44.998 0 0 0 3.518 3.018 2 2 0 0 0 2.174 0 45.263 45.263 0 0 0 3.626-3.115l.922-.824c.293-.26.59-.519.885-.774 2.334-2.025 4.98-4.32 4.98-7.94a6.985 6.985 0 0 0-6.708-7.218Z" fill="currentColor" />
        </svg>
    )
);

/* the Instagram "Comment" glyph */
const CommentIcon = () => (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M20.656 17.008a9.993 9.993 0 1 0-3.59 3.615L22 22Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
);

const PlusIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);

const RefreshIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
            <path d="M19.5 4v4.5H15" />
        </g>
    </svg>
);

const PencilIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20l4.5-1 10-10-3.5-3.5-10 10z" />
            <path d="M13.5 7l3.5 3.5" />
        </g>
    </svg>
);

const PictureIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3.5" y="5" width="17" height="14" rx="2" />
            <path d="M3.5 16l5-5 4 4 3-3 5 5" />
            <circle cx="15.5" cy="9.5" r="1.3" fill="currentColor" stroke="none" />
        </g>
    </svg>
);

export const PearPhoneIcons = {
    Chat: ChatIcon,
    Camera: CameraIcon,
    Chevron: ChevronIcon,
    User: UserIcon,
    Home: HomeIcon,
    Follow: FollowIcon,
    Flag: FlagIcon,
    Send: SendIcon,
    Search: SearchIcon,
    Close: CloseIcon,
    Sliders: SlidersIcon,
    Signal: SignalIcon,
    Battery: BatteryIcon,
    Trash: TrashIcon,
    Download: DownloadIcon,
    Zoom: ZoomIcon,
    Gram: GramIcon,
    Heart: HeartIcon,
    Comment: CommentIcon,
    Plus: PlusIcon,
    Refresh: RefreshIcon,
    Pencil: PencilIcon,
    Picture: PictureIcon,
    Phone: PhoneIcon,
    Direct: DirectIcon
};
