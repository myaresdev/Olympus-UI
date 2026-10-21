import { GetConfiguration } from '@olympus/renderer';
import { FC, ReactNode, useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaArrowRight, FaCheck, FaClipboardCheck, FaDownload, FaExclamationTriangle, FaHotel, FaImages, FaLock, FaServer } from 'react-icons/fa';
import { GetConfigurationValue } from '../../api';
import {
    buildSetupConfig,
    completeConfig,
    defaultAnswers,
    getProposedConfig,
    getSetupState,
    type SetupAnswers,
    SetupApiError,
    type SetupState,
    saveSetup,
    setupText
} from '../../api/setup';
import { classNames } from '../../layout/classNames';
import { LoginBackdrop, type LoginBackdropImages } from '../login/components/LoginBackdrop';
import { SetupAssetsStep } from './SetupAssetsStep';
import { SetupAuthGate } from './SetupAuthGate';
import { SetupEmulatorStep } from './SetupEmulatorStep';
import { SetupHotelStep } from './SetupHotelStep';

const STEPS = ['emulator', 'assets', 'hotel', 'summary'] as const;

type Step = (typeof STEPS)[number];

const STEP_ICONS: Record<Step, ReactNode> = {
    emulator: <FaServer />,
    assets: <FaImages />,
    hotel: <FaHotel />,
    summary: <FaClipboardCheck />
};

const downloadJson = (name: string, content: Record<string, unknown>) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 4)], { type: 'application/json' }));
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
};

// Same reception artwork the login page draws, read from `loginview.images` of
// the proposed ui-config: the layers hide themselves if the asset URL is wrong.
const loginBackdrop = (): LoginBackdropImages & { colour: string } => {
    const images = (GetConfigurationValue<Record<string, unknown>>('loginview', {})?.['images'] as Record<string, string>) ?? {};
    const resolve = (key: string) => {
        const value = images[key];

        if (!value) return '';

        try {
            return GetConfiguration().interpolate(value) || value;
        } catch {
            return value;
        }
    };

    return {
        colour: images['background.colour'] || '#6eadc8',
        background: resolve('background'),
        sun: resolve('sun'),
        drape: resolve('drape'),
        left: resolve('left'),
        rightRepeat: resolve('right.repeat'),
        right: resolve('right')
    };
};

const SummaryTile: FC<{ icon: ReactNode; label: string; value: ReactNode; changed: boolean }> = ({ icon, label, value, changed }) => (
    <div className={classNames('ui-tile setup-summary-tile', changed && 'is-active')}>
        <span className="ui-tile__meta">
            {icon} {label}
        </span>
        <span className="ui-tile__name setup-summary-tile__value">{value}</span>
        <span className="ui-tag">{setupText(changed ? 'setup.summary.changed' : 'setup.summary.detected')}</span>
    </div>
);

