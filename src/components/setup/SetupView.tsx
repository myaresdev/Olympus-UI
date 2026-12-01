import { FC, useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaArrowRight, FaCheck } from 'react-icons/fa';
import {
    applyOverridesToConfiguration,
    buildSetupConfig,
    completeConfig,
    currentAnswers,
    defaultAnswers,
    getProposedConfig,
    getSetupState,
    reachedEmulatorBase,
    type SetupAnswers,
    SetupApiError,
    type SetupState,
    saveSetup,
    setupSaveFailure,
    setupText,
    siteDirAfterAssetsDir
} from '../../api/setup';
import { classNames } from '../../layout/classNames';
import { LoadingScene } from '../loading/LoadingScene';
import { SetupAssetsStep } from './SetupAssetsStep';
import { SetupAuthGate } from './SetupAuthGate';
import { SetupEmulatorStep } from './SetupEmulatorStep';
import { SetupHotelStep } from './SetupHotelStep';

const STEPS = ['emulator', 'assets', 'hotel', 'summary'] as const;

type Step = (typeof STEPS)[number];

const pad = (index: number) => String(index).padStart(2, '0');

const detectedAnswers = (state: SetupState, reopened: boolean): SetupAnswers => {
    const detected = defaultAnswers(state, reachedEmulatorBase());

    return reopened ? currentAnswers(detected) : detected;
};

const downloadJson = (name: string, content: Record<string, unknown>) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 4)], { type: 'application/json' }));
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
};

interface SetupViewProps {
    /** Opened from Settings while the hotel runs: starts from the live values and can be left without saving. */
    reopened?: boolean;
    onClose?: () => void;
}

