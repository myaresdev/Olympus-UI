import { FC } from 'react';
import { IAvatarEditorCategory, IAvatarEditorCategoryPartItem } from '../../../api';
import { useAvatarEditor } from '../../../hooks';
import { InfiniteGrid } from '../../../layout';
import { AvatarEditorFigureSetItemView } from './AvatarEditorFigureSetItemView';

export const AVATAR_EDITOR_TILE_MIN_WIDTH = 84;
export const AVATAR_EDITOR_TILE_HEIGHT = 96;
export const AVATAR_EDITOR_TILE_GAP = 8;

export const AvatarEditorFigureSetView: FC<{
    category: IAvatarEditorCategory;
    modelKey: string;
    items?: IAvatarEditorCategoryPartItem[];
}> = (props) => {
    const { category = null, modelKey = '', items = null } = props;
    const { selectedParts = null, layers = {}, selectEditorPart } = useAvatarEditor();

    // Every worn layer shows its tick; the active layer alone drives «none».
    const isPartItemSelected = (partItem: IAvatarEditorCategoryPartItem) => {
        if (!category || !category.setType || !selectedParts) return false;

        if (partItem.isClear) return !selectedParts[category.setType];

        return (layers[category.setType] ?? []).some((layer) => layer.partId === partItem.id);
    };

    return (
        <InfiniteGrid<IAvatarEditorCategoryPartItem>
            classicScrollbar
            columnCount={6}
            columnGap={AVATAR_EDITOR_TILE_GAP}
            estimateSize={AVATAR_EDITOR_TILE_HEIGHT + AVATAR_EDITOR_TILE_GAP}
            itemMinWidth={AVATAR_EDITOR_TILE_MIN_WIDTH}
            itemRender={(item: IAvatarEditorCategoryPartItem) => {
                if (!item) return null;

                return (
                    <AvatarEditorFigureSetItemView
                        isSelected={isPartItemSelected(item)}
                        modelKey={modelKey}
                        partItem={item}
                        setType={category.setType}
                        onClick={() => selectEditorPart(category.setType, item.partSet?.id ?? -1, modelKey)}
                    />
                );
            }}
            items={items ?? category.partItems}
            overscan={6}
            rowGap={AVATAR_EDITOR_TILE_GAP}
        />
    );
};
