import { FC, useState } from 'react';
import { checkAssetsFolder, checkSiteFolder, type FolderCheck, probeUrl, type SetupState, setupText } from '../../api/setup';
import { SetupProbeRow } from './SetupProbeRow';

interface SetupAssetsStepProps {
    state: SetupState;
    token: string;
    assetsUrl: string;
    assetsDir: string;
    siteDir: string;
    onChange: (assetsUrl: string) => void;
    onDirChange: (assetsDir: string) => void;
    onSiteDirChange: (siteDir: string) => void;
    onTokenRefused: () => void;
}

type FolderResult = { ok: boolean; error: string } | null;

const FOLDER_ERRORS = ['folder_not_found', 'badge_folder_unusable'] as const;

const folderError = (code: string): string => {
    const known = FOLDER_ERRORS.find((error) => error === code);

    return known ? setupText(`setup.assets.dir.fail.${known}`) : setupText('setup.assets.dir.fail.generic', { status: code });
};

const siteFolderError = (code: string): string =>
    code === 'usercontent_unwritable' ? setupText('setup.site.dir.fail.usercontent_unwritable') : folderError(code);

export const SetupAssetsStep: FC<SetupAssetsStepProps> = ({
    state,
    token,
    assetsUrl,
    assetsDir,
    siteDir,
    onChange,
    onDirChange,
    onSiteDirChange,
    onTokenRefused
}) => {
    const [testing, setTesting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; status: string } | null>(null);
    const [checking, setChecking] = useState(false);
    const [folder, setFolder] = useState<FolderResult>(null);
    const [checkingSite, setCheckingSite] = useState(false);
    const [site, setSite] = useState<FolderResult>(null);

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

    const runCheck = async (
        check: (dir: string, token: string) => Promise<FolderCheck>,
        dir: string,
        setBusy: (busy: boolean) => void,
        setOutcome: (outcome: FolderResult) => void
    ) => {
        setBusy(true);
        setOutcome(null);

        try {
            const checked = await check(dir.trim(), token);

            setOutcome({ ok: checked.ok, error: checked.error ?? '' });
        } catch (error) {
            if ((error as { status?: number }).status === 403) onTokenRefused();
            setOutcome({ ok: false, error: (error as Error).message });
        } finally {
            setBusy(false);
        }
    };

    const hostedByEmulator = !!state.assets.dir;
    const asksSiteDir = !!state.site;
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
                        onAction={() => void runCheck(checkAssetsFolder, assetsDir, setChecking, setFolder)}
                    />
                )}
                {asksSiteDir && (
                    <SetupProbeRow
                        label={setupText('setup.site.dir.check')}
                        status={site === null ? 'idle' : site.ok ? 'ok' : 'fail'}
                        text={setupText(site === null ? 'setup.status.untested' : site.ok ? 'setup.site.dir.status.ok' : 'setup.assets.dir.status.fail')}
                        action={checkingSite ? setupText('setup.assets.testing') : setupText('setup.site.dir.test')}
                        disabled={checkingSite || !siteDir.trim()}
                        onAction={() => void runCheck(checkSiteFolder, siteDir, setCheckingSite, setSite)}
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
            {asksSiteDir && (
                <div className="setup-field">
                    <label htmlFor="setup-site-dir">{setupText('setup.site.dir.label')}</label>
                    <input
                        id="setup-site-dir"
                        className="setup-input setup-input--mono"
                        type="text"
                        spellCheck={false}
                        value={siteDir}
                        onChange={(event) => {
                            setSite(null);
                            onSiteDirChange(event.target.value);
                        }}
                    />
                    <span className="setup-hint">{setupText('setup.site.dir.hint')}</span>
                </div>
            )}
            {site?.ok === false && <div className="setup-alert setup-alert--error">{siteFolderError(site.error)}</div>}
        </>
    );
};
