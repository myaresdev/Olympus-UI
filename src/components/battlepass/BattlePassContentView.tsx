import { IBattlePassState, IBattlePassTier } from '@olympus/renderer';
import { FC, useMemo } from 'react';
import { FaCheck, FaGift, FaLock } from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import { LayoutBadgeImageView, LayoutCurrencyIcon } from '../../common';

export interface BattlePassContentViewProps {
    state: IBattlePassState | null;
    onClaim: (level: number) => void;
    onClaimAll: () => void;
}

const DAY_SECONDS = 86400;

// Italian groups thousands only from five digits unless asked: 1000 next to 10.000.
const formatNumber = (value: number): string => value.toLocaleString('it-IT', { useGrouping: true });

export const battlePassLevel = (state: IBattlePassState): number => {
    let level = 0;

    for (const tier of state.tiers) {
        if (state.xp >= tier.xpRequired && tier.level > level) level = tier.level;
    }

    return level;
};

export const battlePassNextTier = (state: IBattlePassState): IBattlePassTier | null => state.tiers.find((tier) => tier.xpRequired > state.xp) ?? null;

export const battlePassDaysLeft = (state: IBattlePassState, now: number = Date.now()): number =>
    Math.max(0, Math.ceil((state.endsAt - Math.floor(now / 1000)) / DAY_SECONDS));

export const battlePassClaimableLevels = (state: IBattlePassState): number[] =>
    state.tiers.filter((tier) => tier.claimable && !tier.claimed).map((tier) => tier.level);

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

const TierReward: FC<{ tier: IBattlePassTier }> = ({ tier }) => {
    const currencyType = rewardCurrencyType(tier);

    if (currencyType !== null) {
        return (
            <>
                <LayoutCurrencyIcon type={currencyType} classNames={['battlepass-tier__currency']} />
                <span className="battlepass-tier__amount">{formatNumber(tier.amount)}</span>
            </>
        );
    }

    if (tier.rewardType === 'badge') {
        return (
            <>
                <LayoutBadgeImageView badgeCode={tier.data} classNames={['battlepass-tier__badge']} />
                <span className="battlepass-tier__amount">{localizeWithFallback('battlepass.reward.badge', 'Badge')}</span>
            </>
        );
    }

    return (
        <>
            <FaGift className="battlepass-tier__gift" />
            <span className="battlepass-tier__amount">{tier.amount > 1 ? `×${tier.amount}` : localizeWithFallback('battlepass.reward.furni', 'Furni')}</span>
        </>
    );
};

export const BattlePassContentView: FC<BattlePassContentViewProps> = (props) => {
    const { state, onClaim, onClaimAll } = props;

    const level = useMemo(() => (state?.active ? battlePassLevel(state) : 0), [state]);
    const nextTier = useMemo(() => (state?.active ? battlePassNextTier(state) : null), [state]);
    const claimable = useMemo(() => (state?.active ? battlePassClaimableLevels(state) : []), [state]);

    if (!state) {
        return <div className="battlepass-empty">{localizeWithFallback('battlepass.loading', 'Caricamento...')}</div>;
    }

    if (!state.active) {
        return <div className="battlepass-empty">{localizeWithFallback('battlepass.no_season', 'Nessuna stagione attiva al momento.')}</div>;
    }

    const previousXp = nextTier ? (state.tiers.filter((tier) => tier.xpRequired <= state.xp).pop()?.xpRequired ?? 0) : state.xp;
    const targetXp = nextTier ? nextTier.xpRequired : state.xp;
    const progress = targetXp > previousXp ? Math.min(1, (state.xp - previousXp) / (targetXp - previousXp)) : 1;
    const daysLeft = battlePassDaysLeft(state);
    const onlineHours = Math.floor(state.onlineMinutes / 60);
    const onlineRest = state.onlineMinutes % 60;
    const loginXp = state.loginDays * state.xpPerLogin;
    const onlineXp = Math.floor((state.onlineMinutes * state.xpPerHour) / 60);

    return (
        <>
            <div className="battlepass-season">
                <span className="battlepass-season__name">{state.name}</span>
                <span className="battlepass-season__ends">
                    {daysLeft === 1
                        ? localizeWithFallback('battlepass.ends.one', 'Termina domani')
                        : localizeWithFallback('battlepass.ends', 'Termina tra %days% giorni', ['days'], [String(daysLeft)])}
                </span>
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
                        <span>{formatNumber(state.xp)} XP</span>
                        {nextTier ? (
                            <span className="battlepass-level__next">
                                {localizeWithFallback(
                                    'battlepass.next',
                                    '%xp% XP al livello %level%',
                                    ['xp', 'level'],
                                    [formatNumber(nextTier.xpRequired - state.xp), String(nextTier.level)]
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

            <div className="battlepass-stats">
                <div className="battlepass-stat">
                    <span className="battlepass-stat__value">{state.loginDays}</span>
                    <span className="battlepass-stat__label">{localizeWithFallback('battlepass.stat.logins', 'accessi giornalieri')}</span>
                    <span className="battlepass-stat__xp">+{formatNumber(loginXp)} XP</span>
                </div>
                <div className="battlepass-stat">
                    <span className="battlepass-stat__value">{onlineHours > 0 ? `${onlineHours} h ${onlineRest} min` : `${onlineRest} min`}</span>
                    <span className="battlepass-stat__label">{localizeWithFallback('battlepass.stat.online', 'tempo online')}</span>
                    <span className="battlepass-stat__xp">+{formatNumber(onlineXp)} XP</span>
                </div>
            </div>

            <div className="battlepass-track has-classic-scrollbar" data-testid="battlepass-track">
                {state.tiers.map((tier) => {
                    const unlocked = state.xp >= tier.xpRequired;
                    const status = tier.claimed ? 'claimed' : tier.claimable ? 'claimable' : unlocked ? 'unlocked' : 'locked';

                    return (
                        <div key={tier.level} className={`battlepass-tier is-${status}`} data-level={tier.level}>
                            <span className="battlepass-tier__level">{tier.level}</span>
                            <div className="battlepass-tier__reward">
                                <TierReward tier={tier} />
                            </div>
                            {status === 'claimed' && (
                                <span className="battlepass-tier__state">
                                    <FaCheck /> {localizeWithFallback('battlepass.claimed', 'Riscattato')}
                                </span>
                            )}
                            {status === 'claimable' && (
                                <button type="button" className="battlepass-tier__claim" onClick={() => onClaim(tier.level)}>
                                    {localizeWithFallback('battlepass.claim', 'Riscatta')}
                                </button>
                            )}
                            {status === 'locked' && (
                                <span className="battlepass-tier__state">
                                    <FaLock /> {formatNumber(tier.xpRequired)} XP
                                </span>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="battlepass-footer">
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
                    onClick={claimable.length > 0 ? onClaimAll : undefined}
                >
                    {claimable.length > 0
                        ? localizeWithFallback('battlepass.claim_all.count', 'Riscatta tutti (%count%)', ['count'], [String(claimable.length)])
                        : localizeWithFallback('battlepass.claim_all', 'Riscatta tutti')}
                </button>
            </div>
        </>
    );
};
