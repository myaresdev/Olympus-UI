import { FC, FormEvent, useState } from 'react';
import { authenticateSetup, getSetupState, SetupApiError, type SetupState, type SetupTextKey, setupText } from '../../api/setup';

interface SetupAuthGateProps {
    auth: SetupState['auth'];
    reopened?: boolean;
    onUnlocked: (token: string) => void;
}

const FAILURE_KEYS: Record<string, SetupTextKey> = {
    invalid_password: 'setup.auth.failed.invalid_password',
    too_many_attempts: 'setup.auth.failed.too_many_attempts',
    unknown_ticket: 'setup.auth.failed.unknown_ticket',
    password_hash_unsupported: 'setup.auth.failed.password_hash_unsupported'
};

export const SetupAuthGate: FC<SetupAuthGateProps> = ({ auth, reopened = false, onUnlocked }) => {
    const [password, setPassword] = useState('');
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [useToken, setUseToken] = useState(false);
    const [token, setToken] = useState('');

    const canUsePassword = !!auth.account?.allowed;

    const submitPassword = async (event: FormEvent) => {
        event.preventDefault();
        setChecking(true);
        setError(null);

        try {
            const result = await authenticateSetup(password);

            onUnlocked(result.token);
        } catch (failure) {
            const code = failure instanceof SetupApiError ? failure.code : '';

            setError(FAILURE_KEYS[code] ? setupText(FAILURE_KEYS[code]) : setupText('setup.auth.failed.generic', { error: (failure as Error).message }));
            setChecking(false);
        }
    };

    const submitToken = async (event: FormEvent) => {
        event.preventDefault();
        setChecking(true);
        setError(null);

        try {
            const state = await getSetupState(token.trim());

            if (state.auth['token.accepted']) {
                onUnlocked(token.trim());
                return;
            }
            setError(setupText('setup.error.token'));
        } catch (failure) {
            setError(setupText('setup.auth.failed.generic', { error: (failure as Error).message }));
        }
        setChecking(false);
    };

    return (
        <>
            <p className="setup-eyebrow">{setupText('setup.auth.eyebrow')}</p>
            <h2 className="setup-heading">{setupText('setup.auth.title')}</h2>
            {canUsePassword && !useToken && (
                <form className="setup-form" onSubmit={(event) => void submitPassword(event)}>
                    <p className="setup-lead">
                        {setupText(reopened ? 'setup.auth.confirm.reopen' : 'setup.auth.confirm', { username: auth.account.username, rank: auth.account.rank })}
                    </p>
                    <div className="setup-field">
                        <label htmlFor="setup-password">{setupText('setup.auth.password')}</label>
                        <input
                            id="setup-password"
                            className="setup-input"
                            type="password"
                            autoComplete="current-password"
                            autoFocus
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </div>
                    {error && <div className="setup-alert setup-alert--error">{error}</div>}
                    <div className="setup-actions">
                        <button type="submit" className="setup-btn setup-btn--primary" disabled={checking || !password}>
                            {checking ? setupText('setup.auth.checking') : setupText('setup.auth.submit')}
                        </button>
                    </div>
                </form>
            )}
            {!canUsePassword && !useToken && (
                <div className="setup-alert setup-alert--warning">
                    {auth.account
                        ? setupText('setup.auth.rank.low', { username: auth.account.username, rank: auth.account.rank, min: auth['min.rank'] })
                        : setupText('setup.auth.no.account', { rank: auth['min.rank'] })}
                </div>
            )}
            {useToken && (
                <form className="setup-form" onSubmit={(event) => void submitToken(event)}>
                    <div className="setup-field">
                        <label htmlFor="setup-token">{setupText('setup.token.label')}</label>
                        <input
                            id="setup-token"
                            className="setup-input setup-input--mono"
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={token}
                            onChange={(event) => setToken(event.target.value)}
                        />
                        <span className="setup-hint">{setupText('setup.token.hint')}</span>
                    </div>
                    {error && <div className="setup-alert setup-alert--error">{error}</div>}
                    <div className="setup-actions">
                        <button type="submit" className="setup-btn setup-btn--primary" disabled={checking || !token.trim()}>
                            {checking ? setupText('setup.auth.checking') : setupText('setup.next')}
                        </button>
                    </div>
                </form>
            )}
            {!useToken && (
                <button
                    type="button"
                    className="setup-link"
                    onClick={() => {
                        setError(null);
                        setUseToken(true);
                    }}
                >
                    {setupText('setup.token.toggle')}
                </button>
            )}
        </>
    );
};
