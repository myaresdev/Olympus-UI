import { FC, useState } from 'react';
import { FaExclamationTriangle, FaImages, FaSearch } from 'react-icons/fa';
import { probeUrl, type SetupState, setupText } from '../../api/setup';
import { SetupStatusTile } from './SetupStatusTile';

interface SetupAssetsStepProps {
    state: SetupState;
    token: string;
    assetsUrl: string;
    onChange: (assetsUrl: string) => void;
    onTokenRefused: () => void;
}

const hostOf = (url: string): string => {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
};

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
            <div className="ui-tile-grid ui-tile-grid--2">
                <div className="ui-tile">
                    <span className="ui-tile__meta">
                        <FaImages /> {setupText('setup.assets.source')}
                    </span>
                    <span className="ui-tile__name">{source}</span>
                    <span className="ui-tile__meta setup-tile__path">
                        {hostedByEmulator ? state.assets.dir : hostOf(assetsUrl.trim() || state.discovered['assets.url'])}
                    </span>
                </div>
                <SetupStatusTile
                    icon={<FaSearch />}
                    label={setupText('setup.assets.check')}
                    status={result === null ? 'idle' : result.ok ? 'ok' : 'fail'}
                    text={setupText(result === null ? 'setup.status.untested' : result.ok ? 'setup.assets.status.ok' : 'setup.assets.status.fail')}
                    action={testing ? setupText('setup.assets.testing') : setupText('setup.assets.test')}
                    disabled={testing || !assetsUrl.trim()}
                    onAction={() => void runTest()}
                />
            </div>
            {hostedByEmulator && !state.assets.present && (
                <div className="ui-alert ui-alert--warning">
                    <FaExclamationTriangle />
                    <span>{setupText('setup.assets.missing', { dir: state.assets.dir })}</span>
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
            {result?.ok === false && (
                <div className="ui-alert ui-alert--error">
                    <FaExclamationTriangle />
                    <span>{setupText('setup.assets.test.fail', { status: result.status })}</span>
                </div>
            )}
        </>
    );
};
