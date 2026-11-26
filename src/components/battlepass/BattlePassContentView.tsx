import { GetRoomEngine, GetSessionDataManager, IBattlePassState, IBattlePassTier } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { FaAngleDoubleLeft, FaAngleDoubleRight, FaCalendarCheck, FaCheck, FaClock, FaCrown, FaGift, FaLock } from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import { LayoutAvatarImageView, LayoutBadgeImageView, LayoutCurrencyIcon } from '../../common';
import { BattlePassTasksView, formatBattlePassNumber } from './BattlePassTasksView';

export interface BattlePassContentViewProps {
    state: IBattlePassState | null;
    figure?: string;
    onClaim: (level: number, premium: boolean) => void;
    onClaimAll: () => void;
    onLink: (link: string) => void;
}

export interface BattlePassColumn {
    level: number;
    xpRequired: number;
    free: IBattlePassTier | null;
    premium: IBattlePassTier | null;
}

export interface BattlePassFurniReward {
    iconUrl: string;
    name: string;
}

const DAY_SECONDS = 86400;

export const BATTLE_PASS_PAGE_SIZE = 5;

export const battlePassLevel = (state: IBattlePassState): number => {
    let level = 0;

    for (const tier of state.tiers) {
        if (state.xp >= tier.xpRequired && tier.level > level) level = tier.level;
    }

    return level;
};

// The list holds both tracks, so it is not in XP order: the next tier is the closest one above the XP held.
export const battlePassNextTier = (state: IBattlePassState): IBattlePassTier | null =>
    state.tiers.reduce<IBattlePassTier | null>(
        (next, tier) => (tier.xpRequired > state.xp && (!next || tier.xpRequired < next.xpRequired) ? tier : next),
        null
    );

export const battlePassDaysLeft = (state: IBattlePassState, now: number = Date.now()): number =>
    Math.max(0, Math.ceil((state.endsAt - Math.floor(now / 1000)) / DAY_SECONDS));

export const battlePassClaimableTiers = (state: IBattlePassState): IBattlePassTier[] => state.tiers.filter((tier) => tier.claimable && !tier.claimed);

// One column per level: the free reward above the rail, the premium one below.
export const battlePassColumns = (tiers: IBattlePassTier[]): BattlePassColumn[] => {
    const byLevel = new Map<number, BattlePassColumn>();

    for (const tier of tiers) {
        const column = byLevel.get(tier.level) ?? { level: tier.level, xpRequired: tier.xpRequired, free: null, premium: null };

        if (tier.premium) column.premium = tier;
        else {
            column.free = tier;
            column.xpRequired = tier.xpRequired;
        }

        byLevel.set(tier.level, column);
    }

    return [...byLevel.values()].sort((a, b) => a.level - b.level);
};

// How much of a column's rail is filled, 0-100. The node sits in the middle: the left half is
// the end of the way from the previous node, the right half the start of the way to the next.
export const battlePassRailFill = (columns: BattlePassColumn[], xp: number, index: number): number => {
    const reach = (at: number): number => {
        const from = at > 0 ? columns[at - 1].xpRequired : 0;
        const to = columns[at].xpRequired;

        if (xp >= to) return 1;
        if (to <= from || xp <= from) return 0;

        return (xp - from) / (to - from);
    };

    const arriving = index === 0 ? reach(0) : Math.max(0, reach(index) * 2 - 1);

    if (arriving < 1) return Math.round(arriving * 50);

    const leaving = index + 1 < columns.length ? Math.min(1, reach(index + 1) * 2) : 1;

    return Math.round(50 + leaving * 50);
};

// Opens on what the user can act on: the first reward ready to claim, else the next one to reach.
export const battlePassStartPage = (columns: BattlePassColumn[], xp: number): number => {
    if (!columns.length) return 0;

    let index = columns.findIndex((column) => [column.free, column.premium].some((tier) => tier?.claimable && !tier.claimed));

    if (index < 0) index = columns.findIndex((column) => column.xpRequired > xp);
    if (index < 0) index = columns.length - 1;

    return Math.floor(index / BATTLE_PASS_PAGE_SIZE);
};

// A furni reward travels as its items_base name: the furni data turns it into the icon and the name shown.
export const battlePassFurniReward = (className: string): BattlePassFurniReward | null => {
    const session = GetSessionDataManager();
    const floor = session.getFloorItemDataByName(className);

    if (floor) return { iconUrl: GetRoomEngine().getFurnitureFloorIconUrl(floor.id), name: floor.name };

    const wall = session.getWallItemDataByName(className);

    return wall ? { iconUrl: GetRoomEngine().getFurnitureWallIconUrl(wall.id), name: wall.name } : null;
};