export const SetupView: FC<SetupViewProps> = ({ reopened = false, onClose }) => {
    const [state, setState] = useState<SetupState | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [step, setStep] = useState<Step>('emulator');
    const [token, setToken] = useState('');
    const [tokenRefused, setTokenRefused] = useState(false);
    const [answers, setAnswers] = useState<SetupAnswers>({ socketUrl: '', assetsUrl: '', assetsDir: '', siteDir: '', ipHeader: '', hotelName: '' });
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    useEffect(() => {
        getSetupState()
            .then((loaded) => {
                setState(loaded);
                setAnswers(detectedAnswers(loaded, reopened));
            })
            .catch((error: Error) => setLoadError(error.message));
    }, [reopened]);

    const overrides = useMemo(() => (state ? buildSetupConfig(state, answers, reachedEmulatorBase()) : { renderer: {}, ui: {} }), [state, answers]);
    const detected = useMemo(() => (state ? detectedAnswers(state, reopened) : null), [state, reopened]);
    const stepIndex = STEPS.indexOf(step);
    const locked = !!state && state.auth.required && !token;
    const progress = locked || !state ? 0 : ((stepIndex + 1) / STEPS.length) * 100;

    const save = async () => {
        setSaving(true);
        setSaveError(null);

        try {
            await saveSetup(overrides, token);

            if (!reopened) {
                window.location.reload();
                return;
            }
            applyOverridesToConfiguration(overrides);
            setSaving(false);
            setSaved(true);
        } catch (error) {
            if (error instanceof SetupApiError && error.status === 403) setTokenRefused(true);
            setSaveError((error as Error).message);
            setSaving(false);
        }
    };

    const download = async () => {
        setSaveError(null);

        try {
            const [renderer, ui] = await Promise.all([getProposedConfig('renderer-config.json'), getProposedConfig('ui-config.json')]);

            downloadJson('renderer-config.json', completeConfig(renderer, overrides.renderer));
            downloadJson('ui-config.json', completeConfig(ui, overrides.ui));
        } catch (error) {
            setSaveError((error as Error).message);
        }
    };

    const renderStep = () => {
        if (!state || !detected) return null;

        switch (step) {
            case 'emulator':
                return (
                    <SetupEmulatorStep
                        state={state}
                        socketUrl={answers.socketUrl}
                        ipHeader={answers.ipHeader}
                        onChange={(socketUrl) => setAnswers({ ...answers, socketUrl })}
                        onIpHeaderChange={(ipHeader) => setAnswers({ ...answers, ipHeader })}
                    />
                );
            case 'assets':
                return (
                    <SetupAssetsStep
                        state={state}
                        token={token}
                        assetsUrl={answers.assetsUrl}
                        assetsDir={answers.assetsDir}
                        siteDir={answers.siteDir}
                        onChange={(assetsUrl) => setAnswers({ ...answers, assetsUrl })}
                        onDirChange={(assetsDir) => setAnswers({ ...answers, assetsDir, siteDir: siteDirAfterAssetsDir(answers, assetsDir) })}
                        onSiteDirChange={(siteDir) => setAnswers({ ...answers, siteDir })}
                        onTokenRefused={() => setTokenRefused(true)}
                    />
                );
            case 'hotel':
                return <SetupHotelStep hotelName={answers.hotelName} onChange={(hotelName) => setAnswers({ ...answers, hotelName })} />;
            case 'summary': {
                const socketUrl = answers.socketUrl.trim() || detected.socketUrl;
                const assetsUrl = answers.assetsUrl.trim() || detected.assetsUrl;
                const assetsDir = state.assets.dir ? '' : answers.assetsDir.trim();
                const siteDir = state.site ? answers.siteDir.trim() : '';
                const ipHeader = answers.ipHeader.trim();
                const publicUrl = overrides.proxy?.['public.url'];
                const hotelName = answers.hotelName.trim();
                const badge = (changed: boolean) => (
                    <span className={classNames('setup-badge', changed && 'setup-badge--accent')}>
                        {setupText(changed ? 'setup.summary.changed' : 'setup.summary.detected')}
                    </span>
                );

                return (
                    <>
                        <dl className="setup-facts">
                            <div className="setup-fact">
                                <dt>{setupText('setup.step.emulator')}</dt>
                                <dd className="setup-mono">{socketUrl}</dd>
                                {badge(socketUrl !== detected.socketUrl)}
                            </div>
                            <div className="setup-fact">
                                <dt>{setupText('setup.step.assets')}</dt>
                                <dd className="setup-mono">{assetsUrl}</dd>
                                {badge(assetsUrl !== detected.assetsUrl)}
                            </div>
                            {assetsDir && (
                                <div className="setup-fact">
                                    <dt>{setupText('setup.summary.assets.dir')}</dt>
                                    <dd className="setup-mono">{assetsDir}</dd>
                                    {badge(assetsDir !== detected.assetsDir)}
                                </div>
                            )}
                            {siteDir && (
                                <div className="setup-fact">
                                    <dt>{setupText('setup.summary.site.dir')}</dt>
                                    <dd className="setup-mono">{siteDir}</dd>
                                    {badge(siteDir !== detected.siteDir)}
                                </div>
                            )}
                            {state.proxy && (
                                <div className="setup-fact">
                                    <dt>{setupText('setup.summary.proxy.ip')}</dt>
                                    <dd>{ipHeader || setupText('setup.proxy.ip.direct')}</dd>
                                    {badge(ipHeader !== state.proxy['ip.header'])}
                                </div>
                            )}
                            {publicUrl && (
                                <div className="setup-fact">
                                    <dt>{setupText('setup.summary.public.url')}</dt>
                                    <dd className="setup-mono">{publicUrl}</dd>
                                    {badge(true)}
                                </div>
                            )}
                            <div className="setup-fact">
                                <dt>{setupText('setup.step.hotel')}</dt>
                                <dd>{hotelName || <em>{setupText('setup.summary.unchanged')}</em>}</dd>
                                {badge(hotelName !== detected.hotelName)}
                            </div>
                            <div className="setup-fact">
                                <dt>{setupText('setup.summary.target')}</dt>
                                <dd className="setup-mono">{state.ui['configuration.dir']}</dd>
                            </div>
                        </dl>
                        {!state.writable && <div className="setup-alert setup-alert--warning">{setupText('setup.summary.readonly')}</div>}
                        {saved && <div className="setup-alert setup-alert--ok">{setupText('setup.reopen.saved')}</div>}
                        {saveError && (
                            <div className="setup-alert setup-alert--error">{tokenRefused ? setupText('setup.error.token') : setupSaveFailure(saveError)}</div>
                        )}
                    </>
                );
            }
        }
    };

    return (
        <div className={classNames('setup-page', reopened && 'setup-page--reopened')}>
            <aside className="setup-side">
                <div className="setup-side__scene nitro-loading" aria-hidden="true">
                    <LoadingScene />
                </div>
                <div className="setup-side__inner">
                    <header className="setup-side__brand">
                        <span className="setup-wordmark">Olympus</span>
                        <span className="setup-wordmark__sub">{setupText(reopened ? 'setup.side.sub.reopen' : 'setup.side.sub')}</span>
                    </header>
                    <div className="setup-side__body">
                        <h1 className="setup-side__title">{setupText(reopened ? 'setup.title.reopen' : 'setup.title')}</h1>
                        <p className="setup-side__lead">{setupText(reopened ? 'setup.intro.reopen' : 'setup.intro')}</p>
                        <ol className={classNames('setup-stepper', locked && 'is-locked')}>
                            {STEPS.map((name, index) => {
                                const done = !locked && index < stepIndex;
                                const active = !locked && index === stepIndex;

                                return (
                                    <li key={name} className={classNames('setup-stepper__item', active && 'is-active', done && 'is-done')}>
                                        <button type="button" className="setup-stepper__button" onClick={() => setStep(name)} disabled={locked || saving}>
                                            <span className="setup-stepper__index">{done ? <FaCheck /> : pad(index + 1)}</span>
                                            <span className="setup-stepper__copy">
                                                <span className="setup-stepper__label">{setupText(`setup.step.${name}`)}</span>
                                                <span className="setup-stepper__hint">{setupText(`setup.${name}.headline`)}</span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                        {onClose && (
                            <button type="button" className="setup-link setup-side__close" onClick={onClose} disabled={saving}>
                                <FaArrowLeft /> {setupText('setup.reopen.close')}
                            </button>
                        )}
                    </div>
                    {state && (
                        <footer className="setup-side__meta">
                            <span>{state.emulator.version}</span>
                            <span>{setupText('setup.tile.ws.port', { port: state.emulator['ws.port'] })}</span>
                        </footer>
                    )}
                </div>
            </aside>
            <main className="setup-main">
                <div className="setup-progress" aria-hidden="true">
                    <span style={{ width: `${progress}%` }} />
                </div>
                <div className="setup-main__scroll">
                    <section className="setup-content" key={locked ? 'auth' : step}>
                        {loadError && <div className="setup-alert setup-alert--error">{setupText('setup.error.load', { error: loadError })}</div>}
                        {!state && !loadError && <p className="setup-lead">…</p>}
                        {state && locked && <SetupAuthGate auth={state.auth} reopened={reopened} onUnlocked={setToken} />}
                        {state && !locked && (
                            <>
                                <p className="setup-eyebrow">{setupText('setup.progress', { step: pad(stepIndex + 1), total: pad(STEPS.length) })}</p>
                                <h2 className="setup-heading">{setupText(`setup.${step}.headline`)}</h2>
                                {tokenRefused && (
                                    <div className="setup-alert setup-alert--error">
                                        {setupText('setup.error.token')}{' '}
                                        <button type="button" className="setup-link" onClick={() => setToken('')}>
                                            {setupText('setup.back')}
                                        </button>
                                    </div>
                                )}
                                {renderStep()}
                            </>
                        )}
                    </section>
                </div>
                {state && (!locked || onClose) && (
                    <footer className="setup-footer">
                        {!locked && stepIndex > 0 && !saved ? (
                            <button type="button" className="setup-btn setup-btn--ghost" onClick={() => setStep(STEPS[stepIndex - 1])} disabled={saving}>
                                <FaArrowLeft /> {setupText('setup.back')}
                            </button>
                        ) : onClose && !saved ? (
                            <button type="button" className="setup-btn setup-btn--ghost" onClick={onClose} disabled={saving}>
                                {setupText('setup.reopen.cancel')}
                            </button>
                        ) : (
                            <span />
                        )}
                        {!locked && step !== 'summary' && (
                            <button type="button" className="setup-btn setup-btn--primary" onClick={() => setStep(STEPS[stepIndex + 1])}>
                                {setupText('setup.next')} <FaArrowRight />
                            </button>
                        )}
                        {!locked && step === 'summary' && state.writable && !saved && (
                            <button type="button" className="setup-btn setup-btn--primary" onClick={() => void save()} disabled={saving}>
                                {saving ? setupText('setup.saving') : setupText('setup.save')} <FaCheck />
                            </button>
                        )}
                        {saved && onClose && (
                            <button type="button" className="setup-btn setup-btn--primary" onClick={onClose}>
                                {setupText('setup.reopen.close')} <FaCheck />
                            </button>
                        )}
                        {!locked && step === 'summary' && !state.writable && (
                            <button type="button" className="setup-btn setup-btn--primary" onClick={() => void download()}>
                                {setupText('setup.summary.download')}
                            </button>
                        )}
                    </footer>
                )}
            </main>
        </div>
    );
};
