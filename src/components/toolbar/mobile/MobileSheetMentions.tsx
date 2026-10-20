import { MarkMentionsReadComposer, RequestMentionsComposer } from '@olympus/renderer';
import { FC, useEffect, useMemo } from 'react';
import { getMentionDateGroup, IMentionEntry, MentionDateGroup, SendMessageComposer } from '../../../api';
import { useMentionActions, useMentionsSnapshot } from '../../../hooks';
import { markAllRead } from '../../../hooks/mentions/mentionsStore';
import { useUserDataSnapshot } from '../../../hooks/session/useSessionSnapshots';
import { MentionRowView } from '../../mentions/MentionRowView';
import { mobileSheetText } from './mobileSheetItems';

const GROUPS: ReadonlyArray<{ key: MentionDateGroup; label: string; fallback: string }> = [
    { key: 'today', label: 'mentions.group.today', fallback: 'Oggi' },
    { key: 'yesterday', label: 'mentions.group.yesterday', fallback: 'Ieri' },
    { key: 'older', label: 'mentions.group.older', fallback: 'Prima' }
];

/* The mentions window inline, grouped by day; opening or following one closes the sheet. */
export const MobileSheetMentions: FC<{ onAction: () => void }> = ({ onAction }) => {
    const { mentions, unreadCount } = useMentionsSnapshot();
    const { userName: ownUsername = '' } = useUserDataSnapshot();
    const { open, goto, remove } = useMentionActions();

    useEffect(() => {
        SendMessageComposer(new RequestMentionsComposer());
    }, []);

    const groups = useMemo(() => {
        const buckets: Record<MentionDateGroup, IMentionEntry[]> = { today: [], yesterday: [], older: [] };

        for (const mention of mentions) buckets[getMentionDateGroup(mention.timestamp)].push(mention);

        return GROUPS.filter((group) => buckets[group.key].length > 0).map((group) => ({ ...group, items: buckets[group.key] }));
    }, [mentions]);

    const act = (action: (mention: IMentionEntry) => void) => (mention: IMentionEntry) => {
        onAction();
        action(mention);
    };

    const onMarkAll = () => {
        markAllRead();
        SendMessageComposer(new MarkMentionsReadComposer(0, 0));
    };

    return (
        <div className="mobile-sheet__mentions">
            {unreadCount > 0 && (
                <button type="button" className="mobile-sheet__friend-go mobile-sheet__mentions-markall" onClick={onMarkAll}>
                    {mobileSheetText('mentions.window.markall', 'Segna tutte come lette')}
                </button>
            )}
            {!groups.length && <p className="mobile-sheet__empty">{mobileSheetText('mentions.window.empty', 'Nessuna menzione')}</p>}
            {groups.map((group) => (
                <section key={group.key} className="mobile-sheet__section">
                    <h4 className="mobile-sheet__section-title">{mobileSheetText(group.label, group.fallback)}</h4>
                    {group.items.map((mention) => (
                        <MentionRowView key={mention.mentionId} mention={mention} ownUsername={ownUsername} onOpen={act(open)} onGoto={act(goto)} onRemove={remove} />
                    ))}
                </section>
            ))}
        </div>
    );
};
