import { CloseIssuesMessageComposer, ReleaseIssuesMessageComposer } from '@olympus/renderer';
import { FC, useState } from 'react';
import { FaBan, FaCheck, FaCommentDots, FaExternalLinkAlt, FaSignOutAlt, FaTrashAlt } from 'react-icons/fa';
import { GetIssueCategoryName, LocalizeText, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useModTools } from '../../../../hooks';
import { CfhChatlogView } from './CfhChatlogView';

interface IssueInfoViewProps {
    issueId: number;
    onIssueInfoClosed(issueId: number): void;
}

const Field: FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <>
        <dt>{label}</dt>
        <dd>{children || <span className="nitro-mod-tools__empty-value">-</span>}</dd>
    </>
);

export const ModToolsIssueInfoView: FC<IssueInfoViewProps> = (props) => {
    const { issueId = null, onIssueInfoClosed = null } = props;
    const [cfhChatlogOpen, setCfhChatlogOpen] = useState(false);
    const { tickets = [], openUserInfo = null } = useModTools();
    const ticket = tickets.find((issue) => issue.issueId === issueId);

    const releaseIssue = () => {
        SendMessageComposer(new ReleaseIssuesMessageComposer([issueId]));
        onIssueInfoClosed(issueId);
    };

    const closeIssue = (resolutionType: number) => {
        SendMessageComposer(new CloseIssuesMessageComposer([issueId], resolutionType));
        onIssueInfoClosed(issueId);
    };

    if (!ticket) return null;

    return (
        <>
            <NitroCardView
                className="nitro-mod-tools-handle-issue nitro-mod-tools-window"
                theme="primary-slim"
                windowPosition={DraggableWindowPosition.TOP_LEFT}
            >
                <NitroCardHeaderView
                    headerText={LocalizeText('modtools.tickets.issue.title', ['issueId'], [issueId.toString()])}
                    onCloseClick={() => onIssueInfoClosed(issueId)}
                />
                <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                    {/* Issue header */}
                    <div className="nitro-mod-tools__hero nitro-mod-tools__hero--warn">
                        <span className="nitro-mod-tools__hero-icon">
                            <FaCommentDots size={14} />
                        </span>
                        <div className="nitro-mod-tools__hero-copy">
                            <span className="nitro-mod-tools__hero-subtitle">{LocalizeText('modtools.tickets.issue.label', ['issueId'], [issueId.toString()])}</span>
                            <span className="nitro-mod-tools__hero-title">{GetIssueCategoryName(ticket.categoryId)}</span>
                        </div>
                        <span className="nitro-mod-tools__badge nitro-mod-tools__badge--warn">{LocalizeText('help.cfh.topic.' + ticket.reportedCategoryId)}</span>
                    </div>

                    {/* Details */}
                    <div className="nitro-mod-tools__section">
                        <div className="nitro-mod-tools__section-title nitro-mod-tools__section-title--rule">{LocalizeText('modtools.tickets.issue.details')}</div>
                        <dl className="nitro-mod-tools__fields">
                            <Field label={LocalizeText('modtools.tickets.issue.field.source')}>{GetIssueCategoryName(ticket.categoryId)}</Field>
                            <Field label={LocalizeText('modtools.tickets.issue.field.category')}>
                                {LocalizeText('help.cfh.topic.' + ticket.reportedCategoryId)}
                            </Field>
                            <Field label={LocalizeText('modtools.tickets.issue.field.description')}>{ticket.message}</Field>
                            <Field label={LocalizeText('modtools.tickets.issue.field.caller')}>
                                <button type="button" className="nitro-mod-tools__link" onClick={() => openUserInfo(ticket.reporterUserId)}>
                                    <span>{ticket.reporterUserName}</span> <FaExternalLinkAlt size={8} />
                                </button>
                            </Field>
                            <Field label={LocalizeText('modtools.tickets.issue.field.reported')}>
                                <button type="button" className="nitro-mod-tools__link" onClick={() => openUserInfo(ticket.reportedUserId)}>
                                    <span>{ticket.reportedUserName}</span> <FaExternalLinkAlt size={8} />
                                </button>
                            </Field>
                        </dl>
                    </div>

                    {/* Tools */}
                    <button type="button" className="nitro-mod-tools__pill" onClick={() => setCfhChatlogOpen((prev) => !prev)}>
                        <FaCommentDots size={12} />
                        <span>{cfhChatlogOpen ? LocalizeText('modtools.tickets.issue.chatlog.close') : LocalizeText('modtools.tickets.issue.chatlog.view')}</span>
                    </button>

                    {/* Resolution buttons */}
                    <div className="nitro-mod-tools__actions--stack nitro-mod-tools__actions--rule">
                        <div className="nitro-mod-tools__section-title">{LocalizeText('modtools.tickets.issue.resolve.heading')}</div>
                        <div className="nitro-mod-tools__actions nitro-mod-tools__actions--three">
                            <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--success" onClick={() => closeIssue(CloseIssuesMessageComposer.RESOLUTION_RESOLVED)}>
                                <FaCheck size={11} /> <span>{LocalizeText('modtools.tickets.issue.resolve.resolved')}</span>
                            </button>
                            <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--dark" onClick={() => closeIssue(CloseIssuesMessageComposer.RESOLUTION_USELESS)}>
                                <FaTrashAlt size={11} /> <span>{LocalizeText('modtools.tickets.issue.resolve.useless')}</span>
                            </button>
                            <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--danger" onClick={() => closeIssue(CloseIssuesMessageComposer.RESOLUTION_ABUSIVE)}>
                                <FaBan size={11} /> <span>{LocalizeText('modtools.tickets.issue.resolve.abusive')}</span>
                            </button>
                        </div>
                        <button type="button" className="nitro-mod-tools__pill" onClick={releaseIssue}>
                            <FaSignOutAlt size={12} /> <span>{LocalizeText('modtools.tickets.issue.release')}</span>
                        </button>
                    </div>
                </NitroCardContentView>
            </NitroCardView>
            {cfhChatlogOpen && <CfhChatlogView issueId={issueId} onCloseClick={() => setCfhChatlogOpen(false)} />}
        </>
    );
};
