import {
    AddLinkEventTracker,
    GetSessionDataManager,
    ILinkEventTracker,
    RemoveLinkEventTracker,
} from "@olympus/renderer";
import { FC, useEffect, useMemo, useState } from "react";
import {
    BadgeLeaderboardBoard,
    BadgeLeaderboardEntry,
    BadgeRarityKey,
    fetchBadgeLeaderboard,
    getCachedBadgeLeaderboard,
    LocalizeText,
} from "../../api";
import {
    badgeEmblemAchievement,
    badgeEmblemCommon,
    badgeEmblemDefault,
    badgeEmblemEpic,
    badgeEmblemLegendary,
    badgeEmblemMythical,
    badgeEmblemRare,
    badgeEmblemUnique,
} from "../../assets/images/leaderboard_badge";
import {
    LayoutAvatarImageView,
    NitroCardContentView,
    NitroCardHeaderView,
    NitroCardView,
} from "../../common";

type LeaderboardPage =
    | {
          key: "totalBadges";
          board: BadgeLeaderboardBoard;
          emblem: string;
          title: () => string;
          info: () => string;
          option: () => string;
      }
    | {
          key: "achievementLevel";
          board: BadgeLeaderboardBoard;
          emblem: string;
          title: () => string;
          info: () => string;
          option: () => string;
      }
    | {
          key: `rarity-${BadgeRarityKey}`;
          rarity: BadgeRarityKey;
          board: BadgeLeaderboardBoard;
          emblem: string;
          title: () => string;
          info: () => string;
          option: () => string;
      };

const RARITY_EMBLEMS: Record<BadgeRarityKey, string> = {
    common: badgeEmblemCommon,
    rare: badgeEmblemRare,
    epic: badgeEmblemEpic,
    legendary: badgeEmblemLegendary,
    mythical: badgeEmblemMythical,
    unique: badgeEmblemUnique,
};

const RARITY_ORDER: BadgeRarityKey[] = [
    "common",
    "rare",
    "epic",
    "legendary",
    "mythical",
    "unique",
];
const PAGE_SIZE = 10;

const localizeOr = (key: string, fallback: string): string => {
    const value = LocalizeText(key);
    return value && value !== key ? value : fallback;
};

