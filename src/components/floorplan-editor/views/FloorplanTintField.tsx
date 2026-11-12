import { CSSProperties, FC } from 'react';
import { FaTimes } from 'react-icons/fa';
import { SURFACE_TINT_NONE } from '../state/constants';
import { floorplanText as text } from './floorplanText';

type Props = {
    tint: number;
    testIdPrefix: string;
    onTint: (tint: number) => void;
    label?: string;
    unsetLabel?: string;
    clearLabel?: string;
    // What an unset field actually shows; without it the swatch is struck through.
    unsetColor?: string;
};

const tintToHex = (tint: number, unsetColor: string): string => (tint < 0 ? unsetColor : `#${(tint & 0xffffff).toString(16).padStart(6, '0')}`);
const hexToTint = (hex: string): number => {
    const n = parseInt(hex.replace('#', ''), 16);
    return Number.isFinite(n) ? n & 0xffffff : SURFACE_TINT_NONE;
};

export const FloorplanTintField: FC<Props> = ({ tint, testIdPrefix, onTint, label, unsetLabel, clearLabel, unsetColor }) => {
    const unset = tint === SURFACE_TINT_NONE;
    const hex = tintToHex(tint, unsetColor ?? '#ffffff');
    const tintLabel = label ?? text('tint', 'Tinta');
    const clear = clearLabel ?? text('tint.clear', 'Rimuovi tinta');

    return (
        <div className="nitro-floorplan-editor__field">
            <span className="nitro-floorplan-editor__label">{tintLabel}</span>
            <div className="nitro-floorplan-editor__tint">
                <label className={`nitro-floorplan-editor__swatch${unset && !unsetColor ? ' is-unset' : ''}`} style={{ '--floorplan-swatch': hex } as CSSProperties}>
                    <input type="color" value={hex} data-testid={`${testIdPrefix}-tint`} aria-label={tintLabel} onChange={(e) => onTint(hexToTint(e.target.value))} />
                </label>
                <span className="nitro-floorplan-editor__value nitro-floorplan-editor__value--tint">{unset ? (unsetLabel ?? text('tint.none', 'Nessuna')) : hex.toUpperCase()}</span>
                {!unset && (
                    <button
                        type="button"
                        data-testid={`${testIdPrefix}-tint-clear`}
                        className="nitro-floorplan-editor__stepper-button"
                        title={clear}
                        aria-label={clear}
                        onClick={() => onTint(SURFACE_TINT_NONE)}
                    >
                        <FaTimes />
                    </button>
                )}
            </div>
        </div>
    );
};
