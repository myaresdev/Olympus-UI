import {
    AddLinkEventTracker,
    CustomPrefixPurchaseFailedEvent,
    GetSessionDataManager,
    ILinkEventTracker,
    PurchaseCatalogPrefixComposer,
    PurchaseNickIconComposer,
    PurchasePrefixComposer,
    RemoveLinkEventTracker,
    RequestNickIconsComposer,
    SetActiveNickIconComposer,
    SetActivePrefixComposer,
    SetDisplayOrderComposer,
    UserNickIconsEvent
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import {
    getPrefixEffectStyle,
    getPrefixFontStyle,
    INickIconItem,
    IPrefixItem,
    PRESET_PREFIX_EFFECTS,
    PRESET_PREFIX_FONTS,
    parsePrefixColors,
    localizeWithFallback,
    SendMessageComposer
} from '../../api';
import { GetNickIconUrl } from '../../assets/images/user_custom/nick_icons';
import { LayoutAvatarImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView, UserIdentityView } from '../../common';
import { LazyEmojiPicker } from '../../common/LazyEmojiPicker';
import { LayoutCurrencyIcon } from '../../common/layout/LayoutCurrencyIcon';
import { useMessageEvent } from '../../hooks';

type CustomizeTab = 'icons' | 'prefix' | 'order';

const ni = (key: string, fallback: string) => localizeWithFallback(`nickicon.${key}`, fallback);
type PrefixSubTab = 'library' | 'custom';

export const CUSTOMIZE_TABS: Array<{ id: CustomizeTab; label: string; subtitle: string }> = [
    { id: 'icons', label: 'Icona', subtitle: 'Icona accanto al nome' },
    { id: 'prefix', label: 'Prefisso', subtitle: 'Prefisso davanti al nome' },
    { id: 'order', label: 'Ordine', subtitle: 'Ordine di icona, prefisso e nome' }
];

/* The emulator answers REQUEST_NICK_ICONS with USER_NICK_ICONS; past this the request is treated as lost. */
export const CUSTOMIZE_RESPONSE_TIMEOUT_MS = 6000;

interface ICatalogPrefixItem extends IPrefixItem {
    points: number;
    pointsType: number;
    owned: boolean;
    ownedPrefixId: number;
}

interface ICombinedPrefixItem extends IPrefixItem {
    points: number;
    pointsType: number;
    owned: boolean;
    ownedPrefixId: number;
}

const ORDER_LABELS: Record<string, string> = {
    'icon-prefix-name': 'Icona / Prefisso / Nome',
    'prefix-icon-name': 'Prefisso / Icona / Nome',
    'name-icon-prefix': 'Nome / Icona / Prefisso',
    'name-prefix-icon': 'Nome / Prefisso / Icona',
    'icon-name-prefix': 'Icona / Nome / Prefisso',
    'prefix-name-icon': 'Prefisso / Nome / Icona'
};

const PRESET_COLORS: string[] = [
    '#D62828',
    '#E85D04',
    '#F77F00',
    '#2A9D8F',
    '#0077B6',
    '#4361EE',
    '#6A4C93',
    '#C1121F',
    '#B5179E',
    '#3A86FF',
    '#3F8E00',
    '#8D5524'
];

export const CustomizeNickIconView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [hasTimedOut, setHasTimedOut] = useState(false);
    const [activeTab, setActiveTab] = useState<CustomizeTab>('icons');
    const [activePrefixSubTab, setActivePrefixSubTab] = useState<PrefixSubTab>('library');
    const [iconItems, setIconItems] = useState<INickIconItem[]>([]);
    const [prefixItems, setPrefixItems] = useState<IPrefixItem[]>([]);
    const [catalogPrefixes, setCatalogPrefixes] = useState<ICatalogPrefixItem[]>([]);
    const [displayOrder, setDisplayOrder] = useState('icon-prefix-name');
    const [customPrefixMaxLength, setCustomPrefixMaxLength] = useState(15);
    const [customPrefixPriceCredits, setCustomPrefixPriceCredits] = useState(0);
    const [customPrefixPricePoints, setCustomPrefixPricePoints] = useState(0);
    const [customPrefixPointsType, setCustomPrefixPointsType] = useState(0);
    const [customPrefixFontPriceCredits, setCustomPrefixFontPriceCredits] = useState(0);
    const [customPrefixFontPricePoints, setCustomPrefixFontPricePoints] = useState(0);
    const [customPrefixFontPointsType, setCustomPrefixFontPointsType] = useState(0);
    const [customPrefixText, setCustomPrefixText] = useState('');
    // White disappears on a chat bubble and on the inventory tile: start from a colour of the safe palette.
    const [customPrefixColor, setCustomPrefixColor] = useState(PRESET_COLORS[0]);
    const [customPrefixIcon, setCustomPrefixIcon] = useState('');
    const [customPrefixEffect, setCustomPrefixEffect] = useState('');
    const [customPrefixFont, setCustomPrefixFont] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [failureMessage, setFailureMessage] = useState('');

    // The server follows a refusal with a fresh list, so the reason has to outlive that answer.
    useMessageEvent<CustomPrefixPurchaseFailedEvent>(CustomPrefixPurchaseFailedEvent, (event) => {
        setIsLoading(false);
        setFailureMessage(event.getParser().message || ni('failed', 'Operazione non riuscita.'));
    });

    useMessageEvent<UserNickIconsEvent>(UserNickIconsEvent, (event) => {
        const parser = event.getParser();

        setIconItems(
            parser.nickIcons.map((icon) => ({
                id: icon.id,
                iconKey: icon.iconKey,
                displayName: icon.displayName,
                points: icon.points,
                pointsType: icon.pointsType,
                owned: icon.owned,
                active: icon.active
            }))
        );
        setPrefixItems(
            parser.ownedPrefixes.map((prefix) => ({
                id: prefix.id,
                displayName: prefix.displayName,
                text: prefix.text,
                color: prefix.color,
                icon: prefix.icon || '',
                effect: prefix.effect || '',
                font: prefix.font || '',
                active: prefix.active,
                isCustom: prefix.isCustom,
                points: prefix.points,
                pointsType: prefix.pointsType,
                catalogPrefixId: prefix.catalogPrefixId
            }))
        );
        setCatalogPrefixes(
            parser.prefixCatalog.map((prefix) => ({
                id: prefix.id,
                displayName: prefix.displayName,
                text: prefix.text,
                color: prefix.color,
                icon: prefix.icon || '',
                effect: prefix.effect || '',
                font: prefix.font || '',
                active: prefix.active,
                points: prefix.points,
                pointsType: prefix.pointsType,
                owned: prefix.owned,
                ownedPrefixId: prefix.ownedPrefixId
            }))
        );
        setDisplayOrder(parser.displayOrder || 'icon-prefix-name');
        setCustomPrefixMaxLength(parser.customPrefixMaxLength || 15);
        setCustomPrefixPriceCredits(parser.customPrefixPriceCredits || 0);
        setCustomPrefixPricePoints(parser.customPrefixPricePoints || 0);
        setCustomPrefixPointsType(parser.customPrefixPointsType || 0);
        setCustomPrefixFontPriceCredits(parser.customPrefixFontPriceCredits || 0);
        setCustomPrefixFontPricePoints(parser.customPrefixFontPricePoints || 0);
        setCustomPrefixFontPointsType(parser.customPrefixFontPointsType || 0);
        setIsLoading(false);
        setHasTimedOut(false);
    });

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
                        setIsVisible((previousValue) => !previousValue);
                        return;
                }
            },
            eventUrlPrefix: 'customize/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        setIsLoading(true);
        setHasTimedOut(false);
        setFailureMessage('');
        SendMessageComposer(new RequestNickIconsComposer());
    }, [isVisible]);

    useEffect(() => {
        if (!isLoading) return;

        const timeout = window.setTimeout(() => {
            setIsLoading(false);
            setHasTimedOut(true);
        }, CUSTOMIZE_RESPONSE_TIMEOUT_MS);

        return () => window.clearTimeout(timeout);
    }, [isLoading]);

    const activeIcon = useMemo(() => iconItems.find((item) => item.active) || null, [iconItems]);
    const activePrefix = useMemo(() => prefixItems.find((item) => item.active) || null, [prefixItems]);
    const combinedPrefixes = useMemo(() => {
        const ownedByCatalogId = new Map<number, IPrefixItem>();

        for (const prefix of prefixItems) {
            if (prefix.catalogPrefixId && prefix.catalogPrefixId > 0) ownedByCatalogId.set(prefix.catalogPrefixId, prefix);
        }

        const catalogEntries: ICombinedPrefixItem[] = catalogPrefixes.map((prefix) => {
            const ownedPrefix = ownedByCatalogId.get(prefix.id);

            return {
                id: ownedPrefix?.id || prefix.id,
                displayName: ownedPrefix?.displayName || prefix.displayName,
                text: ownedPrefix?.text || prefix.text,
                color: ownedPrefix?.color || prefix.color,
                icon: ownedPrefix?.icon || prefix.icon,
                effect: ownedPrefix?.effect || prefix.effect,
                font: ownedPrefix?.font || prefix.font,
                active: ownedPrefix?.active || prefix.active,
                isCustom: false,
                points: prefix.points,
                pointsType: prefix.pointsType,
                catalogPrefixId: prefix.id,
                owned: prefix.owned || !!ownedPrefix,
                ownedPrefixId: prefix.ownedPrefixId || ownedPrefix?.id || 0
            };
        });

        const customEntries: ICombinedPrefixItem[] = prefixItems
            .filter((prefix) => !prefix.catalogPrefixId || prefix.catalogPrefixId <= 0)
            .map((prefix) => ({
                id: prefix.id,
                displayName: prefix.displayName,
                text: prefix.text,
                color: prefix.color,
                icon: prefix.icon,
                effect: prefix.effect,
                font: prefix.font || '',
                active: prefix.active,
                isCustom: true,
                points: prefix.points || customPrefixPricePoints,
                pointsType: prefix.pointsType || customPrefixPointsType,
                catalogPrefixId: 0,
                owned: true,
                ownedPrefixId: prefix.id
            }));

        return [...catalogEntries, ...customEntries];
    }, [catalogPrefixes, customPrefixPointsType, customPrefixPricePoints, prefixItems]);
    const selectedEffectOption = useMemo(
        () => PRESET_PREFIX_EFFECTS.find((effect) => effect.id === customPrefixEffect) || PRESET_PREFIX_EFFECTS[0],
        [customPrefixEffect]
    );
    const selectedFontOption = useMemo(() => PRESET_PREFIX_FONTS.find((font) => font.id === customPrefixFont) || PRESET_PREFIX_FONTS[0], [customPrefixFont]);
    const basicEffects = useMemo(() => PRESET_PREFIX_EFFECTS.filter((effect) => effect.tier === 'basic'), []);
    const premiumEffects = useMemo(() => PRESET_PREFIX_EFFECTS.filter((effect) => effect.tier === 'premium'), []);
    const basicFonts = useMemo(() => PRESET_PREFIX_FONTS.filter((font) => font.tier === 'basic'), []);
    const premiumFonts = useMemo(() => PRESET_PREFIX_FONTS.filter((font) => font.tier === 'premium'), []);
    const prefixPreviewColors = useMemo(
        () => parsePrefixColors(customPrefixText || ni('preview.prefix', 'Anteprima'), customPrefixColor || '#FFFFFF'),
        [customPrefixText, customPrefixColor]
    );
    const customPrefixPreviewStyle = useMemo(
        () => getPrefixEffectStyle(customPrefixEffect, prefixPreviewColors[0] || '#FFFFFF'),
        [customPrefixEffect, prefixPreviewColors]
    );
    const customPrefixFontStyle = useMemo(() => getPrefixFontStyle(customPrefixFont), [customPrefixFont]);
    const customPrefixTotalCredits = useMemo(
        () => customPrefixPriceCredits + (customPrefixFont ? customPrefixFontPriceCredits : 0),
        [customPrefixFont, customPrefixFontPriceCredits, customPrefixPriceCredits]
    );
    const customPrefixTotalPoints = useMemo(
        () => customPrefixPricePoints + (customPrefixFont && customPrefixFontPointsType === customPrefixPointsType ? customPrefixFontPricePoints : 0),
        [customPrefixFont, customPrefixFontPointsType, customPrefixFontPricePoints, customPrefixPointsType, customPrefixPricePoints]
    );
    const customPrefixIsValid = useMemo(() => {
        const trimmed = customPrefixText.trim();

        if (!trimmed.length || trimmed.length > customPrefixMaxLength) return false;

        return customPrefixColor.split(',').every((color) => /^#[0-9A-Fa-f]{6}$/.test(color));
    }, [customPrefixColor, customPrefixMaxLength, customPrefixText]);

    const refreshCustomizeData = () => {
        setIsLoading(true);
        setFailureMessage('');
        setHasTimedOut(false);
        SendMessageComposer(new RequestNickIconsComposer());
    };

    const handleIconAction = (item: INickIconItem) => {
        setIsLoading(true);
        setFailureMessage('');

        if (!item.owned) {
            SendMessageComposer(new PurchaseNickIconComposer(item.iconKey));
            return;
        }

        SendMessageComposer(new SetActiveNickIconComposer(item.active ? 0 : item.id));
    };

    const handleCombinedPrefixAction = (item: ICombinedPrefixItem) => {
        setIsLoading(true);
        setFailureMessage('');

        if (item.owned) {
            SendMessageComposer(new SetActivePrefixComposer(item.active ? 0 : item.ownedPrefixId));
            return;
        }

        SendMessageComposer(new PurchaseCatalogPrefixComposer(item.catalogPrefixId || item.id));
    };

    const handleCustomPrefixPurchase = () => {
        if (!customPrefixIsValid) return;

        setIsLoading(true);
        setFailureMessage('');
        SendMessageComposer(new PurchasePrefixComposer(customPrefixText.trim(), customPrefixColor, customPrefixIcon, customPrefixEffect, customPrefixFont));
    };

    const handleDisplayOrderChange = (nextDisplayOrder: string) => {
        if (nextDisplayOrder === displayOrder) return;

        setDisplayOrder(nextDisplayOrder);
        setIsLoading(true);
        setFailureMessage('');
        SendMessageComposer(new SetDisplayOrderComposer(nextDisplayOrder));
    };

    if (!isVisible) return null;

    const session = GetSessionDataManager();
    const previewName = session?.userName || ni('preview.name', 'Nome');
    const activeTabMeta = CUSTOMIZE_TABS.find((tab) => tab.id === activeTab) || CUSTOMIZE_TABS[0];
    const hasData = iconItems.length > 0 || combinedPrefixes.length > 0;
    const emptyText = (loading: string, empty: string) => (isLoading ? loading : empty);
    const tierLabel = (tier: string) => (tier === 'premium' ? ni('tier.premium', 'Premium') : ni('tier.basic', 'Base'));
    const effectLabel = (effect: { id: string; label: string }) => (effect.id ? effect.label : ni('effect.none', 'Nessuno'));
    const fontLabel = (font: { id: string; label: string }) => (font.id ? font.label : ni('font.default', 'Predefinito'));
    const ownershipLabel = (owned: boolean, active: boolean) => (owned ? (active ? ni('owned.active', 'Tuo · attivo') : ni('owned', 'Tuo')) : ni('locked', 'Da sbloccare'));
    const actionLabel = (owned: boolean, active: boolean) => (owned ? (active ? ni('action.deactivate', 'Disattiva') : ni('action.activate', 'Attiva')) : ni('action.buy', 'Compra'));
    const isCustomPrefixTab = activeTab === 'prefix' && activePrefixSubTab === 'custom';
    const failureAlert = !!failureMessage && (
        <div className="ui-alert ui-alert--error" role="alert">
            {failureMessage}
        </div>
    );

    return (
        <NitroCardView className="customize-nick-icon-window ui-flat ui-flat--brand w-[560px] max-w-[95vw]" isResizable={false} theme="primary-slim" uniqueKey="customize-nick-icons">
            <NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>
                <div className="ui-brand">
                    <div className="ui-brand__icon ui-brand__icon--avatar">
                        <LayoutAvatarImageView figure={session?.figure || ''} direction={2} headOnly compactHead compactHeadSize={44} compactHeadPadding={0} />
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{ni('title', 'Personalizza identità')}</span>
                        <span className="ui-brand__subtitle">{ni(`tab.${activeTabMeta.id}.subtitle`, activeTabMeta.subtitle)}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <div className="customize-nick-icon-window__tabs" role="tablist">
                {CUSTOMIZE_TABS.map((tab) => (
                    <button
                        key={tab.id}
                        aria-selected={activeTab === tab.id}
                        className={`customize-nick-icon-window__tab${activeTab === tab.id ? ' is-active' : ''}`}
                        role="tab"
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                    >
                        {ni(`tab.${tab.id}`, tab.label)}
                    </button>
                ))}
            </div>
            <NitroCardContentView className="max-h-[70vh] overflow-y-auto">
                {hasTimedOut && !hasData && (
                    <div className="ui-alert ui-alert--error">
                        <span className="ui-inline__grow">{ni('timeout', 'Il server non ha risposto. Icone e prefissi non sono disponibili.')}</span>
                        <button type="button" className="ui-pill ui-pill--sm" onClick={refreshCustomizeData}>
                            {localizeWithFallback('generic.retry', 'Riprova')}
                        </button>
                    </div>
                )}
                {!isCustomPrefixTab && failureAlert}
                <div className="ui-pane">
                    <div className="ui-inline ui-inline--between">
                        <span className="ui-pane__title">{ni('preview.title', 'Anteprima')}</span>
                        <button type="button" className="ui-pill ui-pill--sm" disabled={isLoading} onClick={refreshCustomizeData} title={ni('refresh.title', 'Ricarica icone e prefissi dal server')}>
                            {isLoading ? ni('refresh.loading', 'Carico…') : ni('refresh', 'Aggiorna')}
                        </button>
                    </div>
                    <div className="ui-preview">
                        <UserIdentityView
                            displayOrder={displayOrder}
                            nickIcon={activeIcon?.iconKey || ''}
                            prefixColor={activePrefix?.color || customPrefixColor}
                            prefixEffect={activePrefix?.effect || customPrefixEffect}
                            prefixFont={activePrefix?.font || customPrefixFont}
                            prefixIcon={activePrefix?.icon || customPrefixIcon}
                            prefixText={activePrefix?.text || customPrefixText}
                            username={previewName}
                        />
                    </div>
                </div>

                {activeTab === 'icons' && (
                    <>
                        <span className="ui-note">{ni('icons.note', "Scegli l'icona che compare accanto al tuo nome.")}</span>
                        {!iconItems.length && !hasTimedOut && <div className="ui-alert ui-alert--info">{emptyText(ni('icons.loading', 'Carico le icone…'), ni('icons.empty', 'Nessuna icona disponibile al momento.'))}</div>}
                        <div className="ui-tile-grid ui-tile-grid--3">
                            {iconItems.map((item) => (
                                <div key={item.iconKey} className={`ui-tile ui-tile--center${item.active ? ' is-active' : ''}`}>
                                    {item.active && <span className="ui-tag">{ni('tag.active.f', 'Attiva')}</span>}
                                    <div className="ui-tile__art">
                                        <img src={GetNickIconUrl(item.iconKey)} alt={item.iconKey} />
                                    </div>
                                    <span className="ui-tile__name">{item.displayName || ni('icon.unnamed', 'Icona #%id%').replace('%id%', String(item.iconKey))}</span>
                                    <span className="ui-tile__meta">{ownershipLabel(item.owned, item.active)}</span>
                                    <span className="ui-tile__meta">
                                        <LayoutCurrencyIcon type={item.pointsType} />
                                        {item.points}
                                    </span>
                                    <button
                                        type="button"
                                        className={`ui-pill ui-pill--sm ui-pill--wide${item.owned ? '' : ' ui-pill--accent'}`}
                                        disabled={isLoading}
                                        onClick={() => handleIconAction(item)}
                                    >
                                        {actionLabel(item.owned, item.active)}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {activeTab === 'prefix' && (
                    <>
                        <div className="ui-pill-row">
                            <button
                                type="button"
                                className={`ui-pill ui-pill--sm${activePrefixSubTab === 'library' ? ' is-active' : ''}`}
                                onClick={() => setActivePrefixSubTab('library')}
                            >
                                {ni('prefix.tab.library', 'Raccolta')}
                            </button>
                            <button
                                type="button"
                                className={`ui-pill ui-pill--sm${activePrefixSubTab === 'custom' ? ' is-active' : ''}`}
                                onClick={() => setActivePrefixSubTab('custom')}
                            >
                                {ni('prefix.tab.custom', 'Personalizzato')}
                            </button>
                        </div>

                        {activePrefixSubTab === 'library' && (
                            <>
                                <span className="ui-note">{ni('prefix.note', 'Scegli un prefisso pronto oppure uno di quelli che hai creato.')}</span>
                                {!combinedPrefixes.length && !hasTimedOut && <div className="ui-alert ui-alert--info">{emptyText(ni('prefix.loading', 'Carico i prefissi…'), ni('prefix.empty', 'Nessun prefisso disponibile al momento.'))}</div>}
                                <div className="ui-tile-grid ui-tile-grid--2">
                                    {combinedPrefixes.map((item) => (
                                        <div
                                            key={`${item.catalogPrefixId || 'custom'}-${item.ownedPrefixId || item.id}`}
                                            className={`ui-tile${item.active ? ' is-active' : ''}`}
                                        >
                                            {item.active && <span className="ui-tag">{ni('tag.active.m', 'Attivo')}</span>}
                                            <div className="ui-preview">
                                                <UserIdentityView
                                                    displayOrder={displayOrder}
                                                    nickIcon={activeIcon?.iconKey || ''}
                                                    prefixColor={item.color}
                                                    prefixEffect={item.effect}
                                                    prefixFont={item.font || ''}
                                                    prefixIcon={item.icon}
                                                    prefixText={item.text}
                                                    username={previewName}
                                                />
                                            </div>
                                            <span className="ui-tile__name">
                                                {item.displayName || item.text}
                                                {item.isCustom ? ` · ${ni('prefix.custom.suffix', 'personalizzato')}` : ''}
                                            </span>
                                            <div className="ui-inline ui-inline--between">
                                                <span className="ui-tile__meta">{ownershipLabel(item.owned, item.active)}</span>
                                                <span className="ui-tile__meta">
                                                    <LayoutCurrencyIcon type={item.pointsType} />
                                                    {item.points}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                className={`ui-pill ui-pill--sm ui-pill--wide${item.owned ? '' : ' ui-pill--accent'}`}
                                                disabled={isLoading}
                                                onClick={() => handleCombinedPrefixAction(item)}
                                            >
                                                {actionLabel(item.owned, item.active)}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {activePrefixSubTab === 'custom' && (
                            <div className="ui-pane">
                                <span className="ui-pane__title">{ni('prefix.custom.title', 'Prefisso personalizzato')}</span>

                                <div className="ui-inline">
                                    <input
                                        className="ui-input ui-inline__grow"
                                        maxLength={customPrefixMaxLength}
                                        placeholder={ni('prefix.placeholder', 'Scrivi il prefisso')}
                                        type="text"
                                        value={customPrefixText}
                                        onChange={(event) => setCustomPrefixText(event.target.value)}
                                    />
                                    <span className="ui-note customize-nick-icon-window__counter">
                                        {customPrefixText.length}/{customPrefixMaxLength}
                                    </span>
                                </div>

                                <div className="ui-pill-row">
                                    <button type="button" className="ui-pill ui-pill--sm" onClick={() => setShowEmojiPicker(true)}>
                                        {customPrefixIcon || ni('prefix.emoji', 'Emoji')}
                                    </button>
                                    {!!customPrefixIcon && (
                                        <button type="button" className="ui-pill ui-pill--sm" onClick={() => setCustomPrefixIcon('')}>
                                            {ni('prefix.emoji.remove', 'Togli')}
                                        </button>
                                    )}
                                </div>

                                <div className="ui-field">
                                    <span className="ui-field__label">{ni('prefix.color', 'Colore')}</span>
                                    <span className="ui-note">{ni('prefix.color.note', 'Solo colori sicuri, leggibili sia su sfondo chiaro che scuro.')}</span>
                                    <div className="ui-swatch-row">
                                        {PRESET_COLORS.map((color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                aria-label={color}
                                                aria-pressed={customPrefixColor === color}
                                                className={`ui-swatch${customPrefixColor === color ? ' is-active' : ''}`}
                                                style={{ backgroundColor: color }}
                                                onClick={() => setCustomPrefixColor(color)}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="ui-field">
                                    <span className="ui-field__label">{ni('prefix.effect', 'Effetto')}</span>
                                    <div className="ui-inline">
                                        <select
                                            className="ui-select ui-inline__grow"
                                            value={customPrefixEffect}
                                            onChange={(event) => setCustomPrefixEffect(event.target.value)}
                                        >
                                            <optgroup label={ni('tier.basic', 'Base')}>
                                                {basicEffects.map((effect) => (
                                                    <option key={effect.id || 'none'} value={effect.id}>
                                                        {effectLabel(effect)}
                                                    </option>
                                                ))}
                                            </optgroup>
                                            <optgroup label={ni('tier.premium', 'Premium')}>
                                                {premiumEffects.map((effect) => (
                                                    <option key={effect.id} value={effect.id}>
                                                        {effect.label}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        </select>
                                        <div className="ui-tile ui-tile--center customize-nick-icon-window__choice">
                                            <span className="ui-tile__name">
                                                {selectedEffectOption.icon} {effectLabel(selectedEffectOption)}
                                            </span>
                                            <span className="ui-tile__meta">{tierLabel(selectedEffectOption.tier)}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="ui-field">
                                    <span className="ui-field__label">{ni('prefix.font', 'Carattere')}</span>
                                    <div className="ui-inline">
                                        <select
                                            className="ui-select ui-inline__grow"
                                            value={customPrefixFont}
                                            onChange={(event) => setCustomPrefixFont(event.target.value)}
                                        >
                                            <optgroup label={ni('tier.basic', 'Base')}>
                                                {basicFonts.map((font) => (
                                                    <option key={font.id || 'default'} value={font.id}>
                                                        {fontLabel(font)}
                                                    </option>
                                                ))}
                                            </optgroup>
                                            <optgroup label={ni('tier.premium', 'Premium')}>
                                                {premiumFonts.map((font) => (
                                                    <option key={font.id} value={font.id}>
                                                        {font.label}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        </select>
                                        <div className="ui-tile ui-tile--center customize-nick-icon-window__choice">
                                            <span className="ui-tile__name" style={customPrefixFontStyle}>
                                                {fontLabel(selectedFontOption)}
                                            </span>
                                            <span className="ui-tile__meta">{tierLabel(selectedFontOption.tier)}</span>
                                        </div>
                                    </div>
                                    {!!customPrefixFont && (
                                        <span className="ui-field__hint">{ni('prefix.font.premium_note', 'I caratteri premium hanno un costo aggiuntivo rispetto al prefisso.')}</span>
                                    )}
                                </div>

                                <div className="ui-preview" style={customPrefixPreviewStyle}>
                                    <UserIdentityView
                                        displayOrder={displayOrder}
                                        nickIcon={activeIcon?.iconKey || ''}
                                        prefixColor={customPrefixColor}
                                        prefixEffect={customPrefixEffect}
                                        prefixFont={customPrefixFont}
                                        prefixIcon={customPrefixIcon}
                                        prefixText={customPrefixText || ni('preview.prefix', 'Anteprima')}
                                        username={previewName}
                                    />
                                </div>

                                {/* The reason sits by the button that was pressed: the pane is taller than the window. */}
                                {failureAlert}

                                <div className="ui-inline ui-inline--between">
                                    <div className="ui-inline ui-inline--wrap">
                                        {customPrefixTotalCredits > 0 && (
                                            <span className="ui-tile__meta">
                                                {customPrefixTotalCredits} {ni('price.credits', 'crediti')}
                                            </span>
                                        )}
                                        {customPrefixTotalPoints > 0 && (
                                            <span className="ui-tile__meta">
                                                <LayoutCurrencyIcon type={customPrefixPointsType} />
                                                {customPrefixTotalPoints}
                                            </span>
                                        )}
                                        {!!customPrefixFont && customPrefixFontPointsType !== customPrefixPointsType && customPrefixFontPricePoints > 0 && (
                                            <span className="ui-tile__meta">
                                                <LayoutCurrencyIcon type={customPrefixFontPointsType} />
                                                {customPrefixFontPricePoints}
                                            </span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="ui-pill ui-pill--accent"
                                        disabled={!customPrefixIsValid || isLoading}
                                        onClick={handleCustomPrefixPurchase}
                                    >
                                        {ni('prefix.buy', 'Compra il prefisso')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {activeTab === 'order' && (
                    <>
                        <div className="ui-pane">
                            <span className="ui-pane__title">{ni('order.title', 'Ordine di visualizzazione')}</span>
                            <span className="ui-note">{ni('order.note', "Decidi in che ordine compaiono icona, prefisso e nome nei fumetti, nel profilo e nell'infostand.")}</span>
                            <div className="ui-pill-row ui-pill-row--grid ui-pill-row--grid-2">
                                {Object.entries(ORDER_LABELS).map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        className={`ui-pill ui-pill--sm${displayOrder === key ? ' is-active' : ''}`}
                                        disabled={isLoading && displayOrder === key}
                                        onClick={() => handleDisplayOrderChange(key)}
                                    >
                                        {ni(`order.${key}`, label)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </>
                )}
            </NitroCardContentView>
            {showEmojiPicker && (
                <>
                    <div className="fixed inset-0 z-[999]" onClick={() => setShowEmojiPicker(false)} />
                    <div className="fixed left-1/2 top-1/2 z-[1000] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl shadow-2xl">
                        <LazyEmojiPicker
                            locale="it"
                            onEmojiSelect={(emoji: { native: string }) => {
                                setCustomPrefixIcon(emoji.native);
                                setShowEmojiPicker(false);
                            }}
                            previewPosition="none"
                            set="native"
                            theme="dark"
                        />
                    </div>
                </>
            )}
        </NitroCardView>
    );
};
