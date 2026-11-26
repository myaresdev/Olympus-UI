export {
    COLORMAP,
    FloorAction,
    HEIGHT_SCHEME,
    MAX_NUM_TILE_PER_AXIS,
    TILE_SIZE
} from '@olympus/renderer';

import { SurfaceStyle } from './types';

export const MIN_WALL_HEIGHT = 0;
export const MAX_WALL_HEIGHT = 16;
export const HEIGHT_BRUSH_MIN = 0;
export const HEIGHT_BRUSH_MAX = 26;

export const EMPTY_DOOR = { x: 0, y: 0, dir: 2 as const };

/** One colour for the users' figures, on the flat grid and in the 3D preview. */
export const AVATAR_MARKER_COLOR = '#f97316';

export const SURFACE_TINT_NONE = -1;
export const DEFAULT_SURFACE: SurfaceStyle = { floorAlpha: 100, floorTint: SURFACE_TINT_NONE, wallAlpha: 100, wallTint: SURFACE_TINT_NONE, backgroundColor: SURFACE_TINT_NONE };
