import { FC } from 'react';
import { FaCheck } from 'react-icons/fa';
import { getMessageStatusPresentation } from './messenger-thread/messageStatus.helpers';

export const MessengerMessageStatusView: FC<{ status: number; className?: string }> = ({ status, className = '' }) =>
{
    const { name, isRead } = getMessageStatusPresentation(status);

    return (
        <span className={`messenger-message-status ${ name } ${ className }`.trim()} aria-label={name} title={name}>
            <FaCheck className="messenger-status-check first" aria-hidden="true" />
            {name !== 'sent' && <FaCheck className={`messenger-status-check second${ isRead ? ' read' : '' }`} aria-hidden="true" />}
        </span>
    );
};
