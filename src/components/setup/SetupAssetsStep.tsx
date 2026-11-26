import { FC, useRef, useState } from 'react';
import { checkAssetsFolder, checkSiteFolder, type FolderCheck, probeUrl, type SetupState, setupText } from '../../api/setup';
import { type SetupCheck, SetupCheckedField } from './SetupCheckedField';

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

const FOLDER_ERRORS = ['folder_not_found', 'badge_folder_unusable'] as const;

const folderError = (code: string): string => {
    const known = FOLDER_ERRORS.find((error) => error === code);

    return known ? setupText(`setup.assets.dir.fail.${known}`) : setupText('setup.assets.dir.fail.generic', { status: code });
};

const siteFolderError = (code: string): string =>
    code === 'usercontent_unwritable' ? setupText('setup.site.dir.fail.usercontent_unwritable') : folderError(code);

const urlRefused = (status: string): SetupCheck => ({
    ok: false,
    text: setupText('setup.assets.status.fail'),
    error: setupText('setup.assets.test.fail', { status })
});

const folderOutcome = (ok: boolean, error: string): SetupCheck =>
    ok ? { ok: true, text: setupText('setup.assets.dir.status.ok') } : { ok: false, text: setupText('setup.assets.dir.status.fail'), error };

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
    const [result, setResult] = useState<SetupCheck>(null);
    const [checking, setChecking] = useState(false);
    const [folder, setFolder] = useState<SetupCheck>(null);
    const [checkingSite, setCheckingSite] = useState(false);
    const [site, setSite] = useState<SetupCheck>(null);
    // One counter per field: an answer is kept only if its field was not edited while it was on its way.
    const urlRequest = useRef(0);
    const folderRequest = useRef(0);
    const siteRequest = useRef(0);

    const runTest = async () => {
        urlRequest.current += 1;

        const current = urlRequest.current;

        setTesting(true);
        setResult(null);

        try {
            const probe = await probeUrl(`${assetsUrl.trim().replace(/\/+$/, '')}/gamedata/FurnitureData.json`, token);

            if (current !== urlRequest.current) return;

            setResult(probe.ok ? { ok: true, text: setupText('setup.assets.status.ok') } : urlRefused(probe.error ?? String(probe.status ?? '')));
        } catch (error) {
            if ((error as { status?: number }).status === 403) onTokenRefused();
            if (current === urlRequest.current) setResult(urlRefused((error as Error).message));
        } finally {
            if (current === urlRequest.current) setTesting(false);
        }
    };

    const runCheck = async (
        check: (dir: string, token: string) => Promise<FolderCheck>,
        dir: string,
        describe: (code: string) => string,
        request: { current: number },
        setBusy: (busy: boolean) => void,
        setOutcome: (outcome: SetupCheck) => void
    ) => {
        request.current += 1;

        const current = request.current;

        setBusy(true);
        setOutcome(null);

        try {
            const checked = await check(dir.trim(), token);

            if (current !== request.current) return;

            setOutcome(folderOutcome(checked.ok, describe(checked.error ?? '')));
        } catch (error) {
            if ((error as { status?: number }).status === 403) onTokenRefused();
            if (current === request.current) setOutcome(folderOutcome(false, describe((error as Error).message)));
        } finally {
            if (current === request.current) setBusy(false);
        }
    };

    const hostedByEmulator = !!state.assets.dir;
    const action = (busy: boolean) => setupText(busy ? 'setup.assets.testing' : 'setup.check');

    return (
        <>
            {hostedByEmulator && (
                <dl className="setup-facts">
                    <div className="setup-fact">
                        <dt>{setupText('setup.assets.source')}</dt>
                        <dd>
                            {setupText(state.assets.present ? 'setup.assets.source.emulator' : 'setup.assets.source.emulator.missing')}
                            <span className="setup-fact__sub">{state.assets.dir}</span>
                        </dd>
                    </div>
                </dl>
            )}
            {hostedByEmulator && !state.assets.present && (
                <div className="setup-alert setup-alert--warning">{setupText('setup.assets.missing', { dir: state.assets.dir })}</div>
            )}
            <SetupCheckedField
                id="setup-assets-url"
                label={setupText('setup.assets.label')}
                hint={setupText('setup.assets.hint')}
                value={assetsUrl}
                check={result}
                action={action(testing)}
                actionLabel={setupText('setup.assets.test')}
                busy={testing}
                onChange={(value) => {
                    urlRequest.current += 1;
                    setTesting(false);
                    setResult(null);
                    onChange(value);
                }}
                onCheck={() => void runTest()}
            />
            {!hostedByEmulator && (
                <SetupCheckedField
                    id="setup-assets-dir"
                    label={setupText('setup.assets.dir.label')}
                    hint={setupText('setup.assets.dir.hint')}
                    value={assetsDir}
                    check={folder}
                    action={action(checking)}
                    actionLabel={setupText('setup.assets.dir.test')}
                    busy={checking}
                    onChange={(value) => {
                        folderRequest.current += 1;
                        setChecking(false);
                        setFolder(null);
                        onDirChange(value);
                    }}
                    onCheck={() => void runCheck(checkAssetsFolder, assetsDir, folderError, folderRequest, setChecking, setFolder)}
                />
            )}
            {state.site && (
                <SetupCheckedField
                    id="setup-site-dir"
                    label={setupText('setup.site.dir.label')}
                    hint={setupText('setup.site.dir.hint')}
                    value={siteDir}
                    check={site}
                    action={action(checkingSite)}
                    actionLabel={setupText('setup.site.dir.test')}
                    busy={checkingSite}
                    onChange={(value) => {
                        siteRequest.current += 1;
                        setCheckingSite(false);
                        setSite(null);
                        onSiteDirChange(value);
                    }}
                    onCheck={() => void runCheck(checkSiteFolder, siteDir, siteFolderError, siteRequest, setCheckingSite, setSite)}
                />
            )}
        </>
    );
};
