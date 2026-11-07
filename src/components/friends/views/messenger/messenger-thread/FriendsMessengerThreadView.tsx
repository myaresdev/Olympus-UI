import { FC, useEffect } from 'react';
import { localizeWithFallback, MessengerThread, MessengerThreadChat, MessengerThreadChatGroup } from '../../../../../api';
import { FriendsMessengerThreadGroup } from './FriendsMessengerThreadGroup';

export const groupMatchesSearch = (group: MessengerThreadChatGroup, query: string): boolean =>
    !query || group.chats.some((chat) => (chat.message || '').toLowerCase().includes(query));

export const FriendsMessengerThreadView: FC<{ thread: MessengerThread; filter?: string; onDeleteMessage?: (chat: MessengerThreadChat) => void }> = (props) => {
    const { thread = null, filter = '', onDeleteMessage = null } = props;
    const query = filter.trim().toLowerCase();

    // Mark the thread read after commit, not during render — render must stay
    // side-effect free. No dep array: faithfully re-marks on every re-render
    // (e.g. a new message arriving in the active thread), same as before.
    useEffect(() => {
        if (thread) thread.setRead();
    });

    if (!thread) return null;

    const groups = thread.groups.filter((group) => groupMatchesSearch(group, query));

    if (query && !groups.length) return <div className="messenger-status-notification">{localizeWithFallback('messenger.search.no_messages', 'Nessun messaggio trovato')}</div>;

    return <>{groups.map((group) => <FriendsMessengerThreadGroup key={group.chats[0]?.id ?? 0} group={group} thread={thread} onDeleteMessage={onDeleteMessage} />)}</>;
};
