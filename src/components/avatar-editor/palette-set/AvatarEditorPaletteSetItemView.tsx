import { IPartColor } from '@olympus/renderer';
import { ButtonHTMLAttributes, CSSProperties, FC } from 'react';
import { ColorUtils, GetClubMemberLevel, GetConfigurationValue } from '../../../api';

export const AvatarEditorPaletteSetItem: FC<
    {
        partColor: IPartColor;
        isSelected: boolean;
    } & ButtonHTMLAttributes<HTMLButtonElement>
> = (props) => {
    const { partColor = null, isSelected = false, className = '', style = {}, ...rest } = props;

    if (!partColor) return null;

    const isHC = !GetConfigurationValue<boolean>('hc.disabled', false) && partColor.clubLevel > 0;
    const isLocked = isHC && GetClubMemberLevel() < partColor.clubLevel;
    const hex = ColorUtils.makeColorNumberHex(partColor.rgb & 0xffffff);

    return (
        <button
            type="button"
            aria-pressed={isSelected}
            title={hex}
            className={`nitro-avatar-editor__swatch${isSelected ? ' is-selected' : ''}${isLocked ? ' is-locked' : ''}${isHC ? ' is-hc' : ''}${
                className ? ` ${className}` : ''
            }`}
            style={{ ...(style as CSSProperties), '--swatch-color': hex } as CSSProperties}
            {...rest}
        />
    );
};
