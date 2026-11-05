import { useCallback, useEffect, useState } from 'react';
import { applyGramPostUpdate, fetchGramFeed, GramPost, GramPostUpdate } from '../../../api';

/** Loads the pages of one feed filter (a user's posts, the explore ranking) and keeps the counters in sync with the plugin pushes. */
export const useGramPostPage = (filter: number, lastUpdate: GramPostUpdate | null) => {
    const [posts, setPosts] = useState<GramPost[]>(null);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let disposed = false;

        setPosts(null);
        setPage(0);
        setFailed(false);
        fetchGramFeed(0, filter)
            .then((feed) => {
                if (disposed) return;

                setPosts(feed.posts);
                setHasMore(feed.hasMore);
            })
            .catch(() => { if (!disposed) setFailed(true); });

        return () => { disposed = true; };
    }, [filter]);

    useEffect(() => {
        if (!lastUpdate) return;

        setPosts((current) => (current ? applyGramPostUpdate(current, lastUpdate) : current));
    }, [lastUpdate]);

    const loadMore = useCallback(async () => {
        const next = page + 1;

        try {
            const feed = await fetchGramFeed(next, filter);

            setPosts((current) => [...(current ?? []), ...feed.posts]);
            setHasMore(feed.hasMore);
            setPage(next);
        } catch {
            setFailed(true);
        }
    }, [filter, page]);

    return { posts, hasMore, failed, loadMore };
};