export const SetupView: FC = () => {
    const [state, setState] = useState<SetupState | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [step, setStep] = useState<Step>('emulator');
    const [token, setToken] = useState('');
    const [tokenRefused, setTokenRefused] = useState(false);
    const [answers, setAnswers] = useState<SetupAnswers>({ socketUrl: '', assetsUrl: '', hotelName: '' });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const backdrop = useMemo(loginBackdrop, []);

    useEffect(() => {
        getSetupState()
            .then((loaded) => {
                setState(loaded);
                setAnswers(defaultAnswers(loaded));
            })
            .catch((error: Error) => setLoadError(error.message));
    }, []);

    const overrides = useMemo(() => (state ? buildSetupConfig(state, answers) : { renderer: {}, ui: {} }), [state, answers]);
    const detected = useMemo(() => (state ? defaultAnswers(state) : null), [state]);
    const stepIndex = STEPS.indexOf(step);
    const locked = !!state && state.auth.required && !token;
    const progress = locked || !state ? 0 : ((stepIndex + 1) / STEPS.length) * 100;

    const save = async () => {
        setSaving(true);
        setSaveError(null);

        try {
            await saveSetup(overrides, token);
            window.location.reload();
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
                return <SetupEmulatorStep state={state} socketUrl={answers.socketUrl} onChange={(socketUrl) => setAnswers({ ...answers, socketUrl })} />;
            case 'assets':
                return (
                    <SetupAssetsStep
                        state={state}
                        token={token}
                        assetsUrl={answers.assetsUrl}
                        onChange={(assetsUrl) => setAnswers({ ...answers, assetsUrl })}
                        onTokenRefused={() => setTokenRefused(true)}
                    />
                );
            case 'hotel':
                return <SetupHotelStep hotelName={answers.hotelName} onChange={(hotelName) => setAnswers({ ...answers, hotelName })} />;
            case 'summary': {
                const socketUrl = answers.socketUrl.trim() || detected.socketUrl;
                const assetsUrl = answers.assetsUrl.trim() || detected.assetsUrl;
                const hotelName = answers.hotelName.trim();

                return (
                    <>
                        <div className="ui-tile-grid ui-tile-grid--3">
                            <SummaryTile
                                icon={STEP_ICONS.emulator}
                                label={setupText('setup.step.emulator')}
                                value={socketUrl}
                                changed={socketUrl !== detected.socketUrl}
                            />
                            <SummaryTile
                                icon={STEP_ICONS.assets}
                                label={setupText('setup.step.assets')}
                                value={assetsUrl}
                                changed={assetsUrl !== detected.assetsUrl}
                            />
                            <SummaryTile
                                icon={STEP_ICONS.hotel}
                                label={setupText('setup.step.hotel')}
                                value={hotelName || <em>{setupText('setup.summary.unchanged')}</em>}
                                changed={!!hotelName}
                            />
                        </div>
                        <p className="ui-note">
                            {setupText('setup.summary.intro')} <code>{state.ui['configuration.dir']}</code>
                        </p>
                        {!state.writable && (
                            <div className="ui-alert ui-alert--warning">
                                <FaExclamationTriangle />
                                <span>{setupText('setup.summary.readonly')}</span>
                            </div>
                        )}
                        {saveError && (
                            <div className="ui-alert ui-alert--error">
                                <FaExclamationTriangle />
                                <span>{setupText(tokenRefused ? 'setup.error.token' : 'setup.error.save', { error: saveError })}</span>
                            </div>
                        )}
                    </>
                );
            }
        }
    };

    const subtitle = !state
        ? ''
        : locked
          ? setupText('setup.auth.title')
          : `${setupText('setup.progress', { step: stepIndex + 1, total: STEPS.length })} · ${setupText(`setup.step.${step}`)}`;

    return (
        <div className="olympus-setup-view" style={{ background: backdrop.colour }}>
            <LoginBackdrop {...backdrop} />
            <div className="nitro-card-shell ui-flat ui-flat--brand setup-window">
                <div className="nitro-card-header-shell">
                    <div className="ui-brand">
                        <div className="ui-brand__icon setup-brand__icon">{locked ? <FaLock /> : STEP_ICONS[step]}</div>
                        <div className="ui-brand__copy">
                            <span className="ui-brand__title">{setupText('setup.title')}</span>
                            <span className="ui-brand__subtitle">{subtitle}</span>
                        </div>
                    </div>
                </div>
                <div className="setup-progress" aria-hidden="true">
                    <span style={{ width: `${progress}%` }} />
                </div>
                {state && !locked && (
                    <div className="setup-steps">
                        {STEPS.map((name, index) => {
                            const done = index < stepIndex;

                            return (
                                <button
                                    key={name}
                                    type="button"
                                    className={classNames('ui-pill setup-step', index === stepIndex && 'is-active', done && 'is-done')}
                                    onClick={() => setStep(name)}
                                    disabled={saving}
                                >
                                    <span className="setup-step__badge">{done ? <FaCheck /> : index + 1}</span>
                                    <span className="setup-step__label">{setupText(`setup.step.${name}`)}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
                <div className="nitro-card-content-shell">
                    {loadError && (
                        <div className="ui-alert ui-alert--error">
                            <FaExclamationTriangle />
                            <span>{setupText('setup.error.load', { error: loadError })}</span>
                        </div>
                    )}
                    {!state && !loadError && <p className="ui-note">…</p>}
                    {state && locked && (
                        <section className="ui-pane setup-pane">
                            <SetupAuthGate auth={state.auth} onUnlocked={setToken} />
                        </section>
                    )}
                    {state && !locked && (
                        <>
                            {tokenRefused && (
                                <div className="ui-alert ui-alert--error">
                                    <FaExclamationTriangle />
                                    <span>{setupText('setup.error.token')}</span>
                                    <button type="button" className="ui-link" onClick={() => setToken('')}>
                                        {setupText('setup.back')}
                                    </button>
                                </div>
                            )}
                            <section className="ui-pane setup-pane">
                                <header className="setup-pane__head">
                                    <p className="ui-eyebrow">{setupText(`setup.step.${step}`)}</p>
                                    <h2 className="ui-pane__title">{setupText(`setup.${step}.headline`)}</h2>
                                    {stepIndex === 0 && <p className="ui-note">{setupText('setup.intro')}</p>}
                                </header>
                                {renderStep()}
                            </section>
                            <footer className="ui-actions setup-nav">
                                {stepIndex > 0 && (
                                    <button type="button" className="ui-pill" onClick={() => setStep(STEPS[stepIndex - 1])} disabled={saving}>
                                        <FaArrowLeft /> {setupText('setup.back')}
                                    </button>
                                )}
                                {step !== 'summary' && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => setStep(STEPS[stepIndex + 1])}>
                                        {setupText('setup.next')} <FaArrowRight />
                                    </button>
                                )}
                                {step === 'summary' && state.writable && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => void save()} disabled={saving}>
                                        <FaCheck /> {saving ? setupText('setup.saving') : setupText('setup.save')}
                                    </button>
                                )}
                                {step === 'summary' && !state.writable && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => void download()}>
                                        <FaDownload /> {setupText('setup.summary.download')}
                                    </button>
                                )}
                            </footer>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