export const BadgeLeaderboardView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string>(null);
    const [version, setVersion] = useState(0);
    const [categoryIndex, setCategoryIndex] = useState(0);
    const [entryPageIndex, setEntryPageIndex] = useState(0);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split("/");

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case "show":
                        setIsVisible(true);
                        return;
                    case "hide":
                        setIsVisible(false);
                        return;
                    case "toggle":
                        setIsVisible((value) => !value);
                        return;
                    case "refresh":
                        setVersion((value) => value + 1);
                        return;
                }
            },
            eventUrlPrefix: "badge-leaderboard/",
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        let cancelled = false;

        setIsLoading(true);
        setLoadError(null);

        fetchBadgeLeaderboard(version > 0)
            .then(() => {
                if (cancelled) return;

                setIsLoading(false);
            })
            .catch((error) => {
                if (cancelled) return;

                setLoadError(String((error as Error)?.message || error));
                setIsLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isVisible, version]);

    const leaderboard = getCachedBadgeLeaderboard();

    const pages = useMemo<LeaderboardPage[]>(() => {
        if (!leaderboard) return [];

        const built: LeaderboardPage[] = [
            {
                key: "totalBadges",
                board: leaderboard.leaderboards.totalBadges,
                emblem: badgeEmblemDefault,
                title: () =>
                    LocalizeText("badge_leaderboard.title.total_badges"),
                info: () => LocalizeText("badge_leaderboard.info.total_badges"),
                option: () =>
                    LocalizeText("badge_leaderboard.option.total_badges"),
            },
            {
                key: "achievementLevel",
                board: leaderboard.leaderboards.achievementLevel,
                emblem: badgeEmblemAchievement,
                title: () =>
                    LocalizeText("badge_leaderboard.title.achievement_level"),
                info: () =>
                    LocalizeText("badge_leaderboard.info.achievement_level"),
                option: () =>
                    LocalizeText("badge_leaderboard.option.achievement_level"),
            },
        ];

        for (const rarity of RARITY_ORDER) {
            const board = leaderboard.leaderboards.rarity?.[rarity];

            if (!board?.totalPlayers) continue;

            const rarityText = LocalizeText(`badge.rarity.${rarity}`);

            built.push({
                key: `rarity-${rarity}`,
                rarity,
                board,
                emblem: RARITY_EMBLEMS[rarity],
                title: () =>
                    LocalizeText(
                        "badge_leaderboard.title.rarity",
                        ["rarity"],
                        [rarityText],
                    ),
                info: () =>
                    LocalizeText(`badge_leaderboard.info.rarity.${rarity}`),
                option: () =>
                    LocalizeText(
                        "badge_leaderboard.option.rarity",
                        ["rarity"],
                        [rarityText],
                    ),
            });
        }

        return built;
    }, [leaderboard]);

    useEffect(() => {
        if (!pages.length) return;
        if (categoryIndex < pages.length) return;

        setCategoryIndex(0);
    }, [categoryIndex, pages.length]);

    useEffect(() => setEntryPageIndex(0), [categoryIndex]);

    const currentPage = pages[categoryIndex] || null;
    const allEntries = currentPage?.board?.entries || [];
    const viewerEntry = useMemo(() => {
        const fromBoard = currentPage?.board
            ?.viewerEntry as BadgeLeaderboardEntry;

        if (fromBoard?.userId) return fromBoard;
        if (!leaderboard?.viewerUserId) return null;

        const session = GetSessionDataManager();

        if (!session || session.userId !== leaderboard.viewerUserId)
            return null;

        return {
            userId: session.userId,
            username: session.userName || "",
            figure: session.figure || "",
            score: 0,
            rank: 0,
        } as BadgeLeaderboardEntry;
    }, [currentPage?.board?.viewerEntry, leaderboard?.viewerUserId]);
    const rankedTotalPlayers = Math.max(
        currentPage?.board?.totalPlayers || 0,
        allEntries.length,
    );
    const totalEntryPages = Math.max(
        1,
        Math.ceil(rankedTotalPlayers / PAGE_SIZE),
    );
    const clampedEntryPageIndex = Math.min(entryPageIndex, totalEntryPages - 1);
    const pageStart = clampedEntryPageIndex * PAGE_SIZE;
    const pageEntries = allEntries.slice(pageStart, pageStart + PAGE_SIZE);
    // The viewer keeps the rank position when on the current page; the pinned row below only covers the pages that miss them.
    const showViewerEntry =
        !!viewerEntry?.userId &&
        !pageEntries.some((entry) => entry.userId === viewerEntry.userId);

    if (!isVisible) return null;

    const infoText = currentPage?.info().replace(/\\n/g, "\n");

    return (
        <NitroCardView
            className="nitro-badge-leaderboard ui-flat w-[400px] max-h-[620px]"
            isResizable={false}
            theme="primary-slim"
            uniqueKey="badge-leaderboard"
        >
            <NitroCardHeaderView
                headerText={localizeOr(
                    "badge_leaderboard.window.title",
                    "Classifica Distintivi",
                )}
                onCloseClick={() => setIsVisible(false)}
            />
            <NitroCardContentView>
                {isLoading && !leaderboard && (
                    <p className="ui-note">{LocalizeText("generic.loading")}</p>
                )}
                {loadError && !leaderboard && (
                    <div className="ui-alert ui-alert--error">
                        {localizeOr(
                            "badge_leaderboard.load_error",
                            "Classifica non disponibile al momento.",
                        )}
                        <button
                            type="button"
                            className="ui-pill ui-pill--sm"
                            onClick={() => setVersion((value) => value + 1)}
                        >
                            {localizeOr("generic.retry", "Riprova")}
                        </button>
                    </div>
                )}
                {currentPage && (
                    <>
                        <label className="ui-field">
                            <span className="ui-field__label">
                                {localizeOr(
                                    "badge_leaderboard.category",
                                    "Classifica",
                                )}
                            </span>
                            <select
                                className="ui-select"
                                value={categoryIndex}
                                onChange={(event) =>
                                    setCategoryIndex(Number(event.target.value))
                                }
                            >
                                {pages.map((page, index) => (
                                    <option key={page.key} value={index}>
                                        {page.option()}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="ui-pane nitro-badge-leaderboard__info">
                            <img
                                className="nitro-badge-leaderboard__emblem"
                                src={currentPage.emblem}
                                alt=""
                            />
                            <p className="ui-note nitro-badge-leaderboard__info-text">
                                {infoText}
                            </p>
                        </div>
                        <div className="nitro-badge-leaderboard__list">
                            {pageEntries.map((entry, index) => (
                                <LeaderboardRow
                                    key={`${currentPage.key}-${entry.userId}`}
                                    entry={entry}
                                    emblem={currentPage.emblem}
                                    rowIndex={pageStart + index}
                                    isCurrentUser={
                                        entry.userId === viewerEntry?.userId
                                    }
                                />
                            ))}
                            {showViewerEntry && (
                                <LeaderboardRow
                                    entry={viewerEntry}
                                    emblem={currentPage.emblem}
                                    rowIndex={pageEntries.length}
                                    isCurrentUser={true}
                                />
                            )}
                            {!pageEntries.length && !showViewerEntry && (
                                <p className="ui-note">
                                    {localizeOr(
                                        "badge_leaderboard.empty",
                                        "Nessun giocatore in classifica.",
                                    )}
                                </p>
                            )}
                        </div>
                        {totalEntryPages > 1 && (
                            <div className="ui-inline ui-inline--between nitro-badge-leaderboard__footer">
                                <button
                                    type="button"
                                    className="ui-pill ui-pill--sm"
                                    disabled={clampedEntryPageIndex <= 0}
                                    onClick={() =>
                                        setEntryPageIndex((value) =>
                                            Math.max(0, value - 1),
                                        )
                                    }
                                >
                                    {LocalizeText("badge_leaderboard.previous")}
                                </button>
                                <span className="ui-note">{`${clampedEntryPageIndex + 1} / ${totalEntryPages}`}</span>
                                <button
                                    type="button"
                                    className="ui-pill ui-pill--sm"
                                    disabled={
                                        clampedEntryPageIndex >=
                                        totalEntryPages - 1
                                    }
                                    onClick={() =>
                                        setEntryPageIndex((value) =>
                                            Math.min(
                                                totalEntryPages - 1,
                                                value + 1,
                                            ),
                                        )
                                    }
                                >
                                    {LocalizeText("badge_leaderboard.next")}
                                </button>
                            </div>
                        )}
                    </>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};

interface LeaderboardRowProps {
    entry: BadgeLeaderboardEntry;
    emblem: string;
    rowIndex?: number;
    isCurrentUser?: boolean;
}

const LeaderboardRow: FC<LeaderboardRowProps> = (props) => {
    const { entry = null, emblem = null, isCurrentUser = false } = props;

    if (!entry) return null;

    const rankClassName =
        entry.rank === 1
            ? " is-rank-1"
            : entry.rank === 2
              ? " is-rank-2"
              : entry.rank === 3
                ? " is-rank-3"
                : "";

    return (
        <div
            className={`ui-row nitro-badge-leaderboard__row${isCurrentUser ? " is-current-user" : ""}`}
        >
            <div className={`nitro-badge-leaderboard__rank${rankClassName}`}>
                {entry.rank || "–"}
            </div>
            <div className="nitro-badge-leaderboard__avatar">
                <LayoutAvatarImageView
                    figure={entry.figure}
                    headOnly
                    compactHead
                    compactHeadSize={28}
                    compactHeadPadding={0}
                    direction={2}
                />
            </div>
            <div className="ui-row__title truncate">{entry.username}</div>
            <div className="nitro-badge-leaderboard__score">{entry.score}</div>
            <img
                className="nitro-badge-leaderboard__row-emblem"
                src={emblem}
                alt=""
            />
        </div>
    );
};
