import { FC, useEffect, useMemo, useState } from 'react';
import { FaCrown, FaMagic } from 'react-icons/fa';
import { GetConfigurationValue, IAvatarEditorCategory } from '../../api';
import { useAvatarEditor } from '../../hooks';
import { AvatarEditorGridHeader } from './AvatarEditorGridHeader';
import { AvatarEditorText, GetAvatarEditorLabel } from './AvatarEditorLabels';
import { AvatarEditorFigureSetView } from './figure-set';
import { AvatarEditorColorPanelView } from './palette-set';

// Figure data carries no release date; the highest part ids are the latest
// additions, so «new» is the top slice of ids in the set.
const NEW_PART_COUNT = 12;

export const AvatarEditorModelView: FC<{
    modelKey: string;
    categories: IAvatarEditorCategory[];
    setType: string;
}> = (props) => {
    const { modelKey = '', categories = [], setType = '' } = props;
    const [hcOnly, setHcOnly] = useState(false);
    const [newOnly, setNewOnly] = useState(false);
    const { maxPaletteCount = 1, selectedColorParts = null, getFirstSelectableColor = null, selectEditorColor = null } = useAvatarEditor();
    const hcDisabled = GetConfigurationValue<boolean>('hc.disabled', false);

    const activeCategory = useMemo(() => categories.find((category) => category.setType === setType) ?? null, [categories, setType]);

    const newPartIds = useMemo(() => {
        if (!activeCategory) return new Set<number>();

        const ids = activeCategory.partItems
            .filter((item) => !item.isClear)
            .map((item) => item.id)
            .sort((left, right) => right - left);

        return new Set(ids.slice(0, NEW_PART_COUNT));
    }, [activeCategory]);

    const visibleItems = useMemo(() => {
        if (!activeCategory) return [];

        return activeCategory.partItems.filter((item) => {
            if (item.isClear) return !hcOnly && !newOnly;
            if (hcOnly && !(item.partSet?.clubLevel > 0)) return false;
            if (newOnly && !newPartIds.has(item.id)) return false;

            return true;
        });
    }, [activeCategory, hcOnly, newOnly, newPartIds]);

    const articleCount = visibleItems.filter((item) => !item.isClear).length;

    // A set with a palette needs a colour before its thumbnails can be drawn.
    useEffect(() => {
        if (!activeCategory) return;

        const selectedPalettes = selectedColorParts?.[activeCategory.setType];

        if (!selectedPalettes || !selectedPalettes.length) selectEditorColor?.(activeCategory.setType, 0, getFirstSelectableColor?.(activeCategory.setType));
    }, [activeCategory, selectedColorParts, selectEditorColor, getFirstSelectableColor]);

    if (!activeCategory) {
        return <div className="nitro-avatar-editor__empty">{AvatarEditorText('avatareditor.empty', 'Nessun articolo disponibile.')}</div>;
    }

    const label = GetAvatarEditorLabel(activeCategory.setType);
    const hasColors = activeCategory.colorItems?.[0]?.length > 0;

    return (
        <div className="nitro-avatar-editor__model">
            <AvatarEditorGridHeader count={articleCount} label={label}>
                <button type="button" className={`nitro-avatar-editor__pill is-button${newOnly ? ' is-active' : ''}`} aria-pressed={newOnly} onClick={() => setNewOnly((value) => !value)}>
                    <FaMagic />
                    {AvatarEditorText('avatareditor.filter.new', 'Nuovi')}
                </button>
                {!hcDisabled && (
                    <button type="button" className={`nitro-avatar-editor__pill is-button${hcOnly ? ' is-active' : ''}`} aria-pressed={hcOnly} onClick={() => setHcOnly((value) => !value)}>
                        <FaCrown />
                        HC
                    </button>
                )}
            </AvatarEditorGridHeader>
            <div className="nitro-avatar-editor__grid">
                <AvatarEditorFigureSetView category={activeCategory} items={visibleItems} modelKey={modelKey} />
            </div>
            {hasColors && (
                <div className={`nitro-avatar-editor__colors${maxPaletteCount === 2 ? ' is-dual' : ''}`}>
                    <AvatarEditorColorPanelView
                        category={activeCategory}
                        label={`${AvatarEditorText('avatareditor.color.title', 'Colore')} ${label}`}
                        paletteIndex={0}
                    />
                    {maxPaletteCount === 2 && (
                        <AvatarEditorColorPanelView
                            category={activeCategory}
                            label={`${AvatarEditorText('avatareditor.color.title', 'Colore')} 2`}
                            paletteIndex={1}
                        />
                    )}
                </div>
            )}
        </div>
    );
};
