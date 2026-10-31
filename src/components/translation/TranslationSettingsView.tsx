import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useTranslation } from '../../hooks';

export const TranslationSettingsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const {
        settings,
        supportedLanguages = [],
        availableTextLocales = [],
        languagesLoading = false,
        localizationTextsLoading = false,
        lastIncomingLanguage = '',
        lastOutgoingLanguage = '',
        lastError = '',
        updateSettings,
        ensureSupportedLanguagesLoaded,
        getLanguageName
    } = useTranslation();

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'translation-settings/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        ensureSupportedLanguagesLoaded();
    }, [ensureSupportedLanguagesLoaded, isVisible]);

    if (!isVisible) return null;

    const languageSelect = (value: string, onChange: (code: string) => void) => (
        <select
            className="ui-select"
            disabled={languagesLoading || !supportedLanguages.length}
            value={value}
            onChange={(event) => onChange(event.target.value)}
        >
            {supportedLanguages.map((language) => (
                <option key={language.code} value={language.code}>
                    {language.name}
                </option>
            ))}
        </select>
    );

    return (
        <NitroCardView className="translation-settings-window ui-flat min-w-0 w-[360px]" theme="primary-slim" uniqueKey="translation-settings">
            <NitroCardHeaderView headerText="Traduzione" onCloseClick={() => setIsVisible(false)} />
            <NitroCardContentView>
                <label className="ui-row ui-row--click">
                    <input checked={settings.enabled} type="checkbox" onChange={(event) => updateSettings({ enabled: event.target.checked })} />
                    <span className="ui-row__grow">Traduzione automatica</span>
                </label>
                <p className="ui-note">
                    Quando è attiva, ogni fumetto mostra due righe: <strong>originale</strong> e <strong>traduzione</strong>.
                </p>
                <div className="ui-pane">
                    <div className="ui-pane__title">Testi dell'interfaccia</div>
                    <label className="ui-field">
                        <span className="ui-field__label">{localizeWithFallback('translation.settings.text_pack', 'Pacchetto di testi')}</span>
                        <select
                            className="ui-select"
                            disabled={localizationTextsLoading}
                            value={settings.uiTextLanguage || ''}
                            onChange={(event) => updateSettings({ uiTextLanguage: event.target.value })}
                        >
                            <option value="">{localizeWithFallback('translation.settings.text_pack.default', 'Predefinito (gamedata)')}</option>
                            {availableTextLocales.map((locale) => (
                                <option key={locale.code} value={locale.code}>
                                    {locale.name}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <div className="ui-pane">
                    <div className="ui-pane__title">{localizeWithFallback('translation.settings.incoming', 'Messaggi in arrivo')}</div>
                    <p className="ui-note">Lingua rilevata: {getLanguageName(lastIncomingLanguage)}</p>
                    <label className="ui-field">
                        <span className="ui-field__label">{localizeWithFallback('translation.settings.incoming.language', 'Traduci in')}</span>
                        {languageSelect(settings.incomingTargetLanguage, (code) => updateSettings({ incomingTargetLanguage: code }))}
                    </label>
                </div>
                <div className="ui-pane">
                    <div className="ui-pane__title">{localizeWithFallback('translation.settings.outgoing', 'Messaggi in uscita')}</div>
                    <p className="ui-note">Lingua di scrittura rilevata: {getLanguageName(lastOutgoingLanguage)}</p>
                    <label className="ui-field">
                        <span className="ui-field__label">{localizeWithFallback('translation.settings.outgoing.language', 'Invia il testo in')}</span>
                        {languageSelect(settings.outgoingTargetLanguage, (code) => updateSettings({ outgoingTargetLanguage: code }))}
                    </label>
                </div>
                <div className="translation-settings-foot">
                    <span className="ui-note">{languagesLoading ? 'Carico le lingue…' : `${supportedLanguages.length} lingue disponibili`}</span>
                    <button className="ui-pill ui-pill--sm" type="button" onClick={() => ensureSupportedLanguagesLoaded(true)}>
                        Aggiorna
                    </button>
                </div>
                {localizationTextsLoading && <div className="ui-alert ui-alert--info">Carico i testi dell'interfaccia…</div>}
                {lastError.length > 0 && <div className="ui-alert ui-alert--error">{lastError}</div>}
            </NitroCardContentView>
        </NitroCardView>
    );
};
