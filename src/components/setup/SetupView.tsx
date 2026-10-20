import { FC, useEffect, useMemo, useState } from 'react';
import {
    buildSetupConfig,
    completeConfig,
    defaultAnswers,
    getProposedConfig,
    getSetupState,
    saveSetup,
    type SetupAnswers,
    SetupApiError,
    type SetupState,
    setupText
} from '../../api/setup';
import { SetupAssetsStep } from './SetupAssetsStep';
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

export const SetupView: FC = () => {
    const [state, setState] = useState<SetupState | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [step, setStep] = useState<Step>('emulator');
    const [token, setToken] = useState('');
    const [tokenRefused, setTokenRefused] = useState(false);
    const [answers, setAnswers] = useState<SetupAnswers>({ socketUrl: '', assetsUrl: '', hotelName: '' });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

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
    const needsToken = !!state && !state.loopback;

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
                        <div className="setup-note">
                            {setupText('setup.summary.intro')} <code>{state.ui['configuration.dir']}</code>
                        </div>
                        <dl className="setup-summary">
                            <dt>socket.url</dt>
                            <dd>{answers.socketUrl.trim() || state.discovered.renderer['socket.url']}</dd>
                            <dt>{setupText('setup.assets.label')}</dt>
                            <dd>{answers.assetsUrl.trim() || state.discovered['assets.url']}</dd>
                            <dt>hotel.name</dt>
                            <dd>{answers.hotelName.trim() || <em>{setupText('setup.summary.unchanged')}</em>}</dd>
                        </dl>
                        {!state.writable && <div className="error-line">{setupText('setup.summary.readonly')}</div>}
                        {saveError && <div className="error-line">{setupText(tokenRefused ? 'setup.error.token' : 'setup.error.save', { error: saveError })}</div>}
                    </>
                );
        }
    };

    return (
        <div className="olympus-setup-view">
            <div className="setup-stack">
                <div className="nitro-login-card nitro-card-shell setup-card">
                    <div className="card-title nitro-card-header-shell">
                        <span className="nitro-card-title">{setupText('setup.title')}</span>
                    </div>
                    <div className="card-body nitro-card-content-shell">
                        {loadError && <div className="error-line">{setupText('setup.error.load', { error: loadError })}</div>}
                        {!state && !loadError && <div className="setup-note">…</div>}
                        {state && (
                            <>
                                <ol className="setup-steps">
                                    {STEPS.map((name, index) => (
                                        <li key={name} className={index === stepIndex ? 'current' : index < stepIndex ? 'done' : ''}>
                                            {setupText(`setup.step.${name}`)}
                                        </li>
                                    ))}
                                </ol>
                                {stepIndex === 0 && <p className="setup-intro">{setupText('setup.intro')}</p>}
                                {needsToken && (
                                    <div className="field">
                                        <label htmlFor="setup-token">{setupText('setup.token.label')}</label>
                                        <input
                                            id="setup-token"
                                            type="password"
                                            autoComplete="off"
                                            value={token}
                                            onChange={(event) => {
                                                setTokenRefused(false);
                                                setToken(event.target.value);
                                            }}
                                        />
                                        <span className="setup-hint">{setupText('setup.token.hint')}</span>
                                        {tokenRefused && <div className="error-line">{setupText('setup.error.token')}</div>}
                                    </div>
                                )}
                                {renderStep()}
                                <div className="submit-row setup-nav">
                                    {stepIndex > 0 && (
                                        <button type="button" className="setup-secondary" onClick={() => setStep(STEPS[stepIndex - 1])} disabled={saving}>
                                            {setupText('setup.back')}
                                        </button>
                                    )}
                                    {step !== 'summary' && (
                                        <button type="button" className="ok-button" onClick={() => setStep(STEPS[stepIndex + 1])}>
                                            {setupText('setup.next')}
                                        </button>
                                    )}
                                    {step === 'summary' && state.writable && (
                                        <button type="button" className="ok-button" onClick={() => void save()} disabled={saving || (needsToken && !token.trim())}>
                                            {saving ? setupText('setup.saving') : setupText('setup.save')}
                                        </button>
                                    )}
                                    {step === 'summary' && !state.writable && (
                                        <button type="button" className="ok-button" onClick={() => void download()}>
                                            {setupText('setup.summary.download')}
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
