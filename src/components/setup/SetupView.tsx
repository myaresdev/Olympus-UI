import { GetConfiguration } from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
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
    const stepIndex = STEPS.indexOf(step);
    const locked = !!state && state.auth.required && !token;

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
        if (!state) return null;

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
            case 'summary':
                return (
                    <>
                        <p className="ui-note">
                            {setupText('setup.summary.intro')} <code>{state.ui['configuration.dir']}</code>
                        </p>
                        <dl className="ui-pane setup-summary">
                            <dt>socket.url</dt>
                            <dd>{answers.socketUrl.trim() || state.discovered.renderer['socket.url']}</dd>
                            <dt>{setupText('setup.assets.label')}</dt>
                            <dd>{answers.assetsUrl.trim() || state.discovered['assets.url']}</dd>
                            <dt>hotel.name</dt>
                            <dd>{answers.hotelName.trim() || <em>{setupText('setup.summary.unchanged')}</em>}</dd>
                        </dl>
                        {!state.writable && <div className="ui-alert ui-alert--warning">{setupText('setup.summary.readonly')}</div>}
                        {saveError && (
                            <div className="ui-alert ui-alert--error">
                                {setupText(tokenRefused ? 'setup.error.token' : 'setup.error.save', { error: saveError })}
                            </div>
                        )}
                    </>
                );
        }
    };

    return (
        <div className="olympus-setup-view" style={{ background: backdrop.colour }}>
            <LoginBackdrop {...backdrop} />
            <div className="nitro-card-shell ui-flat setup-window">
                <div className="nitro-card-header-shell">
                    <span className="nitro-card-title">{setupText('setup.title')}</span>
                </div>
                {state && !locked && (
                    <div className="nitro-card-tabs-shell">
                        {STEPS.map((name, index) => (
                            <div
                                key={name}
                                className={classNames(
                                    'nitro-card-tab-item',
                                    index === stepIndex && 'nitro-card-tab-item-active',
                                    index < stepIndex && 'setup-tab-done'
                                )}
                                onClick={() => !saving && setStep(name)}
                            >
                                {index + 1}. {setupText(`setup.step.${name}`)}
                            </div>
                        ))}
                    </div>
                )}
                <div className="nitro-card-content-shell">
                    {loadError && <div className="ui-alert ui-alert--error">{setupText('setup.error.load', { error: loadError })}</div>}
                    {!state && !loadError && <p className="ui-note">…</p>}
                    {state && locked && <SetupAuthGate auth={state.auth} onUnlocked={setToken} />}
                    {state && !locked && (
                        <>
                            {stepIndex === 0 && <p className="ui-note">{setupText('setup.intro')}</p>}
                            {tokenRefused && (
                                <div className="ui-alert ui-alert--error">
                                    <span>{setupText('setup.error.token')}</span>
                                    <button type="button" className="ui-link" onClick={() => setToken('')}>
                                        {setupText('setup.back')}
                                    </button>
                                </div>
                            )}
                            {renderStep()}
                            <div className="ui-actions setup-nav">
                                {stepIndex > 0 && (
                                    <button type="button" className="ui-pill" onClick={() => setStep(STEPS[stepIndex - 1])} disabled={saving}>
                                        {setupText('setup.back')}
                                    </button>
                                )}
                                {step !== 'summary' && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => setStep(STEPS[stepIndex + 1])}>
                                        {setupText('setup.next')}
                                    </button>
                                )}
                                {step === 'summary' && state.writable && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => void save()} disabled={saving}>
                                        {saving ? setupText('setup.saving') : setupText('setup.save')}
                                    </button>
                                )}
                                {step === 'summary' && !state.writable && (
                                    <button type="button" className="ui-pill ui-pill--accent" onClick={() => void download()}>
                                        {setupText('setup.summary.download')}
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