const rewardCurrencyType = (tier: IBattlePassTier): number | null => {
    switch (tier.rewardType) {
        case 'credits':
            return -1;
        case 'pixels':
            return 0;
        case 'points':
            return tier.pointsType;
        default:
            return null;
    }
};

const TierReward: FC<{ tier: IBattlePassTier; furni: BattlePassFurniReward | null }> = ({ tier, furni }) => {
    const currencyType = rewardCurrencyType(tier);

    if (currencyType !== null) {
        return (
            <>
                <LayoutCurrencyIcon type={currencyType} classNames={['battlepass-tier__currency']} />
                <span className="battlepass-tier__amount">{formatBattlePassNumber(tier.amount)}</span>
            </>
        );
    }

    if (tier.rewardType === 'badge') return <LayoutBadgeImageView badgeCode={tier.data} classNames={['battlepass-tier__badge']} />;

    return (
        <>
            {furni?.iconUrl ? <img alt="" className="battlepass-tier__furni" src={furni.iconUrl} /> : <FaGift className="battlepass-tier__gift" />}
            {tier.amount > 1 && <span className="battlepass-tier__count">×{tier.amount}</span>}
        </>
    );
};

interface TierTileProps {
    tier: IBattlePassTier | null;
    xp: number;
    premiumUser: boolean;
    onClaim: (level: number, premium: boolean) => void;
}

const TierTile: FC<TierTileProps> = ({ tier, xp, premiumUser, onClaim }) => {
    const furniName = tier?.rewardType === 'furni' ? tier.data : '';
    const furni = useMemo(() => (furniName ? battlePassFurniReward(furniName) : null), [furniName]);

    if (!tier) return <div className="battlepass-tier is-empty" aria-hidden="true" />;

    const reached = xp >= tier.xpRequired;
    const status = tier.claimed ? 'claimed' : tier.claimable ? 'claimable' : reached && (premiumUser || !tier.premium) ? 'unlocked' : 'locked';
    const premiumOnly = tier.premium && !premiumUser && !tier.claimed;
    const rewardName =
        tier.rewardType === 'badge'
            ? localizeWithFallback('battlepass.reward.badge', 'Badge')
            : tier.rewardType === 'furni'
              ? furni?.name || localizeWithFallback('battlepass.reward.furni', 'Furni')
              : '';
    const xpLabel = `${formatBattlePassNumber(tier.xpRequired)} XP`;

    return (
        <div
            className={`battlepass-tier is-${status}${tier.premium ? ' is-premium' : ''}`}
            data-level={tier.level}
            title={rewardName ? `${rewardName} · ${xpLabel}` : xpLabel}
        >
            <div className="battlepass-tier__reward">
                <TierReward tier={tier} furni={furni} />
            </div>
            {status === 'claimed' && (
                <span className="battlepass-tier__mark is-claimed" role="img" aria-label={localizeWithFallback('battlepass.claimed', 'Riscattato')}>
                    <FaCheck />
                </span>
            )}
            {premiumOnly && (
                <span className="battlepass-tier__mark is-lock" role="img" aria-label={localizeWithFallback('battlepass.premium.only', 'Solo Premium')}>
                    <FaLock />
                </span>
            )}
            {status === 'claimable' && (
                <button type="button" className="battlepass-tier__claim" onClick={() => onClaim(tier.level, tier.premium)}>
                    {localizeWithFallback('battlepass.claim', 'Riscatta')}
                </button>
            )}
        </div>
    );
};

