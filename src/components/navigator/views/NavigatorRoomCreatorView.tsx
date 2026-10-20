import { CreateFlatMessageComposer } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { FaCrown, FaHome, FaThLarge } from 'react-icons/fa';
import { CreateLinkEvent, GetConfigurationValue, IRoomModel, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useNavigatorData, useNavigatorUiStore, useUserDataSnapshot } from '../../../hooks';
import { useRoomCreatorStore } from './navigatorRoomCreatorStore';

const TRADE_KEYS = [
    'navigator.roomsettings.trade_not_allowed',
    'navigator.roomsettings.trade_not_with_Controller',
    'navigator.roomsettings.trade_allowed'
];

const ROOM_LIMIT_HC = 75;
const ROOM_LIMIT_NON_SUBSCRIBER = 50;

const buildVisitorOptions = (limit: number) => {
    const values: number[] = [];

    for (let value = 10; value <= limit; value += 5) values.push(value);

    return values;
};

export const NavigatorRoomCreatorView: FC = () => {
    const { categories } = useNavigatorData();
    const { clubLevel, securityLevel } = useUserDataSnapshot();
    const beginCreate = useRoomCreatorStore((state) => state.beginCreate);

    const hcDisabled = GetConfigurationValue<boolean>('hc.disabled', false);
    const effectiveClubLevel = hcDisabled ? 2 : clubLevel;

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [categoryIndex, setCategoryIndex] = useState(0);
    const [visitorsIndex, setVisitorsIndex] = useState(0);
    const [tradeIndex, setTradeIndex] = useState(0);
    const [nameError, setNameError] = useState<string>(null);
    const [roomModels] = useState<IRoomModel[]>(() => GetConfigurationValue<IRoomModel[]>('navigator.room.models') ?? []);
    const [selectedModelName, setSelectedModelName] = useState<string>(() => GetConfigurationValue<IRoomModel[]>('navigator.room.models')?.[0]?.name ?? '');

    const visibleModels = useMemo(() => roomModels.filter((model) => model.clubLevel >= 0 || securityLevel >= 4), [roomModels, securityLevel]);

    const selectableCategories = useMemo(
        () => (categories ?? []).filter((category) => category.visible && !category.automatic && (!category.staffOnly || securityLevel >= 7)),
        [categories, securityLevel]
    );

    const visitorOptions = useMemo(() => buildVisitorOptions(effectiveClubLevel >= 2 ? ROOM_LIMIT_HC : ROOM_LIMIT_NON_SUBSCRIBER), [effectiveClubLevel]);

    const safeCategoryIndex = categoryIndex < selectableCategories.length ? categoryIndex : 0;
    const safeVisitorsIndex = visitorsIndex < visitorOptions.length ? visitorsIndex : 0;
    const tileSizeLabel = LocalizeText('navigator.createroom.tilesize');

    const getRoomModelImage = (modelName: string) => `${GetConfigurationValue<string>('images.url')}/navigator/models/model_${modelName}.png`;

    const closeCreator = () => useNavigatorUiStore.getState().closeCreator();

    const selectModel = (model: IRoomModel) => {
        if (model.clubLevel > 0 && effectiveClubLevel < model.clubLevel) {
            CreateLinkEvent('habboUI/open/hccenter');

            return;
        }

        if (model.clubLevel < 0 && securityLevel < 4) return;

        setSelectedModelName(model.name);
    };

    const createRoom = () => {
        if (name.trim().length <= 2) {
            setNameError(LocalizeText('navigator.createroom.nameerr'));

            return;
        }

        setNameError(null);

        if (useRoomCreatorStore.getState().isCreating) return;

        beginCreate();

        const category = selectableCategories[safeCategoryIndex];

        SendMessageComposer(
            new CreateFlatMessageComposer(name, description, `model_${selectedModelName}`, category ? category.id : 0, visitorOptions[safeVisitorsIndex] ?? 10, tradeIndex)
        );
    };

    const showVipPromo = effectiveClubLevel < 2 && !hcDisabled;

    return (
        <NitroCardView className="nitro-navigator-creator ui-flat ui-flat--brand ui-flat--forms min-w-0 w-[600px]" theme="primary-slim" uniqueKey="navigator-room-creator">
            <NitroCardHeaderView headerText="" onCloseClick={closeCreator}>
                <div className="ui-brand">
                    <div className="ui-brand__icon">
                        <FaHome size={22} />
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{LocalizeText('navigator.createroom.title')}</span>
                        <span className="ui-brand__subtitle">{localizeWithFallback('navigator.createroom.subtitle', 'Bring your ideas to life!')}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-navigator-creator__content">
                <div className="nitro-navigator-creator__columns">
                    <div className="nitro-navigator-creator__form">
                        <label className="ui-field">
                            <span className="ui-field__label">{LocalizeText('navigator.roomname')}</span>
                            <input
                                className={`ui-input${nameError ? ' is-invalid' : ''}`}
                                maxLength={25}
                                type="text"
                                placeholder={LocalizeText('navigator.createroom.roomnameinfo')}
                                value={name}
                                onChange={(event) => {
                                    setName(event.target.value);
                                    setNameError(null);
                                }}
                            />
                            {nameError && (
                                <span className="ui-field__hint is-error" role="alert">
                                    {nameError}
                                </span>
                            )}
                        </label>
                        <label className="ui-field">
                            <span className="ui-field__label">{LocalizeText('navigator.roomdesc')}</span>
                            <textarea
                                className="ui-input"
                                maxLength={128}
                                placeholder={LocalizeText('navigator.createroom.roomdescinfo')}
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                            />
                        </label>
                        <label className="ui-field">
                            <span className="ui-field__label">{LocalizeText('navigator.category')}</span>
                            <select className="ui-select" value={safeCategoryIndex} onChange={(event) => setCategoryIndex(Number(event.target.value))}>
                                {selectableCategories.map((category, index) => (
                                    <option key={category.id} value={index}>
                                        {LocalizeText(category.name)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <div className="nitro-navigator-creator__pair">
                            <label className="ui-field">
                                <span className="ui-field__label">{LocalizeText('navigator.maxvisitors')}</span>
                                <select className="ui-select" value={safeVisitorsIndex} onChange={(event) => setVisitorsIndex(Number(event.target.value))}>
                                    {visitorOptions.map((option, index) => (
                                        <option key={option} value={index}>
                                            {option}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="ui-field">
                                <span className="ui-field__label">{LocalizeText('navigator.tradesettings')}</span>
                                <select className="ui-select" value={tradeIndex} onChange={(event) => setTradeIndex(Number(event.target.value))}>
                                    {TRADE_KEYS.map((key, index) => (
                                        <option key={key} value={index}>
                                            {LocalizeText(key)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    </div>
                    <div className="nitro-navigator-creator__models-pane">
                        <span className="ui-field__label">{LocalizeText('navigator.createroom.chooselayoutcaption')}</span>
                        <div className="nitro-navigator-creator__models" role="listbox" aria-label={LocalizeText('navigator.createroom.chooselayoutcaption')}>
                            {visibleModels.map((model) => {
                                const isSelected = selectedModelName === model.name;
                                const isLocked = model.clubLevel > 0 && effectiveClubLevel < model.clubLevel;

                                return (
                                    <button
                                        key={model.name}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        className={`ui-tile ui-tile--center nitro-navigator-creator__model${isSelected ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}`}
                                        onClick={() => selectModel(model)}
                                    >
                                        <span className="nitro-navigator-creator__model-art">
                                            <img className="nitro-navigator-creator__model-pic" src={getRoomModelImage(model.name)} alt="" draggable={false} />
                                        </span>
                                        <span className="ui-tile__meta">
                                            <FaThLarge />
                                            {model.tileSize} {tileSizeLabel}
                                        </span>
                                        {model.clubLevel > 0 && (
                                            <span className="nitro-navigator-creator__model-club" aria-label="HC">
                                                <FaCrown />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        {showVipPromo && (
                            <div className="ui-note nitro-navigator-creator__promo">
                                <FaCrown />
                                <span>{LocalizeText('navigator.createroom.vippromo.text')}</span>
                                <button type="button" className="ui-link" onClick={() => CreateLinkEvent('habboUI/open/hccenter')}>
                                    {LocalizeText('navigator.createroom.vippromo.link')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                <div className="ui-actions">
                    <button type="button" className="ui-pill" onClick={closeCreator}>
                        {LocalizeText('generic.cancel')}
                    </button>
                    <button type="button" className="ui-pill ui-pill--accent" onClick={createRoom}>
                        {LocalizeText('navigator.createroom.create')}
                    </button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
