import { FC } from 'react';
import { classNames } from '../../layout/classNames';

interface SetupProbeRowProps {
    label: string;
    status: 'idle' | 'ok' | 'fail';
    text: string;
    action: string;
    disabled?: boolean;
    onAction: () => void;
}

/** A facts row that reports the outcome of a probe and carries the button that runs it. */
export const SetupProbeRow: FC<SetupProbeRowProps> = ({ label, status, text, action, disabled = false, onAction }) => (
    <div className="setup-fact">
        <dt>{label}</dt>
        <dd className={classNames('setup-probe', `setup-probe--${status}`)}>
            <span className="setup-probe__dot" aria-hidden="true" />
            {text}
        </dd>
        <button type="button" className="setup-btn setup-btn--ghost setup-btn--sm" onClick={onAction} disabled={disabled}>
            {action}
        </button>
    </div>
);
