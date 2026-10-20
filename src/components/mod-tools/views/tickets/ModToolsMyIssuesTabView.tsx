import { IssueMessageData, ReleaseIssuesMessageComposer } from '@olympus/renderer';
import { FC, useRef } from 'react';
import { FaClock, FaInbox, FaSignOutAlt, FaTools, FaUser } from 'react-icons/fa';
import { GetIssueCategoryName, LocalizeText, SendMessageComposer } from '../../../../api';

interface ModToolsMyIssuesTabViewProps {
    myIssues: IssueMessageData[];
    handleIssue: (issueId: number) => void;
}

export const ModToolsMyIssuesTabView: FC<ModToolsMyIssuesTabViewProps> = (props) => {
    const { myIssues = null, handleIssue = null } = props;
    const pendingReleasesRef = useRef<Set<number>>(new Set());

    const releaseIssue = (issueId: number) => {
        if (pendingReleasesRef.current.has(issueId)) return;

        pendingReleasesRef.current.add(issueId);
        SendMessageComposer(new ReleaseIssuesMessageComposer([issueId]));

        setTimeout(() => pendingReleasesRef.current.delete(issueId), 2000);
    };

    const isEmpty = !myIssues || myIssues.length === 0;

    return (
        <div className="nitro-mod-tools__table">
            <div className="nitro-mod-tools__table-head nitro-mod-tools__table--mine">
                <div>{LocalizeText('modtools.tickets.column.type')}</div>
                <div>
                    <FaUser size={10} /> {LocalizeText('modtools.tickets.column.reported')}
                </div>
                <div>
                    <FaClock size={10} /> {LocalizeText('modtools.tickets.column.opened')}
                </div>
                <div></div>
                <div></div>
            </div>
            {isEmpty ? (
                <div className="nitro-mod-tools__empty">
                    <FaInbox size={22} />
                    <span>{LocalizeText('modtools.tickets.empty.mine')}</span>
                </div>
            ) : (
                <div className="nitro-mod-tools__table-body">
                    {myIssues.map((issue) => (
                        <div key={issue.issueId} className="nitro-mod-tools__table-row nitro-mod-tools__table-row--center nitro-mod-tools__table--mine">
                            <span className="nitro-mod-tools__badge nitro-mod-tools__badge--info nitro-mod-tools__badge--fit">{GetIssueCategoryName(issue.categoryId)}</span>
                            <span className="nitro-mod-tools__cell-name">{issue.reportedUserName}</span>
                            <span className="nitro-mod-tools__cell-time">{new Date(Date.now() - issue.issueAgeInMilliseconds).toLocaleTimeString()}</span>
                            <button type="button" className="nitro-mod-tools__row-action nitro-mod-tools__row-action--info" onClick={() => handleIssue(issue.issueId)}>
                                <FaTools size={10} /> {LocalizeText('modtools.tickets.action.handle')}
                            </button>
                            <button type="button" className="nitro-mod-tools__row-action nitro-mod-tools__row-action--danger" onClick={() => releaseIssue(issue.issueId)}>
                                <FaSignOutAlt size={10} /> {LocalizeText('modtools.tickets.action.release')}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
