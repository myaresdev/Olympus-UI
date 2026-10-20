import {
    AddLinkEventTracker,
    AvatarEditorFigureCategory,
    AvatarFigurePartType,
    FigureDataContainer,
    GetSessionDataManager,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    SetClothingChangeDataMessageComposer,
    UserFigureComposer
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { FaDice, FaFire, FaRedo, FaStar, FaTrash } from 'react-icons/fa';
import { AvatarEditorAction, LocalizeText, SendMessageComposer } from '../../api';
import mainGenericSrc from '../../assets/images/avatareditor/air/main-generic.png';
import mainHeadSrc from '../../assets/images/avatareditor/air/main-head.png';
import mainLegsSrc from '../../assets/images/avatareditor/air/main-legs.png';
import mainMiscSrc from '../../assets/images/avatareditor/air/main-misc.png';
import mainTorsoSrc from '../../assets/images/avatareditor/air/main-torso.png';
import clothingLogo from '../../assets/images/toolbar/icons/me-menu/clothing.png';
import wardrobeHangerSrc from '../../assets/images/avatareditor/wardrobe-hanger.png';
import mainNftSrc from '../../assets/images/wardrobe/nft.png';
import mainPetsSrc from '../../assets/images/wardrobe/pets.png';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useAvatarEditor } from '../../hooks';
import { AvatarEditorFavouritesView } from './AvatarEditorFavouritesView';
import { AvatarEditorFigurePreviewView } from './AvatarEditorFigurePreviewView';
import { AvatarEditorHotLooksView } from './AvatarEditorHotLooksView';
import { AvatarEditorIcon } from './AvatarEditorIcon';
import { AVATAR_EDITOR_FAVOURITES_PAGE, AVATAR_EDITOR_HOT_LOOKS_PAGE, AvatarEditorText, GetAvatarEditorLabel } from './AvatarEditorLabels';
import { AvatarEditorModelView } from './AvatarEditorModelView';
import { AvatarEditorWardrobeView } from './AvatarEditorWardrobeView';
import { AvatarEditorLayersView } from './AvatarEditorLayersView';

const MAIN_TAB_ICONS: Record<string, string> = {
    [AvatarEditorFigureCategory.GENERIC]: mainGenericSrc,
    [AvatarEditorFigureCategory.HEAD]: mainHeadSrc,
    [AvatarEditorFigureCategory.TORSO]: mainTorsoSrc,
    [AvatarEditorFigureCategory.LEGS]: mainLegsSrc,
    [AvatarEditorFigureCategory.PETS]: mainPetsSrc,
    [AvatarEditorFigureCategory.MISC]: mainMiscSrc,
    [AvatarEditorFigureCategory.NFT]: mainNftSrc
};

// AIR removes unavailable tabs from this sequence without reordering the
// survivors. Polaris-only categories are kept after the official tabs.
const MAIN_TAB_ORDER: string[] = [
    AvatarEditorFigureCategory.GENERIC,
    AvatarEditorFigureCategory.HEAD,
    AvatarEditorFigureCategory.TORSO,
    AvatarEditorFigureCategory.LEGS,
    AvatarEditorFigureCategory.MISC,
    AvatarEditorFigureCategory.NFT,
    AvatarEditorFigureCategory.PETS
];

type EditorPage = 'model' | typeof AVATAR_EDITOR_FAVOURITES_PAGE | typeof AVATAR_EDITOR_HOT_LOOKS_PAGE | typeof AvatarEditorFigureCategory.WARDROBE;

