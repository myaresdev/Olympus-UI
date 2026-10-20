import { IssueMessageData } from '@olympus/renderer';
import { FC } from 'react';
import { FaClock, FaInbox, FaUser, FaUserShield } from 'react-icons/fa';
import { GetIssueCategoryName, LocalizeText } from '../../../../api';

interface ModToolsPickedIssuesTabViewProps {
    pickedIssues: IssueMessageData[];
}

export const ModToolsPickedIssuesTabView: FC<ModToolsPickedIssuesTabViewProps> = (props) => {
    const { pickedIssues = null } = props;
    const isEmpty = !pickedIssues || pickedIssues.length === 0;

    return (
        <div className="nitro-mod-tools__table">
            <div className="nitro-mod-tools__table-head nitro-mod-tools__table--picked">
                <div>{LocalizeText('modtools.tickets.column.type')}</div>
                <div>
                    <FaUser size={10} /> {LocalizeText('modtools.tickets.column.reported')}
                </div>
                <div>
                    <FaClock size={10} /> {LocalizeText('modtools.tickets.column.opened')}
                </div>
                <div>
                    <FaUserShield size={10} /> {LocalizeText('modtools.tickets.column.picker')}
                </div>
            </div>
            {isEmpty ? (
                <div className="nitro-mod-tools__empty">
                    <FaInbox size={22} />
                    <span>{LocalizeText('modtools.tickets.empty.picked')}</span>
                </div>
            ) : (
                <div className="nitro-mod-tools__table-body">
                    {pickedIssues.map((issue) => (
                        <div key={issue.issueId} className="nitro-mod-tools__table-row nitro-mod-tools__table-row--center nitro-mod-tools__table--picked">
                            <span className="nitro-mod-tools__badge nitro-mod-tools__badge--fit">{GetIssueCategoryName(issue.categoryId)}</span>
                            <span className="nitro-mod-tools__cell-name">{issue.reportedUserName}</span>
                            <span className="nitro-mod-tools__cell-time">{new Date(Date.now() - issue.issueAgeInMilliseconds).toLocaleTimeString()}</span>
                            <span className="nitro-mod-tools__cell-name nitro-mod-tools__cell-name--muted">{issue.pickerUserName}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
