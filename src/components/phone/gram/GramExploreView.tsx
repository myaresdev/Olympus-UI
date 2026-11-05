import { FC, useEffect, useState } from 'react';
import { GRAM_EXPLORE_FEED, GramPost, GramPostUpdate, GramUser, searchGramUsers } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { GramPostGrid } from './GramPostGrid';
import { gramText } from './gramTexts';
import { useGramPostPage } from './useGramPostPage';

const RESULT_HEAD_SIZE = 32;
const SEARCH_DELAY_MS = 350;

export interface GramExploreViewProps {
    onOpenPost: (post: GramPost) => void;
    onOpenUser: (user: GramUser) => void;
    lastUpdate: GramPostUpdate | null;
}

/** The lens tab: a user search on top and, while the box is empty, every post of the hotel ranked by popularity. */
export const GramExploreView: FC<GramExploreViewProps> = ({ onOpenPost, onOpenUser, lastUpdate }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<GramUser[]>(null);
    const { posts, hasMore, failed, loadMore } = useGramPostPage(GRAM_EXPLORE_FEED, lastUpdate);
    const searching = query.trim().length > 0;

    useEffect(() => {
        if (!searching) {
            setResults(null);

            return;
        }

        let disposed = false;
        const handle = setTimeout(() => {
            searchGramUsers(query)
                .then((users) => { if (!disposed) setResults(users); })
                .catch(() => { if (!disposed) setResults([]); });
        }, SEARCH_DELAY_MS);

        return () => {
            disposed = true;
            clearTimeout(handle);
        };
    }, [query, searching]);

    return (
        <div className="nitro-gram__explore">
            <label className="nitro-gram__search">
                <PearPhoneIcons.Search />
                <input type="search" className="nitro-gram__search-input" value={query} placeholder={gramText.searchPlaceholder()} aria-label={gramText.searchPlaceholder()} spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {searching ? (
                <div className="nitro-gram__results">
                    {results === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                    {results !== null && results.length === 0 && <div className="nitro-gram__notice">{gramText.searchEmpty()}</div>}
                    {results?.map((user) => (
                        <button key={user.userId} type="button" className="nitro-gram__result" onClick={() => onOpenUser(user)}>
                            <span className="nitro-gram__head nitro-gram__head--result">
                                <LayoutAvatarImageView figure={user.figure} headOnly={true} compactHead={true} compactHeadSize={RESULT_HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(RESULT_HEAD_SIZE)} direction={2} />
                            </span>
                            <span className="nitro-gram__result-meta">
                                <span className="nitro-gram__result-name">{user.username}</span>
                                {user.motto.length > 0 && <span className="nitro-gram__result-motto">{user.motto}</span>}
                            </span>
                        </button>
                    ))}
                </div>
            ) : (
                <>
                    <span className="nitro-gram__explore-title">{gramText.explore()}</span>
                    <GramPostGrid posts={posts} hasMore={hasMore} failed={failed} emptyText={gramText.empty()} onOpenPost={onOpenPost} onLoadMore={() => void loadMore()} />
                </>
            )}
        </div>
    );
};
