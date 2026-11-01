import { CreateLinkEvent, DisconnectMessageComposer, GetCommunication } from '@olympus/renderer';
import { FC, useCallback, useMemo } from 'react';
import {
    clearAccessToken,
    ClearRememberLogin,
    DispatchUiEvent,
    FriendlyTime,
    GetConfigurationValue,
    GetRememberLogin,
    LocalizeFormattedNumber,
    LocalizeShortNumber,
    localizeWithFallback,
    SendMessageComposer
} from '../../api';
import creditsIcon from '../../assets/images/purse/air/credits.png';
import diamondIcon from '../../assets/images/purse/air/diamond.png';
import ducketsIcon from '../../assets/images/purse/air/duckets.png';
import hcIcon from '../../assets/images/purse-swf/icons/326_hc_icon_png$aefc0b7d5f02b3117aeff01554d3df771822544874.png';
import { SessionEndedEvent } from '../../events';
import { ClearStoredChatHistory, useMentionsSnapshot, usePurse } from '../../hooks';
import { polar, roundedBandPath } from '../room/widgets/avatar-info/menu/AvatarBezelMenu';
import { PurseArcIcon, PurseArcIconId } from './views/PurseArcIcons';

/**
 * The purse as a quarter ring hung in the top-right corner: the arc's centre sits
 * near the corner and the band runs through the lower-left quadrant, from straight
 * below the centre (180) round to its left (270). The currencies are cells of the
 * band, icon over amount; the actions are round pills floating in the hollow along
 * a smaller circle, logout last and red; the HC badge hangs under the band's right
 * end. All geometry is computed here from the radii below, the CSS only paints.
 */
export const PURSE_WIDTH = 270;
export const PURSE_HEIGHT = 256;
/* 30px of box right of the centre: room for the tail past the band's right end. */
export const PURSE_CX = 240;
export const PURSE_CY = 10;
export const PURSE_R_OUT = 200;
/* A 60px band: a 30px sprite over an amount up to "999.9k" (40px at 11px) has a
   half diagonal of 29px, so it stays inside even where the diagonal is radial. */
export const PURSE_R_IN = 140;
/* Cell contents sit on the band's centre line. */
export const PURSE_CELL_RADIUS = 170;
/* The band's ends are rounded like a card corner, the theme's --ui-radius-md. */
export const PURSE_CAP = 10;
export const PURSE_A0 = 180;
export const PURSE_A1 = 270;
/* The club bar: a track that follows the band's outer edge at a fixed distance,
   from the top-left end round the right end's corner and a short way up the end
   face, stopping under its middle. It is the band's outline offset by the gap, so
   the corner is concentric with the band's cap (radius cap + gap). The accent fill
   covers the share of a year of HC still to run. */
export const PURSE_CLUB_BAR_GAP = 10;
export const PURSE_CLUB_BAR_WIDTH = 9;
export const PURSE_CLUB_BAR_RADIUS = PURSE_R_OUT + PURSE_CLUB_BAR_GAP;
export const PURSE_CLUB_BAR_CORNER = PURSE_CAP + PURSE_CLUB_BAR_GAP;
export const PURSE_CLUB_BAR_INSET = 6;
/* Where the straight part ends: 22px above the band's outer edge, 8px under the middle of the end face. */
export const PURSE_CLUB_BAR_TOP = PURSE_CY + PURSE_R_OUT - 22;
export const PURSE_CLUB_HORIZON_DAYS = 365;
/* Action pills: 32px spheres on a 117px circle leave 5px between neighbours
   and 7px to the band's inner edge. */
export const PURSE_BUBBLE_RADIUS = 117;
export const PURSE_BUBBLE_SIZE = 32;
/* The HC badge hangs under the tail. */
export const PURSE_CLUB_TOP = PURSE_CY + PURSE_R_OUT + 14;
/* Amounts of five characters and more ("100.1k") drop to the smaller size. */
export const PURSE_LONG_AMOUNT = 5;

