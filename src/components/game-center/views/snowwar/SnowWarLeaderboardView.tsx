import { FC, useEffect, useMemo, useState } from 'react';
import { FaChevronDown, FaChevronLeft, FaChevronRight, FaChevronUp } from 'react-icons/fa';
import { GetGroupInformation, getLeaderboardRows, getLeaderboardTarget, GetSessionDataManager, GetUserProfile, localizeWithFallback, SnowWarLeaderboardAction } from '../../../../api';
import { LayoutAvatarImageView, LayoutBadgeImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useSnowWar } from '../../../../hooks';

// The server pages its tables by eight, as the original client list did.
const PAGE_SIZE = 8;

export const SnowWarLeaderboardView: FC = () => {
    const { leaderboard, requestLeaderboard, closeLeaderboard } = useSnowWar();
    const [rowOffset, setRowOffset] = useState(0);
    const [clock, setClock] = useState(() => Date.now());
    const ownUserId = GetSessionDataManager()?.userId ?? 0;

    useEffect(() => {
        const reset = setTimeout(() => setRowOffset(0), 0);

        return () => clearTimeout(reset);
    }, [leaderboard.weekly, leaderboard.friendsOnly, leaderboard.groups, leaderboard.currentOffset]);

    // The weekly reset time counts down once a minute.
    useEffect(() => {
        if (!leaderboard.weekly) return;

        const tick = () => setClock(Date.now());
        const interval = setInterval(tick, 60000);

        document.addEventListener('visibilitychange', tick);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [leaderboard.weekly]);

    const highlightId = leaderboard.groups ? leaderboard.favouriteGroupId : ownUserId;
    const rows = useMemo(
        () => getLeaderboardRows(leaderboard.entries, rowOffset, PAGE_SIZE, highlightId, !leaderboard.friendsOnly),
        [leaderboard.entries, rowOffset, highlightId, leaderboard.friendsOnly]
    );

    const resetDeadline = useMemo(() => Date.now() + leaderboard.minutesUntilReset * 60000, [leaderboard.minutesUntilReset]);
    const minutesLeft = Math.max(0, Math.ceil((resetDeadline - clock) / 60000));
    const canScrollUp = rowOffset > 0;
    const canScrollDown = rowOffset + PAGE_SIZE < leaderboard.entries.length;
    const pastWeek = leaderboard.weekly && leaderboard.currentOffset > 0;

    if (!leaderboard.isOpen) return null;

    const go = (action: SnowWarLeaderboardAction) => {
        const target = getLeaderboardTarget(action, leaderboard);

        requestLeaderboard(target.weekly, target.friendsOnly, 0, target.groups);
    };
    const goWeek = (weekOffset: number) => requestLeaderboard(true, leaderboard.friendsOnly, weekOffset, leaderboard.groups);

    const filter = (action: SnowWarLeaderboardAction, active: boolean, label: string) => (
        <button aria-pressed={active} className={`ui-pill ui-pill--sm${active ? ' is-active' : ''}`} type="button" onClick={() => go(action)}>
            {label}
        </button>
    );

    const caption = leaderboard.friendsOnly ? localizeWithFallback('snowwar.leaderboard.friends', 'Friends Scores') : localizeWithFallback('snowwar.leaderboard.all', 'Top Scores');

    return (
        <NitroCardView className="nitro-snowwar-leaderboard ui-flat w-[400px]" isResizable={false} theme="primary-slim" uniqueKey="snowwar-leaderboard">
            <NitroCardHeaderView headerText={caption} onCloseClick={closeLeaderboard} />
            <NitroCardContentView classNames={['nitro-snowwar-leaderboard__content']}>
                <div className="ui-pill-row">
                    {filter('everyone', !leaderboard.friendsOnly && !leaderboard.groups, localizeWithFallback('snowwar.leaderboard.all', 'Top Scores'))}
                    {filter('friends', leaderboard.friendsOnly, localizeWithFallback('snowwar.leaderboard.friends', 'Friends Scores'))}
                    {filter('groups', leaderboard.groups, localizeWithFallback('people.groups.title', 'Groups'))}
                </div>
                <div className="ui-inline ui-inline--between">
                    <div className="ui-pill-row">
                        {filter('this_week', leaderboard.weekly, pastWeek ? `${leaderboard.year}/${leaderboard.week}` : localizeWithFallback('snowwar.leaderboard.this_week', 'This week'))}
                        {filter('all_time', !leaderboard.weekly, localizeWithFallback('snowwar.leaderboard.all_time', 'All time'))}
                    </div>
                    {leaderboard.weekly && (
                        <div className="ui-pill-row">
                            {leaderboard.currentOffset < leaderboard.maxOffset && (
                                <button
                                    aria-label={localizeWithFallback('snowwar.ui.previous_week', 'Previous week')}
                                    className="ui-pill ui-pill--sm"
                                    type="button"
                                    onClick={() => goWeek(leaderboard.currentOffset + 1)}
                                >
                                    <FaChevronLeft />
                                </button>
                            )}
                            {pastWeek && (
                                <button
                                    aria-label={localizeWithFallback('snowwar.ui.next_week', 'Next week')}
                                    className="ui-pill ui-pill--sm"
                                    type="button"
                                    onClick={() => goWeek(leaderboard.currentOffset - 1)}
                                >
                                    <FaChevronRight />
                                </button>
                            )}
                        </div>
                    )}
                </div>
                <div className="snowwar-leaderboard__list">
                    {leaderboard.loading && <span className="ui-note">{localizeWithFallback('generic.loading', 'Loading...')}</span>}
                    {!leaderboard.loading && !rows.length && <span className="ui-note">{localizeWithFallback('gamecenter.leaderboard_empty', 'No scores yet.')}</span>}
                    {!leaderboard.loading &&
                        rows.map((entry, index) => {
                            if (!entry) return <div key={`filler-${index}`} className="snowwar-leaderboard__row snowwar-leaderboard__row--filler" />;

                            const isGroup = entry.gender === 'g';
                            const own = entry.userId === highlightId;

                            return (
                                <div key={`${entry.userId}-${entry.rank}`} className={`ui-row snowwar-leaderboard__row${own ? ' is-own' : ''}`}>
                                    <span className={`snowwar-leaderboard__rank${entry.rank >= 1 && entry.rank <= 3 ? ` is-rank-${entry.rank}` : ''}`}>{entry.rank}</span>
                                    <button
                                        className={`snowwar-leaderboard__avatar${isGroup ? ' is-group' : ''}`}
                                        type="button"
                                        onClick={() => (isGroup ? GetGroupInformation(entry.userId) : GetUserProfile(entry.userId))}
                                    >
                                        {isGroup ? (
                                            <LayoutBadgeImageView badgeCode={entry.figure} isGroup={true} scale={0.75} />
                                        ) : (
                                            <LayoutAvatarImageView
                                                compactHead
                                                compactHeadPadding={0}
                                                compactHeadSize={28}
                                                direction={2}
                                                figure={entry.figure}
                                                gender={entry.gender}
                                                headOnly
                                            />
                                        )}
                                    </button>
                                    <span className="ui-row__title snowwar-leaderboard__name">{entry.name}</span>
                                    <span className="snowwar-leaderboard__score">{entry.score}</span>
                                </div>
                            );
                        })}
                </div>
                <div className="ui-inline ui-inline--between snowwar-leaderboard__footer">
                    <div className="ui-pill-row">
                        {canScrollUp && (
                            <button
                                aria-label={localizeWithFallback('snowwar.ui.scroll_up', 'Scroll up')}
                                className="ui-pill ui-pill--sm"
                                type="button"
                                onClick={() => setRowOffset((offset) => Math.max(0, offset - PAGE_SIZE))}
                            >
                                <FaChevronUp />
                            </button>
                        )}
                        {canScrollDown && (
                            <button
                                aria-label={localizeWithFallback('snowwar.ui.scroll_down', 'Scroll down')}
                                className="ui-pill ui-pill--sm"
                                type="button"
                                onClick={() => setRowOffset((offset) => Math.min(Math.max(0, leaderboard.entries.length - PAGE_SIZE), offset + PAGE_SIZE))}
                            >
                                <FaChevronDown />
                            </button>
                        )}
                    </div>
                    {leaderboard.weekly && !pastWeek && (
                        <span className="ui-note snowwar-leaderboard__reset">
                            {localizeWithFallback('snowwar.leaderboard.weekly_reset', 'Reset: %days%d %hours%h %minutes%m')
                                .replace('%days%', Math.floor(minutesLeft / 1440).toString())
                                .replace('%hours%', Math.floor((minutesLeft % 1440) / 60).toString())
                                .replace('%minutes%', (minutesLeft % 60).toString())}
                        </span>
                    )}
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
