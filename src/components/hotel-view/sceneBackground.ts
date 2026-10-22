// The scene background travels in `backgroundUrl` (VARCHAR 512 on the plugin
// side), so a solid colour or a gradient is stored as a CSS value and told apart
// from an image by its shape. Only strict hex colours are accepted so nothing
// else ends up inside the inline style.
export type SceneBackground =
    | { kind: 'none' }
    | { kind: 'image'; url: string }
    | { kind: 'solid'; color: string }
    | { kind: 'gradient'; angle: number; from: string; to: string };

export type SceneBackgroundKind = SceneBackground['kind'];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const GRADIENT = /^linear-gradient\(\s*(-?\d{1,3})deg\s*,\s*(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\s*,\s*(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\s*\)$/i;

export const DEFAULT_SCENE_COLOR = '#27afcf';

export const SOLID_PRESETS = ['#27afcf', '#1c7ed6', '#0b1c3d', '#3fb950', '#f2a93b', '#e5484d', '#a855f7', '#111827'];

export const GRADIENT_PRESETS: Array<{ angle: number; from: string; to: string }> = [
    { angle: 180, from: '#8fd3ff', to: '#27afcf' },
    { angle: 180, from: '#ffd27f', to: '#ff7a59' },
    { angle: 180, from: '#2b1055', to: '#7597de' },
    { angle: 160, from: '#0f2027', to: '#2c5364' },
    { angle: 135, from: '#f6d365', to: '#fda085' },
    { angle: 135, from: '#a1ffce', to: '#faffd1' },
    { angle: 180, from: '#000428', to: '#004e92' },
    { angle: 180, from: '#ff9a9e', to: '#fad0c4' }
];

export const isHexColor = (value: string) => HEX.test(value.trim());

const normalizeAngle = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;

export const parseSceneBackground = (value: string): SceneBackground => {
    const trimmed = value.trim();

    if (!trimmed) return { kind: 'none' };
    if (HEX.test(trimmed)) return { kind: 'solid', color: trimmed.toLowerCase() };

    const gradient = GRADIENT.exec(trimmed);

    if (gradient) return { kind: 'gradient', angle: normalizeAngle(Number(gradient[1])), from: gradient[2].toLowerCase(), to: gradient[3].toLowerCase() };

    return { kind: 'image', url: trimmed };
};

export const serializeSceneBackground = (background: SceneBackground): string => {
    switch (background.kind) {
        case 'none':
            return '';
        case 'image':
            return background.url;
        case 'solid':
            return background.color.toLowerCase();
        case 'gradient':
            return `linear-gradient(${normalizeAngle(background.angle)}deg, ${background.from.toLowerCase()}, ${background.to.toLowerCase()})`;
    }
};

// CSS `background-image` for the stage and the editor preview; the stage keeps
// its own base colour underneath, hence `none` for an empty value.
export const sceneBackgroundImage = (value: string, resolveImageUrl: (url: string) => string): string => {
    const background = parseSceneBackground(value);

    switch (background.kind) {
        case 'none':
            return 'none';
        case 'image':
            return `url("${resolveImageUrl(background.url)}")`;
        case 'solid':
            return `linear-gradient(${background.color}, ${background.color})`;
        case 'gradient':
            return serializeSceneBackground(background);
    }
};

// Starting point when the admin switches mode in the editor.
export const defaultSceneBackground = (kind: SceneBackgroundKind, current: SceneBackground): SceneBackground => {
    if (current.kind === kind) return current;

    switch (kind) {
        case 'none':
            return { kind: 'none' };
        case 'image':
            return { kind: 'image', url: '' };
        case 'solid':
            return { kind: 'solid', color: current.kind === 'gradient' ? current.from : DEFAULT_SCENE_COLOR };
        case 'gradient':
            return { kind: 'gradient', ...GRADIENT_PRESETS[0], ...(current.kind === 'solid' ? { to: current.color } : {}) };
    }
};