export const AvatarEditorView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [page, setPage] = useState<EditorPage>('model');
    const [activeSetType, setActiveSetType] = useState('');
    const {
        setIsVisible: setEditorVisibility,
        clothingChangeData = null,
        setClothingChangeData = null,
        avatarModels,
        activeModelKey,
        setActiveModelKey,
        loadAvatarData,
        getFigureStringWithFace,
        gender,
        setGender = null,
        randomizeCurrentFigure = null,
        getFigureString = null
    } = useAvatarEditor();

    const isNftOpen = activeModelKey === AvatarEditorFigureCategory.NFT;
    const canUseWardrobe = !clothingChangeData && !isNftOpen;
    const categories = avatarModels[activeModelKey] ?? [];
    const orderedModelKeys = Object.keys(avatarModels)
        .filter((modelKey) => modelKey !== AvatarEditorFigureCategory.WARDROBE && avatarModels[modelKey]?.length > 0)
        .sort((left, right) => {
            const leftIndex = MAIN_TAB_ORDER.indexOf(left);
            const rightIndex = MAIN_TAB_ORDER.indexOf(right);

            if (leftIndex === -1) return rightIndex === -1 ? left.localeCompare(right) : 1;
            if (rightIndex === -1) return -1;

            return leftIndex - rightIndex;
        });

    // The sub-category survives a switch between models that share it (hair in
    // «head» and «NFT»); otherwise the first one of the model opens.
    const resolvedSetType = useMemo(() => {
        if (categories.some((category) => category.setType === activeSetType)) return activeSetType;

        return categories[0]?.setType ?? '';
    }, [categories, activeSetType]);

    const showsGender = categories.some((category) => category.setType === AvatarFigurePartType.HEAD);

    const openModel = (modelKey: string) => {
        setActiveModelKey(modelKey);
        setPage('model');
    };

    const processAction = (action: string) => {
        switch (action) {
            case AvatarEditorAction.ACTION_RESET:
                loadAvatarData(GetSessionDataManager().figure, GetSessionDataManager().gender);
                return;
            case AvatarEditorAction.ACTION_CLEAR:
                loadAvatarData(getFigureStringWithFace(0, false), gender);
                return;
            case AvatarEditorAction.ACTION_RANDOMIZE:
                randomizeCurrentFigure();
                return;
            case AvatarEditorAction.ACTION_SAVE:
                if (clothingChangeData) {
                    SendMessageComposer(new SetClothingChangeDataMessageComposer(clothingChangeData.objectId, gender, getFigureString));
                } else {
                    SendMessageComposer(new UserFigureComposer(gender, getFigureString));
                }
                setIsVisible(false);
                return;
        }
    };

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        if (parts[2] && parts[3] && (parts[2] === AvatarFigurePartType.MALE || parts[2] === AvatarFigurePartType.FEMALE)) {
                            setClothingChangeData({ objectId: Number(parts[3]), gender: parts[2] });
                        } else {
                            setClothingChangeData(null);
                        }
                        setPage('model');
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setClothingChangeData(null);
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setClothingChangeData(null);
                        setPage('model');
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'avatar-editor/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [setClothingChangeData]);

    useEffect(() => {
        setEditorVisibility(isVisible);

        if (!isVisible) {
            setClothingChangeData(null);
            setPage('model');
        }
    }, [isVisible, setEditorVisibility, setClothingChangeData]);

    useEffect(() => {
        if (!canUseWardrobe && page === AvatarEditorFigureCategory.WARDROBE) setPage('model');
    }, [canUseWardrobe, page]);

    if (!isVisible) return null;

    const title = LocalizeText(clothingChangeData ? 'widget.furni.clothingchange.editor.title' : 'avatareditor.title');

    return (
        <NitroCardView className="nitro-avatar-editor" uniqueKey="avatar-editor">
            <NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>
                <div className="nitro-avatar-editor__brand">
                    <div className="nitro-avatar-editor__brand-icon">
                        <img alt="" className="nitro-avatar-editor__brand-logo" draggable={false} src={clothingLogo} />
                    </div>
                    <span className="nitro-avatar-editor__brand-title">{title}</span>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-avatar-editor__content">
                <aside className="nitro-avatar-editor__sidebar">
                    <nav className="nitro-avatar-editor__categories" aria-label={title}>
                        {orderedModelKeys.map((modelKey) => (
                            <button
                                key={modelKey}
                                type="button"
                                className={`nitro-avatar-editor__category${page === 'model' && activeModelKey === modelKey ? ' is-active' : ''}`}
                                aria-pressed={page === 'model' && activeModelKey === modelKey}
                                onClick={() => openModel(modelKey)}
                            >
                                <img className="nitro-avatar-editor__category-icon" src={MAIN_TAB_ICONS[modelKey]} alt="" draggable={false} />
                                <span>{GetAvatarEditorLabel(modelKey)}</span>
                            </button>
                        ))}
                        <button
                            type="button"
                            className={`nitro-avatar-editor__category${page === AVATAR_EDITOR_FAVOURITES_PAGE ? ' is-active' : ''}`}
                            aria-pressed={page === AVATAR_EDITOR_FAVOURITES_PAGE}
                            onClick={() => setPage(AVATAR_EDITOR_FAVOURITES_PAGE)}
                        >
                            <FaStar className="nitro-avatar-editor__category-icon is-glyph" />
                            <span>{GetAvatarEditorLabel(AVATAR_EDITOR_FAVOURITES_PAGE)}</span>
                        </button>
                        <button
                            type="button"
                            className={`nitro-avatar-editor__category${page === AVATAR_EDITOR_HOT_LOOKS_PAGE ? ' is-active' : ''}`}
                            aria-pressed={page === AVATAR_EDITOR_HOT_LOOKS_PAGE}
                            onClick={() => setPage(AVATAR_EDITOR_HOT_LOOKS_PAGE)}
                        >
                            <FaFire className="nitro-avatar-editor__category-icon is-glyph" />
                            <span>{GetAvatarEditorLabel(AVATAR_EDITOR_HOT_LOOKS_PAGE)}</span>
                        </button>
                        {canUseWardrobe && (
                            <button
                                type="button"
                                className={`nitro-avatar-editor__category${page === AvatarEditorFigureCategory.WARDROBE ? ' is-active' : ''}`}
                                aria-pressed={page === AvatarEditorFigureCategory.WARDROBE}
                                onClick={() => setPage(AvatarEditorFigureCategory.WARDROBE)}
                            >
                                <img className="nitro-avatar-editor__category-icon" src={wardrobeHangerSrc} alt="" draggable={false} />
                                <span>{LocalizeText('avatareditor.wardrobe.title')}</span>
                            </button>
                        )}
                    </nav>
                    {page === 'model' && (
                        <div className="nitro-avatar-editor__subcategories">
                            {showsGender && (
                                <div className="nitro-avatar-editor__gender">
                                    <button
                                        type="button"
                                        className={`nitro-avatar-editor__pill is-button${gender === FigureDataContainer.MALE ? ' is-active' : ''}`}
                                        aria-pressed={gender === FigureDataContainer.MALE}
                                        onClick={() => setGender(AvatarFigurePartType.MALE)}
                                    >
                                        <AvatarEditorIcon icon="male" selected={gender === FigureDataContainer.MALE} />
                                        <span>{LocalizeText('avatareditor.generic.boy')}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`nitro-avatar-editor__pill is-button${gender === FigureDataContainer.FEMALE ? ' is-active' : ''}`}
                                        aria-pressed={gender === FigureDataContainer.FEMALE}
                                        onClick={() => setGender(AvatarFigurePartType.FEMALE)}
                                    >
                                        <AvatarEditorIcon icon="female" selected={gender === FigureDataContainer.FEMALE} />
                                        <span>{LocalizeText('avatareditor.generic.girl')}</span>
                                    </button>
                                </div>
                            )}
                            {categories.length > 1 &&
                                categories.map((category) => (
                                    <button
                                        key={category.setType}
                                        type="button"
                                        className={`nitro-avatar-editor__subcategory${resolvedSetType === category.setType ? ' is-active' : ''}`}
                                        aria-pressed={resolvedSetType === category.setType}
                                        onClick={() => setActiveSetType(category.setType)}
                                    >
                                        <AvatarEditorIcon className="nitro-avatar-editor__subcategory-icon" icon={category.setType} selected={resolvedSetType === category.setType} />
                                        <span>{GetAvatarEditorLabel(category.setType)}</span>
                                    </button>
                                ))}
                        </div>
                    )}
                </aside>
                <section className="nitro-avatar-editor__main">
                    {page === 'model' && <AvatarEditorModelView categories={categories} modelKey={activeModelKey} setType={resolvedSetType} />}
                    {page === AVATAR_EDITOR_FAVOURITES_PAGE && <AvatarEditorFavouritesView />}
                    {page === AVATAR_EDITOR_HOT_LOOKS_PAGE && <AvatarEditorHotLooksView />}
                    {page === AvatarEditorFigureCategory.WARDROBE && canUseWardrobe && <AvatarEditorWardrobeView />}
                </section>
                <aside className="nitro-avatar-editor__side">
                    <AvatarEditorFigurePreviewView />
                    {page === 'model' && <AvatarEditorLayersView category={categories.find((category) => category.setType === resolvedSetType) ?? null} />}
                    {!clothingChangeData && (
                        <div className="nitro-avatar-editor__actions">
                            <button type="button" className="nitro-avatar-editor__action" onClick={() => processAction(AvatarEditorAction.ACTION_RESET)}>
                                <span className="nitro-avatar-editor__action-icon">
                                    <FaRedo />
                                </span>
                                <span>{AvatarEditorText('generic.cancel', 'Annulla')}</span>
                            </button>
                            <button type="button" className="nitro-avatar-editor__action is-danger" onClick={() => processAction(AvatarEditorAction.ACTION_CLEAR)}>
                                <span className="nitro-avatar-editor__action-icon">
                                    <FaTrash />
                                </span>
                                <span>{AvatarEditorText('generic.remove', 'Rimuovi')}</span>
                            </button>
                            <button type="button" className="nitro-avatar-editor__action is-primary" onClick={() => processAction(AvatarEditorAction.ACTION_RANDOMIZE)}>
                                <span className="nitro-avatar-editor__action-icon">
                                    <FaDice />
                                </span>
                                <span>{AvatarEditorText('avatareditor.random', 'Casuale')}</span>
                            </button>
                        </div>
                    )}
                    <button type="button" className="nitro-avatar-editor__save" onClick={() => processAction(AvatarEditorAction.ACTION_SAVE)}>
                        {AvatarEditorText('avatareditor.wardrobe.save', 'Salva')}
                    </button>
                </aside>
            </NitroCardContentView>
        </NitroCardView>
    );
};
