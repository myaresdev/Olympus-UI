import { FC, useState } from 'react';
import { checkAssetsFolder, probeUrl, type SetupState, setupText } from '../../api/setup';
import { SetupProbeRow } from './SetupProbeRow';

interface SetupAssetsStepProps {
    state: SetupState;
    token: string;
    assetsUrl: string;
    assetsDir: string;
    onChange: (assetsUrl: string) => void;
    onDirChange: (assetsDir: string) => void;
    onTokenRefused: () => void;
}

const FOLDER_ERRORS = ['folder_not_found', 'badge_folder_unusable'] as const;

const folderError = (code: string): string => {
    const known = FOLDER_ERRORS.find((error) => error === code);

    return known ? setupText(`setup.assets.dir.fail.${known}`) : setupText('setup.assets.dir.fail.generic', { status: code });
};

export const SetupAssetsStep: FC<SetupAssetsStepProps> = ({ state, token, assetsUrl, assetsDir, onChange, onDirChange, onTokenRefused }) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; status: string } | null>(null);
    const [checking, setChecking] = useState(false);
    const [folder, setFolder] = useState<{ ok: boolean; error: string } | null>(null);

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

    const runFolderCheck = async () => {
        setChecking(true);
        setFolder(null);

        try {
            const check = await checkAssetsFolder(assetsDir.trim(), token);

            setFolder({ ok: check.ok, error: check.error ?? '' });
        } catch (error) {
            if ((error as { status?: number }).status === 403) onTokenRefused();
            setFolder({ ok: false, error: (error as Error).message });
        } finally {
            setChecking(false);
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
                {!hostedByEmulator && (
                    <SetupProbeRow
                        label={setupText('setup.assets.dir.check')}
                        status={folder === null ? 'idle' : folder.ok ? 'ok' : 'fail'}
                        text={setupText(folder === null ? 'setup.status.untested' : folder.ok ? 'setup.assets.dir.status.ok' : 'setup.assets.dir.status.fail')}
                        action={checking ? setupText('setup.assets.testing') : setupText('setup.assets.dir.test')}
                        disabled={checking || !assetsDir.trim()}
                        onAction={() => void runFolderCheck()}
                    />
                )}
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
            {!hostedByEmulator && (
                <div className="setup-field">
                    <label htmlFor="setup-assets-dir">{setupText('setup.assets.dir.label')}</label>
                    <input
                        id="setup-assets-dir"
                        className="setup-input setup-input--mono"
                        type="text"
                        spellCheck={false}
                        value={assetsDir}
                        onChange={(event) => {
                            setFolder(null);
                            onDirChange(event.target.value);
                        }}
                    />
                    <span className="setup-hint">{setupText('setup.assets.dir.hint')}</span>
                </div>
            )}
            {folder?.ok === false && <div className="setup-alert setup-alert--error">{folderError(folder.error)}</div>}
        </>
    );
};