export const PURSE_BAND_PATH = roundedBandPath(PURSE_CX, PURSE_CY, PURSE_R_IN, PURSE_R_OUT, PURSE_A0, PURSE_A1, PURSE_CAP);

/* The band's outer corner at the 180 end is a circle of radius cap centred on the
   radius rOut - cap, this many degrees past the end (see roundedBandPath); the bar's
   corner shares that centre, so the big arc hands over to it exactly where they touch. */
const barCornerShift = (Math.asin(PURSE_CAP / (PURSE_R_OUT - PURSE_CAP)) * 180) / Math.PI;
const barStart = polar(PURSE_CX, PURSE_CY, PURSE_CLUB_BAR_RADIUS, PURSE_A1 - PURSE_CLUB_BAR_INSET);
const barTouch = polar(PURSE_CX, PURSE_CY, PURSE_CLUB_BAR_RADIUS, PURSE_A0 + barCornerShift);
const barCornerCentre = polar(PURSE_CX, PURSE_CY, PURSE_R_OUT - PURSE_CAP, PURSE_A0 + barCornerShift);
const barUpX = Number((barCornerCentre.x + PURSE_CLUB_BAR_CORNER).toFixed(3));

export const PURSE_CLUB_BAR_PATH =
    `M${barStart.x} ${barStart.y}A${PURSE_CLUB_BAR_RADIUS} ${PURSE_CLUB_BAR_RADIUS} 0 0 0 ${barTouch.x} ${barTouch.y}` +
    `A${PURSE_CLUB_BAR_CORNER} ${PURSE_CLUB_BAR_CORNER} 0 0 0 ${barUpX} ${barCornerCentre.y}L${barUpX} ${PURSE_CLUB_BAR_TOP}`;

/* Share of the bar to fill: the HC left over a year, 1 at a year or more, 0 without HC. */
export const purseClubFraction = (clubDays: number, clubPeriods: number) => {
    if (clubDays <= 0) return 0;

    return Math.min(1, (clubPeriods * 31 + clubDays) / PURSE_CLUB_HORIZON_DAYS);
};

export const CREDITS = -1;
export const DUCKETS = 0;
export const DIAMONDS = 5;

const CURRENCY_ICONS: Record<number, string> = {
    [CREDITS]: creditsIcon,
    [DUCKETS]: ducketsIcon,
    [DIAMONDS]: diamondIcon
};

/* Top-left to bottom-right, like the reference: diamonds, credits, duckets. */
const CELL_ORDER = [DIAMONDS, CREDITS, DUCKETS];

/* Top-left to bottom-right along the hollow; logout is the last, red pill. */
const BUBBLE_ORDER: PurseArcIconId[] = ['bell', 'earnings', 'help', 'settings', 'logout'];

export const formatPurseAmount = (amount: number, short: boolean) =>
    short || Math.abs(amount) >= 1000 ? LocalizeShortNumber(amount).toLowerCase() : LocalizeFormattedNumber(amount);

/* Equal slices of the band, the first (top-left) at the 270 end. */
export const purseCellAngles = (count: number) => {
    const step = (PURSE_A1 - PURSE_A0) / Math.max(count, 1);

    return Array.from({ length: count }, (_, index) => {
        const a1 = PURSE_A1 - index * step;
        const a0 = a1 - step;

        return { a0, a1, mid: (a0 + a1) / 2 };
    });
};

/* Pill centres spread over the quadrant, half a step in from each end. */
export const purseBubbleAngles = (count: number) => {
    const step = (PURSE_A1 - PURSE_A0) / Math.max(count, 1);

    return Array.from({ length: count }, (_, index) => PURSE_A1 - (index + 0.5) * step);
};

