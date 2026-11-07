import { FC, useEffect, useState } from 'react';
import { fetchGramProfile, followGramUser, GramPost, GramPostUpdate, GramProfile, OpenMessengerChat } from '../../../api';
import { LayoutAvatarImageView } from '../../../common';
import { inscribedHeadPadding } from '../../../common/layout/avatarImageCrop';
import { useFriends } from '../../../hooks';
import { openPearPhoneApp } from '../../../state/pearPhone';
import { GramPostGrid } from './GramPostGrid';
import { gramText } from './gramTexts';
import { useGramPostPage } from './useGramPostPage';

const HEAD_SIZE = 48;

export interface GramProfileViewProps {
    userId: number;
    username: string;
    figure: string;
    /** The viewer's own profile has no follow button. */
    isMe: boolean;
    onOpenPost: (post: GramPost) => void;
    /** Counter pushes from the plugin, forwarded by the parent so the grid stays in sync. */
    lastUpdate: GramPostUpdate | null;
}

/** A user's profile like on Instagram: head, name, motto, the post/follower/following counters, the follow and message keys, then the grid. */
export const GramProfileView: FC<GramProfileViewProps> = ({ userId, username, figure, isMe, onOpenPost, lastUpdate }) => {
    const [profile, setProfile] = useState<GramProfile>(null);
    const [busy, setBusy] = useState(false);
    const { posts, hasMore, failed, loadMore } = useGramPostPage(userId, lastUpdate);
    const { getFriend } = useFriends();

    useEffect(() => {
        let disposed = false;

        setProfile(null);
        fetchGramProfile(userId)
            .then((data) => { if (!disposed) setProfile(data); })
            .catch(() => undefined);

        return () => { disposed = true; };
    }, [userId]);

    const toggleFollow = async () => {
        if (!profile || busy) return;

        setBusy(true);

        try {
            setProfile(await followGramUser(userId, !profile.followedByMe));
        } catch {
            /* the counters stay as they were; the next open reloads them */
        } finally {
            setBusy(false);
        }
    };

    /* the messenger only threads friends: for anyone else the key lands on the messenger home */
    const openChat = () => {
        if (getFriend(userId)) OpenMessengerChat(userId);
        else openPearPhoneApp('messenger');
    };

    const postCount = profile?.postCount ?? posts?.length ?? 0;

    return (
        <div className="nitro-gram__profile">
            <div className="nitro-gram__profile-top">
                <div className="nitro-gram__profile-head">
                    <span className="nitro-gram__head nitro-gram__head--large">
                        <LayoutAvatarImageView figure={profile?.figure ?? figure} headOnly={true} compactHead={true} compactHeadSize={HEAD_SIZE} compactHeadPadding={inscribedHeadPadding(HEAD_SIZE)} direction={2} />
                    </span>
                    <div className="nitro-gram__profile-meta">
                        <span className="nitro-gram__profile-name">{profile?.username ?? username}</span>
                        {!!profile?.motto && <span className="nitro-gram__profile-motto">{profile.motto}</span>}
                        <div className="nitro-gram__profile-stats">
                            <span className="nitro-gram__profile-count">{gramText.posts(postCount)}</span>
                            <span className="nitro-gram__profile-count">{gramText.followers(profile?.followerCount ?? 0)}</span>
                            <span className="nitro-gram__profile-count">{gramText.following(profile?.followingCount ?? 0)}</span>
                        </div>
                    </div>
                </div>
                {!isMe && profile && (
                    <div className="nitro-gram__profile-actions">
                        <button type="button" className={`nitro-gram__follow${profile.followedByMe ? ' nitro-gram__follow--on' : ''}`} aria-pressed={profile.followedByMe} disabled={busy} onClick={() => void toggleFollow()}>
                            {profile.followedByMe ? gramText.unfollow() : gramText.follow()}
                        </button>
                        <button type="button" className="nitro-gram__follow nitro-gram__follow--on nitro-gram__message" title={gramText.message()} onClick={openChat}>
                            {gramText.message()}
                        </button>
                    </div>
                )}
            </div>
            <GramPostGrid posts={posts} hasMore={hasMore} failed={failed} emptyText={gramText.emptyProfile()} onOpenPost={onOpenPost} onLoadMore={() => void loadMore()} />
        </div>
    );
};
