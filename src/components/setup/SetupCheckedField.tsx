import { FC } from 'react';
import { classNames } from '../../layout/classNames';

export type SetupCheck = { ok: boolean; text: string; error?: string } | null;

interface SetupCheckedFieldProps {
    id: string;
    label: string;
    hint: string;
    value: string;
    check: SetupCheck;
    action: string;
    /** Accessible name of the button when its visible text is shared by several fields. */
    actionLabel?: string;
    busy: boolean;
    onChange: (value: string) => void;
    onCheck: () => void;
}

/** A field whose value can be checked: the outcome sits next to the label and a refusal takes the place of the hint, so the step keeps its height. */
export const SetupCheckedField: FC<SetupCheckedFieldProps> = ({ id, label, hint, value, check, action, actionLabel, busy, onChange, onCheck }) => (
    <div className="setup-field">
        <div className="setup-field__head">
            <label htmlFor={id}>{label}</label>
            {check && (
                <span className={classNames('setup-probe', check.ok ? 'setup-probe--ok' : 'setup-probe--fail')}>
                    <span className="setup-probe__dot" aria-hidden="true" />
                    {check.text}
                </span>
            )}
            <button type="button" className="setup-btn setup-btn--ghost setup-btn--xs" aria-label={actionLabel} onClick={onCheck} disabled={busy || !value.trim()}>
                {action}
            </button>
        </div>
        <input id={id} className="setup-input setup-input--mono" type="text" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />
        {check?.ok === false && check.error ? (
            <span className="setup-hint setup-hint--error" role="alert">
                {check.error}
            </span>
        ) : (
            <span className="setup-hint">{hint}</span>
        )}
    </div>
);
