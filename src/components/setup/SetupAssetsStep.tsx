import { FC, useState } from 'react';
import { probeUrl, type SetupState, setupText } from '../../api/setup';

interface SetupAssetsStepProps {
    state: SetupState;
    token: string;
    assetsUrl: string;
    onChange: (assetsUrl: string) => void;
    onTokenRefused: () => void;
}

export const SetupAssetsStep: FC<SetupAssetsStepProps> = ({ state, token, assetsUrl, onChange, onTokenRefused }) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; status: string } | null>(null);

    const runTest = async () => {
        setTesting(true);
        setResult(null);

        try {
            const probe = await probeUrl(`${assetsUrl.trim().replace(/\/+$/, '')}/gamedata/FurnitureData.json`, token);

            setResult({ ok: probe.ok, status: probe.error ?? String(probe.status ?? '') });
        } catch (error) {
            if ((error as { status?: number }).status === 403) onTokenRefused();
            setResult({ ok: false, status: (error as Error).message });
        } finally {
            setTesting(false);
        }
    };

    return (
        <>
            {state.assets.dir && (
                <div className={state.assets.present ? 'ui-alert ui-alert--success' : 'ui-alert ui-alert--error'}>
                    {setupText(state.assets.present ? 'setup.assets.present' : 'setup.assets.missing', { dir: state.assets.dir })}
                </div>
            )}
            <div className="ui-field">
                <label className="ui-field__label" htmlFor="setup-assets-url">
                    {setupText('setup.assets.label')}
                </label>
                <input
                    id="setup-assets-url"
                    className="ui-input"
                    type="text"
                    spellCheck={false}
                    value={assetsUrl}
                    onChange={(event) => {
                        setResult(null);
                        onChange(event.target.value);
                    }}
                />
                <span className="ui-note">{setupText('setup.assets.hint')}</span>
            </div>
            <div className="ui-actions">
                <button type="button" className="ui-pill ui-pill--sm" onClick={() => void runTest()} disabled={testing || !assetsUrl.trim()}>
                    {testing ? setupText('setup.assets.testing') : setupText('setup.assets.test')}
                </button>
            </div>
            {result?.ok === true && <div className="ui-alert ui-alert--success">{setupText('setup.assets.test.ok')}</div>}
            {result?.ok === false && <div className="ui-alert ui-alert--error">{setupText('setup.assets.test.fail', { status: result.status })}</div>}
        </>
    );
};