export const PurseView: FC<{}> = (props) => {
    const { purse = null, hcDisabled = false } = usePurse();
    const { unreadCount = 0 } = useMentionsSnapshot();
    const displayedCurrencies = useMemo(() => GetConfigurationValue<number[]>('system.currency.types', []), []);
    const currencyDisplayNumberShort = useMemo(() => GetConfigurationValue<boolean>('currency.display.number.short', false), []);

    /* Only the three main currencies get a cell; seasonal ones have no place in this UI yet. */
    const cells = useMemo(() => {
        if (!purse) return [];

        const types = CELL_ORDER.filter((type) => type === CREDITS || (displayedCurrencies.indexOf(type) >= 0 && purse.activityPoints?.has(type)));
        const angles = purseCellAngles(types.length);

        return types.map((type, index) => {
            const amount = type === CREDITS ? purse.credits : purse.activityPoints.get(type) || 0;
            const { a0, a1, mid } = angles[index];
            const last = index === types.length - 1;

            return {
                type,
                amount,
                display: formatPurseAmount(amount, currencyDisplayNumberShort),
                exact: LocalizeFormattedNumber(amount),
                path: roundedBandPath(PURSE_CX, PURSE_CY, PURSE_R_IN, PURSE_R_OUT, a0, a1, last ? PURSE_CAP : 0, index === 0 ? PURSE_CAP : 0),
                center: polar(PURSE_CX, PURSE_CY, PURSE_CELL_RADIUS, mid)
            };
        });
    }, [purse, displayedCurrencies, currencyDisplayNumberShort]);

    const joinLabel = useMemo(() => localizeWithFallback('purse.join', 'Join'), []);

    // When the user has active HC, show the remaining time instead of "Join"
    // (same formula as the HC Center's getClubText).
    const clubLabel = useMemo(() => {
        if (!purse || purse.clubDays <= 0) return joinLabel;
        if (purse.minutesUntilExpiration > -1 && purse.minutesUntilExpiration < 60 * 24) {
            return FriendlyTime.shortFormat(purse.minutesUntilExpiration * 60);
        }
        return FriendlyTime.shortFormat((purse.clubPeriods * 31 + purse.clubDays) * 86400);
    }, [purse, joinLabel]);

    const clubFraction = purse ? purseClubFraction(purse.clubDays, purse.clubPeriods) : 0;

    const openClub = useCallback((event: React.MouseEvent) => {
        event.stopPropagation();
        CreateLinkEvent('habboUI/open/hccenter');
    }, []);

    const handleLogout = useCallback(async (event: React.MouseEvent) => {
        event.stopPropagation();

        const logoutUrl = GetConfigurationValue<string>('login.logout.endpoint', '/api/auth/logout');
        const ssoTicket = (window.NitroConfig?.['sso.ticket'] as string) ?? '';
        const rememberToken = GetRememberLogin()?.token || '';

        try {
            SendMessageComposer(new DisconnectMessageComposer());
            await new Promise((resolve) => setTimeout(resolve, 100));
        } catch {
            /* best-effort — the HTTP logout below still performs server cleanup */
        }

        try {
            await fetch(logoutUrl, {
                method: 'POST',
                credentials: 'include',
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'NitroPurseLogout'
                },
                body: JSON.stringify({ ssoTicket, rememberToken })
            });
        } catch {
            /* best-effort — proceed with local logout regardless */
        }

        try {
            GetCommunication().connection.dispose();
        } catch {
            /* best-effort — page reload will drop the transport if it is already closed */
        }

        ClearRememberLogin();
        clearAccessToken();
        ClearStoredChatHistory();
        if (window.NitroConfig) window.NitroConfig['sso.ticket'] = '';

        // When the client runs inside a CMS page, a dead client alone would leave the
        // user logged in on the site. Send the whole window to the CMS logout instead,
        // so both sessions end together.
        const cmsLogoutUrl = GetConfigurationValue<string>('logout.redirect.url', '');

        if (cmsLogoutUrl) {
            try {
                (window.top ?? window).location.href = cmsLogoutUrl;
                return;
            } catch {
                /* blocked by the browser — fall through to the expired screen */
            }
        }

        // The HTTP logout above already ended the CMS session, so the expired screen's
        // "back to hotel" lands on the login page.
        DispatchUiEvent(new SessionEndedEvent());
    }, []);

    /* The bell opens the mentions panel, so it counts unread @mentions only; toasts
       (HC gift, chat disclaimer, badges) come and go on their own and would make the
       count jump for things the panel does not show. */
    const pendingCount = unreadCount;

    const bubbles = useMemo(() => {
        const labels: Record<PurseArcIconId, string> = {
            bell: localizeWithFallback('purse.notifications', 'Notifications'),
            earnings: localizeWithFallback('battlepass.title', 'Battle Pass'),
            help: localizeWithFallback('help.button.name', 'Help'),
            settings: localizeWithFallback('widget.memenu.settings.title', 'Settings'),
            logout: localizeWithFallback('purse.logout', 'Log out')
        };
        const angles = purseBubbleAngles(BUBBLE_ORDER.length);

        return BUBBLE_ORDER.map((id, index) => ({ id, label: labels[id], center: polar(PURSE_CX, PURSE_CY, PURSE_BUBBLE_RADIUS, angles[index]) }));
    }, []);

    const onBubbleClick = useCallback(
        (id: PurseArcIconId, event: React.MouseEvent) => {
            event.stopPropagation();

            switch (id) {
                case 'bell':
                    CreateLinkEvent('mentions/toggle');
                    return;
                case 'earnings':
                    CreateLinkEvent('habboUI/open/battlepass');
                    return;
                case 'help':
                    CreateLinkEvent('help/show');
                    return;
                case 'settings':
                    CreateLinkEvent('user-settings/toggle');
                    return;
                case 'logout':
                    handleLogout(event);
                    return;
            }
        },
        [handleLogout]
    );

    if (!purse) return null;

    return (
        <div className="purse-arc">
            <svg aria-hidden="true" className="purse-arc__svg" height={PURSE_HEIGHT} viewBox={`0 0 ${PURSE_WIDTH} ${PURSE_HEIGHT}`} width={PURSE_WIDTH}>
                <path className="purse-arc__club-track" d={PURSE_CLUB_BAR_PATH} pathLength={1} />
                {clubFraction > 0 && (
                    <path className="purse-arc__club-fill" d={PURSE_CLUB_BAR_PATH} pathLength={1} style={{ strokeDasharray: `${clubFraction} 1` }} />
                )}
                <g className="purse-arc__band">
                    <path className="purse-arc__band-fill" d={PURSE_BAND_PATH} />
                    {cells.map((cell) => (
                        <path key={cell.type} className="purse-arc__cell-rim" d={cell.path} />
                    ))}
                </g>
            </svg>
            {cells.map((cell) => (
                <div
                    key={cell.type}
                    className={`purse-arc__cell purse-arc__cell--${cell.type === CREDITS ? 'credits' : cell.type === DIAMONDS ? 'diamonds' : 'duckets'}`}
                    data-currency={cell.type}
                    style={{ left: cell.center.x, top: cell.center.y }}
                    title={cell.exact}
                >
                    <img alt="" className="purse-arc__cell-icon" src={CURRENCY_ICONS[cell.type]} />
                    <span className={`purse-arc__cell-amount${cell.display.length >= PURSE_LONG_AMOUNT ? ' purse-arc__cell-amount--long' : ''}`}>
                        {cell.display}
                    </span>
                </div>
            ))}
            {bubbles.map((bubble) => (
                <button
                    key={bubble.id}
                    aria-label={bubble.label}
                    className={`purse-arc__bubble purse-arc__bubble--${bubble.id}`}
                    style={{ left: bubble.center.x, top: bubble.center.y }}
                    title={bubble.label}
                    type="button"
                    onClick={(event) => onBubbleClick(bubble.id, event)}
                >
                    <PurseArcIcon icon={bubble.id} />
                    {bubble.id === 'bell' && pendingCount > 0 && <span className="purse-arc__badge">{pendingCount > 9 ? '9+' : pendingCount}</span>}
                </button>
            ))}
            {!hcDisabled && (
                <button className="purse-arc__club" style={{ top: PURSE_CLUB_TOP }} title={clubLabel} type="button" onClick={openClub}>
                    <img alt="" className="purse-arc__club-icon" src={hcIcon} />
                    <span>{clubLabel}</span>
                </button>
            )}
        </div>
    );
};
