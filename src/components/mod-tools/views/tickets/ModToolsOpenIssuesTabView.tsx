import { IssueMessageData, PickIssuesMessageComposer } from '@olympus/renderer';
import { FC, useRef } from 'react';
import { FaClock, FaHandPointer, FaInbox, FaUser } from 'react-icons/fa';
import { GetIssueCategoryName, LocalizeText, SendMessageComposer } from '../../../../api';

interface ModToolsOpenIssuesTabViewProps {
    openIssues: IssueMessageData[];
}

export const ModToolsOpenIssuesTabView: FC<ModToolsOpenIssuesTabViewProps> = (props) => {
    const { openIssues = null } = props;
    const pendingPicksRef = useRef<Set<number>>(new Set());

    const pickIssue = (issueId: number) => {
        if (pendingPicksRef.current.has(issueId)) return;

        pendingPicksRef.current.add(issueId);
        SendMessageComposer(new PickIssuesMessageComposer([issueId], false, 0, 'pick issue button'));

        setTimeout(() => pendingPicksRef.current.delete(issueId), 2000);
    };

    const isEmpty = !openIssues || openIssues.length === 0;

    return (
        <div className="nitro-mod-tools__table">
            <div className="nitro-mod-tools__table-head nitro-mod-tools__table--open">
                <div>{LocalizeText('modtools.tickets.column.type')}</div>
                <div>
                    <FaUser size={10} /> {LocalizeText('modtools.tickets.column.reported')}
                </div>
                <div>
                    <FaClock size={10} /> {LocalizeText('modtools.tickets.column.opened')}
                </div>
                <div></div>
            </div>
            {isEmpty ? (
                <div className="nitro-mod-tools__empty">
                    <FaInbox size={22} />
                    <span>{LocalizeText('modtools.tickets.empty.open')}</span>
                </div>
            ) : (
                <div className="nitro-mod-tools__table-body">
                    {openIssues.map((issue) => (
                        <div key={issue.issueId} className="nitro-mod-tools__table-row nitro-mod-tools__table-row--center nitro-mod-tools__table--open">
                            <span className="nitro-mod-tools__badge nitro-mod-tools__badge--warn nitro-mod-tools__badge--fit">{GetIssueCategoryName(issue.categoryId)}</span>
                            <span className="nitro-mod-tools__cell-name">{issue.reportedUserName}</span>
                            <span className="nitro-mod-tools__cell-time">{new Date(Date.now() - issue.issueAgeInMilliseconds).toLocaleTimeString()}</span>
                            <button type="button" className="nitro-mod-tools__row-action nitro-mod-tools__row-action--pick" onClick={() => pickIssue(issue.issueId)}>
                                <FaHandPointer size={10} /> {LocalizeText('modtools.tickets.action.pick')}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
