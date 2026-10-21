import { FC, ReactNode } from 'react';
import { FaCheckCircle, FaTimesCircle } from 'react-icons/fa';
import { classNames } from '../../layout/classNames';

interface SetupStatusTileProps {
    icon: ReactNode;
    label: string;
    status: 'idle' | 'ok' | 'fail';
    text: string;
    action: string;
    disabled?: boolean;
    onAction: () => void;
}

/** A tile that reports the outcome of a probe and carries the button that runs it. */
export const SetupStatusTile: FC<SetupStatusTileProps> = ({ icon, label, status, text, action, disabled = false, onAction }) => (
    <div className={classNames('ui-tile setup-status', `setup-status--${status}`)}>
        <span className="ui-tile__meta">
            {icon} {label}
        </span>
        <span className="ui-tile__name setup-status__text">
            {status === 'ok' && <FaCheckCircle />}
            {status === 'fail' && <FaTimesCircle />}
            {text}
        </span>
        <button type="button" className="ui-pill ui-pill--sm" onClick={onAction} disabled={disabled}>
            {action}
        </button>
    </div>
);
