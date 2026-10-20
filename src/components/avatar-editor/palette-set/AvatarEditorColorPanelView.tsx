import { EncodeCustomColorId, IPartColor } from '@olympus/renderer';
import { ChangeEvent, CSSProperties, FC, useEffect, useMemo, useRef } from 'react';
import { FaEyeDropper } from 'react-icons/fa';
import { ColorUtils, CreateLinkEvent, GetClubMemberLevel, IAvatarEditorCategory } from '../../../api';
import { useAvatarEditor } from '../../../hooks';
import { AvatarEditorText } from '../AvatarEditorLabels';
import { AvatarEditorPaletteSetView } from './AvatarEditorPaletteSetView';
import { createThrottledApplier, ThrottledApplier } from './throttledApplier';

const hexToRgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

// Hue and the two other HSL channels, 0-360 / 0-1 / 0-1.
const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
    const red = r / 255;
    const green = g / 255;
    const blue = b / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const lightness = (max + min) / 2;
    const delta = max - min;

    if (!delta) return [0, 0, lightness];

    const saturation = delta / (1 - Math.abs(2 * lightness - 1));
    let hue = 0;

    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;

    return [(hue * 60 + 360) % 360, saturation, lightness];
};

const COLOR_APPLY_INTERVAL_MS = 150;

interface ColorPick {
    rgb: [number, number, number];
    exact: boolean;
}

const hslToRgb = (hue: number, saturation: number, lightness: number): [number, number, number] => {
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const segment = hue / 60;
    const x = chroma * (1 - Math.abs((segment % 2) - 1));
    const match = lightness - chroma / 2;
    const [r, g, b] =
        segment < 1
            ? [chroma, x, 0]
            : segment < 2
              ? [x, chroma, 0]
              : segment < 3
                ? [0, chroma, x]
                : segment < 4
                  ? [0, x, chroma]
                  : segment < 5
                    ? [x, 0, chroma]
                    : [chroma, 0, x];

    return [Math.round((r + match) * 255), Math.round((g + match) * 255), Math.round((b + match) * 255)];
};

export const findNearestColor = (rgb: [number, number, number], colors: IPartColor[]): IPartColor | null => {
    const [r, g, b] = rgb;
    const maxLevel = GetClubMemberLevel();
    let nearest: IPartColor | null = null;
    let minDist = Infinity;

    for (const color of colors) {
        if (color.clubLevel > maxLevel) continue;

        const dist = (r - ((color.rgb >> 16) & 0xff)) ** 2 + (g - ((color.rgb >> 8) & 0xff)) ** 2 + (b - (color.rgb & 0xff)) ** 2;

        if (dist < minDist) {
            minDist = dist;
            nearest = color;
        }
    }

    return nearest;
};

/**
 * One colour block of the mockup: the current colour as a big round swatch with
 * its hex, a picker that snaps to the nearest palette colour, the palette as
 * round swatches and a hue slider that keeps the current saturation and
 * lightness while it walks the palette.
 */
export const AvatarEditorColorPanelView: FC<{
    category: IAvatarEditorCategory;
    paletteIndex: number;
    label: string;
}> = (props) => {
    const { category = null, paletteIndex = 0, label = '' } = props;
    const { selectedColorParts = null, selectEditorColor = null } = useAvatarEditor();
    const inputRef = useRef<HTMLInputElement>(null);
    const hasHC = GetClubMemberLevel() > 0;
    const colors = category?.colorItems?.[paletteIndex] ?? [];

    const selectedColor = selectedColorParts?.[category?.setType]?.[paletteIndex] ?? null;
    const hexColor = useMemo(() => ColorUtils.makeColorNumberHex((selectedColor?.rgb ?? 0) & 0xffffff), [selectedColor]);
    const [hue, saturation, lightness] = useMemo(() => rgbToHsl(...hexToRgb(hexColor)), [hexColor]);

    const applyColorRef = useRef<(pick: ColorPick) => void>(null);

    // The picker keeps the exact colour (encoded in the id); the hue slider walks the palette.
    applyColorRef.current = ({ rgb, exact }) => {
        const colorId = exact ? EncodeCustomColorId((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]) : findNearestColor(rgb, colors)?.id ?? null;

        if (colorId === null || colorId === selectedColor?.id) return;

        selectEditorColor?.(category.setType, paletteIndex, colorId);
    };

    // The native picker fires on every pointer move and each colour change redraws
    // the stage plus every tile of the grid, so the events are coalesced.
    const applierRef = useRef<ThrottledApplier<ColorPick>>(null);

    if (!applierRef.current) applierRef.current = createThrottledApplier((pick) => applyColorRef.current?.(pick), COLOR_APPLY_INTERVAL_MS);

    useEffect(() => () => applierRef.current.dispose(), []);

    const selectNearest = (rgb: [number, number, number]) => applierRef.current.push({ rgb, exact: false });

    const onPickerChange = (event: ChangeEvent<HTMLInputElement>) => applierRef.current.push({ rgb: hexToRgb(event.target.value), exact: true });

    // A grey palette has no hue to speak of: give the slider something to move.
    const onHueChange = (event: ChangeEvent<HTMLInputElement>) => selectNearest(hslToRgb(Number(event.target.value), Math.max(saturation, 0.35), lightness));

    const openPicker = () => (hasHC ? inputRef.current?.click() : CreateLinkEvent('habboUI/open/hccenter'));

    if (!category || !colors.length) return null;

    return (
        <section className="nitro-avatar-editor__color" aria-label={label}>
            <header className="nitro-avatar-editor__section-title">{label}</header>
            <div className="nitro-avatar-editor__color-body">
                <div className="nitro-avatar-editor__color-current">
                    <span className="nitro-avatar-editor__color-swatch" style={{ '--swatch-color': hexColor } as CSSProperties} />
                    <span className="nitro-avatar-editor__pill is-mono">{hexColor}</span>
                    <button type="button" className="nitro-avatar-editor__pill is-button" onClick={openPicker}>
                        <FaEyeDropper />
                        {AvatarEditorText('avatareditor.color.custom', 'Personalizzato')}
                        <input ref={inputRef} type="color" tabIndex={-1} value={hexColor} onChange={onPickerChange} />
                    </button>
                </div>
                <div className="nitro-avatar-editor__color-palette">
                    <AvatarEditorPaletteSetView category={category} paletteIndex={paletteIndex} />
                    <input
                        type="range"
                        className="nitro-avatar-editor__hue"
                        aria-label={AvatarEditorText('avatareditor.color.hue', 'Tonalità')}
                        min={0}
                        max={359}
                        step={1}
                        value={Math.round(hue)}
                        onChange={onHueChange}
                    />
                </div>
            </div>
        </section>
    );
};
