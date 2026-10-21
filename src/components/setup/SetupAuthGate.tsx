import { FC, FormEvent, useState } from 'react';
import { authenticateSetup, getSetupState, SetupApiError, type SetupState, type SetupTextKey, setupText } from '../../api/setup';

interface SetupAuthGateProps {
    auth: SetupState['auth'];
    onUnlocked: (token: string) => void;
}

const FAILURE_KEYS: Record<string, SetupTextKey> = {
    invalid_password: 'setup.auth.failed.invalid_password',
    too_many_attempts: 'setup.auth.failed.too_many_attempts',
    unknown_ticket: 'setup.auth.failed.unknown_ticket',
    password_hash_unsupported: 'setup.auth.failed.password_hash_unsupported'
};

export const SetupAuthGate: FC<SetupAuthGateProps> = ({ auth, onUnlocked }) => {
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
            <header className="setup-pane__head">
                <p className="ui-eyebrow">{setupText('setup.auth.eyebrow')}</p>
                <h2 className="ui-pane__title">{setupText('setup.auth.title')}</h2>
            </header>
            {canUsePassword && !useToken && (
                <form className="setup-form" onSubmit={(event) => void submitPassword(event)}>
                    <p className="ui-note">{setupText('setup.auth.confirm', { username: auth.account.username, rank: auth.account.rank })}</p>
                    <div className="ui-field">
                        <label className="ui-field__label" htmlFor="setup-password">
                            {setupText('setup.auth.password')}
                        </label>
                        <input
                            id="setup-password"
                            className="ui-input"
                            type="password"
                            autoComplete="current-password"
                            autoFocus
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                        />
                    </div>
                    {error && <div className="ui-alert ui-alert--error">{error}</div>}
                    <div className="ui-actions">
                        <button type="submit" className="ui-pill ui-pill--accent" disabled={checking || !password}>
                            {checking ? setupText('setup.auth.checking') : setupText('setup.auth.submit')}
                        </button>
                    </div>
                </form>
            )}
            {!canUsePassword && !useToken && (
                <div className="ui-alert ui-alert--error">
                    {auth.account
                        ? setupText('setup.auth.rank.low', { username: auth.account.username, rank: auth.account.rank, min: auth['min.rank'] })
                        : setupText('setup.auth.no.account', { rank: auth['min.rank'] })}
                </div>
            )}
            {useToken && (
                <form className="setup-form" onSubmit={(event) => void submitToken(event)}>
                    <div className="ui-field">
                        <label className="ui-field__label" htmlFor="setup-token">
                            {setupText('setup.token.label')}
                        </label>
                        <input
                            id="setup-token"
                            className="ui-input"
                            type="password"
                            autoComplete="off"
                            autoFocus
                            value={token}
                            onChange={(event) => setToken(event.target.value)}
                        />
                        <span className="ui-note">{setupText('setup.token.hint')}</span>
                    </div>
                    {error && <div className="ui-alert ui-alert--error">{error}</div>}
                    <div className="ui-actions">
                        <button type="submit" className="ui-pill ui-pill--accent" disabled={checking || !token.trim()}>
                            {checking ? setupText('setup.auth.checking') : setupText('setup.next')}
                        </button>
                    </div>
                </form>
            )}
            {!useToken && (
                <button
                    type="button"
                    className="ui-link"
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
