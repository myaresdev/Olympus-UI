import { FC, useState } from 'react';
import { probeUrl, type SetupState, setupText } from '../../api/setup';
import { SetupProbeRow } from './SetupProbeRow';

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

    const hostedByEmulator = !!state.assets.dir;
    const source = hostedByEmulator
        ? setupText(state.assets.present ? 'setup.assets.source.emulator' : 'setup.assets.source.emulator.missing')
        : setupText('setup.assets.source.site');

    return (
        <>
            <dl className="setup-facts">
                <div className="setup-fact">
                    <dt>{setupText('setup.assets.source')}</dt>
                    <dd>
                        {source}
                        {hostedByEmulator && <span className="setup-fact__sub">{state.assets.dir}</span>}
                    </dd>
                </div>
                <SetupProbeRow
                    label={setupText('setup.assets.check')}
                    status={result === null ? 'idle' : result.ok ? 'ok' : 'fail'}
                    text={setupText(result === null ? 'setup.status.untested' : result.ok ? 'setup.assets.status.ok' : 'setup.assets.status.fail')}
                    action={testing ? setupText('setup.assets.testing') : setupText('setup.assets.test')}
                    disabled={testing || !assetsUrl.trim()}
                    onAction={() => void runTest()}
                />
            </dl>
            {hostedByEmulator && !state.assets.present && (
                <div className="setup-alert setup-alert--warning">{setupText('setup.assets.missing', { dir: state.assets.dir })}</div>
            )}
            <div className="setup-field">
                <label htmlFor="setup-assets-url">{setupText('setup.assets.label')}</label>
                <input
                    id="setup-assets-url"
                    className="setup-input setup-input--mono"
                    type="text"
                    spellCheck={false}
                    value={assetsUrl}
                    onChange={(event) => {
                        setResult(null);
                        onChange(event.target.value);
                    }}
                />
                <span className="setup-hint">{setupText('setup.assets.hint')}</span>
            </div>
            {result?.ok === false && <div className="setup-alert setup-alert--error">{setupText('setup.assets.test.fail', { status: result.status })}</div>}
        </>
    );
};
