import { FlatCreatedEvent, NavigatorSearchComposer, NavigatorSearchEvent, NavigatorSearchResultSet } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';
import { useNavigatorUiStore } from './navigatorUiStore';

const NAVIGATOR_USER_COUNT_REFRESH_MS = 15000;
/** The server keeps the first 64 characters of a search and echoes those back. */
const SERVER_MAX_QUERY_LENGTH = 64;

/**
 * Whether a search reply answers the search on screen: same tab and same filter. Only the tab was compared, so while
 * typing a reply for an older filter (or a poll sent before the change) could replace the newer results.
 */
export const isReplyForSearch = (code: string, data: string, tabCode: string, filter: string): boolean => {
    if (!tabCode || code !== tabCode) return false;

    const expected = (filter ?? '').slice(0, SERVER_MAX_QUERY_LENGTH);

    return (data ?? '') === expected;
};

/**
 * Navigator search hook.
 *
 * Fires NavigatorSearchComposer(tabCode, filter) whenever the active tab
 * or filter changes (skipped when tabCode is '' — initial state, before
 * metadata arrives). Holds the latest NavigatorSearchResultSet that
 * matches the active tab.
 *
 * The TanStack Query variant (see useNitroQuery) was tried earlier but
 * its one-shot listener doesn't always reach NavigatorSearchEvent in
 * production builds with older renderer SDKs; the persistent
 * useMessageEvent listener used here matches the rest of the codebase
 * and reliably catches every server push.
 */
export const useNavigatorSearch = () => {
    const tabCode = useNavigatorUiStore((s) => s.currentTabCode);
    const filter = useNavigatorUiStore((s) => s.currentFilter);
    const isVisible = useNavigatorUiStore((s) => s.isVisible);

    const [searchResult, setSearchResult] = useState<NavigatorSearchResultSet | null>(null);
    const [isFetching, setIsFetching] = useState(false);

    useEffect(() => {
        if (!tabCode) return;

        setIsFetching(true);
        SendMessageComposer(new NavigatorSearchComposer(tabCode, filter));
    }, [tabCode, filter]);

    // Keep room user counts fresh while the navigator stays open (official refreshes search periodically).
    useEffect(() => {
        if (!isVisible || !tabCode) return;

        const timer = setInterval(() => {
            SendMessageComposer(new NavigatorSearchComposer(tabCode, filter));
        }, NAVIGATOR_USER_COUNT_REFRESH_MS);

        return () => clearInterval(timer);
    }, [isVisible, tabCode, filter]);

    useMessageEvent<NavigatorSearchEvent>(NavigatorSearchEvent, (event) => {
        const result = event.getParser()?.result;
        if (!result) return;

        // No active tab → the search query is disabled, ignore any event.
        // Otherwise only accept the reply to the search this hook asked for:
        // same tab code and same filter, so a search fired elsewhere (the
        // profile's rooms pane) never lands in the navigator's list.
        if (!isReplyForSearch(result.code, result.data, tabCode, filter)) return;

        setSearchResult(result);
        setIsFetching(false);
    });

    // A newly created room refetches the current search.
    useMessageEvent<FlatCreatedEvent>(FlatCreatedEvent, () => {
        if (!tabCode) return;

        setIsFetching(true);
        SendMessageComposer(new NavigatorSearchComposer(tabCode, filter));
    });

    return {
        searchResult,
        isFetching,
        refetch: () => {
            if (!tabCode) return;
            setIsFetching(true);
            SendMessageComposer(new NavigatorSearchComposer(tabCode, filter));
        }
    };
};
