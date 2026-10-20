import { FC, ReactElement } from 'react';

export type PurseArcIconId = 'bell' | 'earnings' | 'help' | 'settings' | 'logout';

interface PurseArcIconProps {
    icon: PurseArcIconId;
    size?: number;
}

const STROKE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/* Solid glyphs, like the reference: a filled bell and cog, a heavy question mark
   and rising line; only logout keeps the outlined door. */
const GLYPHS: Record<PurseArcIconId, ReactElement> = {
    bell: (
        <>
            <path
                d="M12 2.5a1.6 1.6 0 0 1 1.6 1.6v.7A6.2 6.2 0 0 1 18.2 11v3.9l1.9 2.4v1.2H3.9v-1.2L5.8 14.9V11a6.2 6.2 0 0 1 4.6-6.2v-.7A1.6 1.6 0 0 1 12 2.5Z"
                fill="currentColor"
            />
            <path d="M9.6 19.8a2.4 2.4 0 0 0 4.8 0Z" fill="currentColor" />
        </>
    ),
    earnings: (
        <>
            <path d="M3.5 17.5l5.5-5.5 4 4 7.5-7.5" strokeWidth="2.8" {...STROKE} />
            <path d="M15.5 8.5h5v5" strokeWidth="2.8" {...STROKE} />
        </>
    ),
    help: (
        <>
            <path d="M8.6 9.2a3.4 3.4 0 1 1 5.2 2.9c-1.3.8-1.8 1.5-1.8 2.9" strokeWidth="2.9" {...STROKE} />
            <circle cx="12" cy="18.6" r="1.7" fill="currentColor" />
        </>
    ),
    settings: (
        <path
            d="M10.4 4L10.7 1.5L13.3 1.5L13.6 4L16.6 5.2L18.5 3.6L20.4 5.5L18.8 7.4L20 10.4L22.5 10.7L22.5 13.3L20 13.6L18.8 16.6L20.4 18.5L18.5 20.4L16.6 18.8L13.6 20L13.3 22.5L10.7 22.5L10.4 20L7.4 18.8L5.5 20.4L3.6 18.5L5.2 16.6L4 13.6L1.5 13.3L1.5 10.7L4 10.4L5.2 7.4L3.6 5.5L5.5 3.6L7.4 5.2ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"
            fill="currentColor"
            fillRule="evenodd"
        />
    ),
    logout: (
        <>
            <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10" strokeWidth="2" {...STROKE} />
            <path d="M15 8l4 4-4 4M19 12H9" strokeWidth="2" {...STROKE} />
        </>
    )
};

export const PurseArcIcon: FC<PurseArcIconProps> = ({ icon, size = 18 }) => (
    <svg aria-hidden="true" className="purse-arc__glyph" height={size} viewBox="0 0 24 24" width={size}>
        {GLYPHS[icon]}
    </svg>
);
