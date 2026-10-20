import { IPartColor } from '@olympus/renderer';
import { FC } from 'react';
import { IAvatarEditorCategory } from '../../../api';
import { useAvatarEditor } from '../../../hooks';
import { AvatarEditorPaletteSetItem } from './AvatarEditorPaletteSetItemView';

export const AvatarEditorPaletteSetView: FC<{
    category: IAvatarEditorCategory;
    paletteIndex: number;
}> = (props) => {
    const { category = null, paletteIndex = -1 } = props;
    const { selectedColorParts = null, selectEditorColor = null } = useAvatarEditor();

    const selectedColorPart = selectedColorParts?.[category?.setType]?.[paletteIndex] ?? null;
    const isPartColorSelected = (partColor: IPartColor) => !!selectedColorPart && selectedColorPart.id === partColor.id;

    return (
        <div className="nitro-avatar-editor__swatches">
            {category.colorItems[paletteIndex].map((item) => (
                <AvatarEditorPaletteSetItem
                    key={item.id}
                    isSelected={isPartColorSelected(item)}
                    partColor={item}
                    onClick={() => selectEditorColor(category.setType, paletteIndex, item.id)}
                />
            ))}
        </div>
    );
};
