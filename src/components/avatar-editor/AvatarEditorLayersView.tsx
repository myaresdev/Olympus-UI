import { FC, useEffect, useState } from 'react';
import { FaArrowDown, FaArrowUp, FaLayerGroup, FaPlus, FaTimes } from 'react-icons/fa';
import { AvatarEditorThumbnailsHelper, IAvatarEditorCategory } from '../../api';
import { AVATAR_EDITOR_MAX_LAYERS, CanLayerSetType, IFigureLayer, useAvatarEditor } from '../../hooks';
import { AvatarEditorIcon } from './AvatarEditorIcon';
import { AvatarEditorText, GetAvatarEditorLabel } from './AvatarEditorLabels';

const LayerThumbnail: FC<{ category: IAvatarEditorCategory; layer: IFigureLayer }> = (props) => {
    const { category, layer } = props;
    const [url, setUrl] = useState<string>(null);
    const partItem = category.partItems.find((item) => item.id === layer.partId) ?? null;
    const colorKey = layer.colors.join('-');

    useEffect(() => {
        let disposed = false;

        setUrl(null);

        if (!partItem) return;

        const colors = layer.colors.map((colorId, index) => category.colorItems[index]?.find((color) => color.id === colorId)).filter((color) => !!color);

        AvatarEditorThumbnailsHelper.build(category.setType, partItem, partItem.usesColor, colors, false).then((result) => {
            if (!disposed) setUrl(result);
        });

        return () => {
            disposed = true;
        };
    }, [category, partItem, colorKey]);

    if (!partItem) return <AvatarEditorIcon className="nitro-avatar-editor__layer-icon" icon={category.setType} selected />;

    return <span className="nitro-avatar-editor__layer-icon">{url && <img alt="" src={url} />}</span>;
};

/**
 * The layers stacked in the open category, listed like the stack itself: the
 * top row is the layer drawn last (on top), so the arrows move a row the way
 * they point both in the list and on the avatar.
 * Clicking a row makes it the target of the tile grid and the colour panel.
 */
export const AvatarEditorLayersView: FC<{ category: IAvatarEditorCategory }> = (props) => {
    const { category = null } = props;
    const { layers = {}, getActiveLayer = null, setActiveLayer = null, addLayer = null, removeLayer = null, moveLayer = null } = useAvatarEditor();

    if (!category || !CanLayerSetType(category.setType)) return null;

    const setType = category.setType;
    const list = layers[setType] ?? [];
    const activeIndex = getActiveLayer?.(setType) ?? 0;
    const label = GetAvatarEditorLabel(setType);
    const canAdd = list.length < AVATAR_EDITOR_MAX_LAYERS && list.every((layer) => layer.partId > 0);

    return (
        <section className="nitro-avatar-editor__layers">
            <header className="nitro-avatar-editor__section-title">
                <FaLayerGroup />
                {AvatarEditorText('avatareditor.layers', 'Strati')}
                <span className="nitro-avatar-editor__layers-count">
                    {list.length}/{AVATAR_EDITOR_MAX_LAYERS}
                </span>
            </header>
            {!list.length && (
                <div className="nitro-avatar-editor__layers-empty">{AvatarEditorText('avatareditor.layers.empty', 'Scegli un articolo dalla griglia.')}</div>
            )}
            {list
                .map((layer, index) => ({ layer, index }))
                .reverse()
                .map(({ layer, index }) => (
                    <div
                        key={index}
                        className={`nitro-avatar-editor__layer${index === activeIndex ? ' is-active' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveLayer?.(setType, index)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') setActiveLayer?.(setType, index);
                        }}
                    >
                        <LayerThumbnail category={category} layer={layer} />
                        <span className="nitro-avatar-editor__layer-label">
                            {label}
                            <small>{layer.partId > 0 ? `#${layer.partId}` : AvatarEditorText('avatareditor.layers.pick', 'scegli un articolo')}</small>
                        </span>
                        <button
                            type="button"
                            className="nitro-avatar-editor__layer-button"
                            disabled={index === 0}
                            aria-label={AvatarEditorText('avatareditor.layers.down', 'Sposta sotto')}
                            title={AvatarEditorText('avatareditor.layers.down', 'Sposta sotto')}
                            onClick={(event) => {
                                event.stopPropagation();
                                moveLayer?.(setType, index, index - 1);
                            }}
                        >
                            <FaArrowDown />
                        </button>
                        <button
                            type="button"
                            className="nitro-avatar-editor__layer-button"
                            disabled={index === list.length - 1}
                            aria-label={AvatarEditorText('avatareditor.layers.up', 'Sposta sopra')}
                            title={AvatarEditorText('avatareditor.layers.up', 'Sposta sopra')}
                            onClick={(event) => {
                                event.stopPropagation();
                                moveLayer?.(setType, index, index + 1);
                            }}
                        >
                            <FaArrowUp />
                        </button>
                        <button
                            type="button"
                            className="nitro-avatar-editor__layer-button is-danger"
                            aria-label={AvatarEditorText('generic.remove', 'Rimuovi')}
                            title={AvatarEditorText('generic.remove', 'Rimuovi')}
                            onClick={(event) => {
                                event.stopPropagation();
                                removeLayer?.(setType, index);
                            }}
                        >
                            <FaTimes />
                        </button>
                    </div>
                ))}
            {canAdd && (
                <button type="button" className="nitro-avatar-editor__layer-add" onClick={() => addLayer?.(setType)}>
                    <FaPlus />
                    {AvatarEditorText('avatareditor.layers.add', 'Aggiungi strato')}
                </button>
            )}
        </section>
    );
};
