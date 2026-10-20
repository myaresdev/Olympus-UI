import { FC, useMemo } from 'react';
import { Flex, FlexProps } from './Flex';
import { ButtonSizeType, ColorVariantType } from './types';

export interface ButtonProps extends FlexProps {
    variant?: ColorVariantType;
    size?: ButtonSizeType;
    active?: boolean;
    disabled?: boolean;
    /** `none` keeps only the caller's classes: for buttons that carry their own skin (sliders, wired pickers...). */
    skin?: 'pill' | 'none';
}

const ACCENT_VARIANTS: ReadonlyArray<ColorVariantType> = ['primary', 'success'];
const DANGER_VARIANTS: ReadonlyArray<ColorVariantType> = ['danger'];

export const Button: FC<ButtonProps> = (props) => {
    const { variant = 'primary', size = 'sm', active = false, disabled = false, skin = 'pill', classNames = [], ...rest } = props;

    const getClassNames = useMemo(() => {
        const newClassNames: string[] = ['pointer-events-auto select-none'];

        if (skin === 'pill') {
            newClassNames.push('ui-pill');

            if (ACCENT_VARIANTS.includes(variant)) newClassNames.push('ui-pill--accent');
            if (DANGER_VARIANTS.includes(variant)) newClassNames.push('ui-pill--danger');
            if (size === 'sm') newClassNames.push('ui-pill--sm');
        }

        if (active) newClassNames.push('is-active');
        if (disabled) newClassNames.push('is-disabled', 'pointer-events-none');
        if (classNames.length) newClassNames.push(...classNames);

        return newClassNames;
    }, [variant, size, active, disabled, skin, classNames]);

    return <Flex center display="inline-flex" classNames={getClassNames} {...rest} />;
};