const BattlePassSeasonView: FC<BattlePassContentViewProps & { state: IBattlePassState }> = (props) => {
    const { state, figure = '', onClaim, onClaimAll, onLink } = props;

    const columns = useMemo(() => battlePassColumns(state.tiers), [state.tiers]);
    const [page, setPage] = useState(() => battlePassStartPage(columns, state.xp));

    const level = battlePassLevel(state);
    const nextTier = battlePassNextTier(state);
    const claimable = battlePassClaimableTiers(state);
    const hasPremiumTrack = state.tiers.some((tier) => tier.premium);

    const pageCount = Math.max(1, Math.ceil(columns.length / BATTLE_PASS_PAGE_SIZE));
    const currentPage = Math.min(page, pageCount - 1);
    const firstColumn = currentPage * BATTLE_PASS_PAGE_SIZE;
    const visibleColumns = columns.slice(firstColumn, firstColumn + BATTLE_PASS_PAGE_SIZE);

    const previousXp = nextTier ? Math.max(0, ...state.tiers.filter((tier) => tier.xpRequired <= state.xp).map((tier) => tier.xpRequired)) : state.xp;
    const targetXp = nextTier ? nextTier.xpRequired : state.xp;
    const progress = targetXp > previousXp ? Math.min(1, (state.xp - previousXp) / (targetXp - previousXp)) : 1;
    const daysLeft = battlePassDaysLeft(state);
    const onlineHours = Math.floor(state.onlineMinutes / 60);
    const onlineRest = state.onlineMinutes % 60;
    const loginXp = state.loginDays * state.xpPerLogin;
    const onlineXp = Math.floor((state.onlineMinutes * state.xpPerHour) / 60);
    const claimedCount = state.tiers.filter((tier) => tier.claimed).length;

    return (
        <>
            <div className="battlepass-top">
                <section className="battlepass-season">
                    <div className="battlepass-season__head">
                        {figure && (
                            <div className="battlepass-season__avatar">
                                <LayoutAvatarImageView figure={figure} direction={2} />
                            </div>
                        )}
                        <div className="battlepass-season__copy">
                            <span className="battlepass-season__name">{state.name}</span>
                            {state.description && <p className="battlepass-season__description">{state.description}</p>}
                            <span className="battlepass-season__ends">
                                <FaClock />
                                {daysLeft <= 0
                                    ? localizeWithFallback('battlepass.ends.over', 'Stagione terminata')
                                    : daysLeft === 1
                                      ? localizeWithFallback('battlepass.ends.one', 'Termina domani')
                                      : localizeWithFallback('battlepass.ends', 'Termina tra %days% giorni', ['days'], [String(daysLeft)])}
                            </span>
                        </div>
                    </div>

                    <div className="battlepass-level">
                        <div className="battlepass-level__badge">
                            <span className="battlepass-level__label">{localizeWithFallback('battlepass.level', 'Livello')}</span>
                            <span className="battlepass-level__value" data-testid="battlepass-level">
                                {level}
                            </span>
                        </div>
                        <div className="battlepass-level__progress">
                            <div className="battlepass-level__xp">
                                <span>{formatBattlePassNumber(state.xp)} XP</span>
                                {nextTier ? (
                                    <span className="battlepass-level__next">
                                        {localizeWithFallback(
                                            'battlepass.next',
                                            '%xp% XP al livello %level%',
                                            ['xp', 'level'],
                                            [formatBattlePassNumber(nextTier.xpRequired - state.xp), String(nextTier.level)]
                                        )}
                                    </span>
                                ) : (
                                    <span className="battlepass-level__next">{localizeWithFallback('battlepass.maxed', 'Livello massimo raggiunto')}</span>
                                )}
                            </div>
                            <div className="battlepass-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                                <div className="battlepass-bar__fill" style={{ width: `${Math.round(progress * 100)}%` }} />
                            </div>
                        </div>
                    </div>

                    <span className="battlepass-season__collected">
                        <FaCheck />
                        {localizeWithFallback(
                            'battlepass.rewards.collected',
                            '%count% / %total% premi riscattati',
                            ['count', 'total'],
                            [String(claimedCount), String(state.tiers.length)]
                        )}
                    </span>
                </section>

                <section className="battlepass-track" data-testid="battlepass-track">
                    {columns.length === 0 ? (
                        <div className="battlepass-empty">{localizeWithFallback('battlepass.track.empty', 'Questa stagione non ha ancora premi.')}</div>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="battlepass-track__nav"
                                aria-label={localizeWithFallback('battlepass.track.previous', 'Premi precedenti')}
                                disabled={currentPage === 0}
                                onClick={() => setPage(currentPage - 1)}
                            >
                                <FaAngleDoubleLeft />
                            </button>
                            <div className={`battlepass-track__body${hasPremiumTrack ? ' has-premium' : ''}`}>
                                <div className="battlepass-track__labels">
                                    <div className="battlepass-track__label">
                                        <span className="battlepass-track__emblem">
                                            <FaGift />
                                        </span>
                                        <span className="battlepass-track__caption">{localizeWithFallback('battlepass.track.free', 'Gratis')}</span>
                                    </div>
                                    {hasPremiumTrack && (
                                        <div className="battlepass-track__label is-premium">
                                            <span className="battlepass-track__emblem">
                                                <FaCrown />
                                            </span>
                                            <span className="battlepass-track__caption">{localizeWithFallback('battlepass.track.premium', 'Premium')}</span>
                                            <span className="battlepass-track__note">
                                                {localizeWithFallback('battlepass.track.premium.extra', 'Premi extra')}
                                            </span>
                                        </div>
                                    )}
                                </div>
                                <div className="battlepass-track__columns">
                                    {visibleColumns.map((column, index) => (
                                        <div key={column.level} className="battlepass-column" data-level={column.level}>
                                            <TierTile tier={column.free} xp={state.xp} premiumUser={state.premium} onClaim={onClaim} />
                                            <div className={`battlepass-node${state.xp >= column.xpRequired ? ' is-reached' : ''}`}>
                                                <div className="battlepass-node__rail">
                                                    <div
                                                        className="battlepass-node__fill"
                                                        style={{ width: `${battlePassRailFill(columns, state.xp, firstColumn + index)}%` }}
                                                    />
                                                </div>
                                                <span className="battlepass-node__dot">{column.level}</span>
                                            </div>
                                            {hasPremiumTrack && <TierTile tier={column.premium} xp={state.xp} premiumUser={state.premium} onClaim={onClaim} />}
                                            <span className="battlepass-column__xp">{formatBattlePassNumber(column.xpRequired)} XP</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <button
                                type="button"
                                className="battlepass-track__nav"
                                aria-label={localizeWithFallback('battlepass.track.next', 'Premi successivi')}
                                disabled={currentPage >= pageCount - 1}
                                onClick={() => setPage(currentPage + 1)}
                            >
                                <FaAngleDoubleRight />
                            </button>
                        </>
                    )}
                </section>
            </div>

            <BattlePassTasksView tasks={state.tasks} premium={state.premium} hasPremiumTrack={hasPremiumTrack} onLink={onLink} />

            <div className="battlepass-footer">
                <div className="battlepass-stats">
                    <div className="battlepass-stat">
                        <FaCalendarCheck className="battlepass-stat__icon" />
                        <span className="battlepass-stat__value">{state.loginDays}</span>
                        <span className="battlepass-stat__label">{localizeWithFallback('battlepass.stat.logins', 'accessi giornalieri')}</span>
                        <span className="battlepass-stat__xp">+{formatBattlePassNumber(loginXp)} XP</span>
                    </div>
                    <div className="battlepass-stat">
                        <FaClock className="battlepass-stat__icon" />
                        <span className="battlepass-stat__value">{onlineHours > 0 ? `${onlineHours} h ${onlineRest} min` : `${onlineRest} min`}</span>
                        <span className="battlepass-stat__label">{localizeWithFallback('battlepass.stat.online', 'tempo online')}</span>
                        <span className="battlepass-stat__xp">+{formatBattlePassNumber(onlineXp)} XP</span>
                    </div>
                </div>
                <span className="battlepass-footer__rules">
                    {localizeWithFallback(
                        'battlepass.rules',
                        '+%login% XP a ogni accesso giornaliero · +%hour% XP per ogni ora online',
                        ['login', 'hour'],
                        [String(state.xpPerLogin), String(state.xpPerHour)]
                    )}
                </span>
                <button
                    type="button"
                    className="battlepass-claim-all"
                    disabled={claimable.length === 0}
                    onClick={onClaimAll}
                >
                    {claimable.length > 0
                        ? localizeWithFallback('battlepass.claim_all.count', 'Riscatta tutti (%count%)', ['count'], [String(claimable.length)])
                        : localizeWithFallback('battlepass.claim_all', 'Riscatta tutti')}
                </button>
            </div>
        </>
    );
};

export const BattlePassContentView: FC<BattlePassContentViewProps> = (props) => {
    const { state } = props;

    if (!state) {
        return <div className="battlepass-empty">{localizeWithFallback('battlepass.loading', 'Caricamento…')}</div>;
    }

    if (!state.active) {
        return <div className="battlepass-empty">{localizeWithFallback('battlepass.no_season', 'Nessuna stagione attiva al momento.')}</div>;
    }

    // Keyed by season: a new season opens on its own first page, a refresh keeps the page being read.
    return <BattlePassSeasonView key={state.seasonId} {...props} state={state} />;
};
