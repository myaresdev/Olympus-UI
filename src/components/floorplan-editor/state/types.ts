import type { IRoomAmbient } from '@olympus/renderer';

// `blocked` = void tile (no floor, serialized as 'x'). `occupied` = a tile with
// furniture on it (reported by the server): only a mark, the server settles the
// furni when the plan is saved. `locked` = an occupied tile that cannot be
// edited, for an external session that has nobody to move what stands on it.
export type Tile = { h: number; blocked: boolean; occupied?: boolean; locked?: boolean };

export type EntryDir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ThicknessLevel = 0 | 1 | 2 | 3;

export type Door = { x: number; y: number; dir: EntryDir };

// Mirrors the renderer's IRoomSurfaceStyle: alpha 0-100, tint -1 = none or 0xRRGGBB, backgroundColor -1 = stock black.
export type SurfaceStyle = { floorAlpha: number; floorTint: number; wallAlpha: number; wallTint: number; backgroundColor: number };

export type FloorActionMode = 'SET' | 'UNSET' | 'UP' | 'DOWN' | 'DOOR';

export type Brush = { h: number; action: FloorActionMode };

export type Selection = ReadonlySet<`${number},${number}`>;

export type Lease = {
    holder: number | null;
    me: boolean;
    expiresAt: number | null;
};

export type FloorplanState = {
    tiles: Tile[][];
    door: Door;
    thickness: { wall: ThicknessLevel; floor: ThicknessLevel };
    wallHeight: number;
    surface: SurfaceStyle;
    ambient: IRoomAmbient;
    brush: Brush;
    selection: Selection;
    squareSelect: boolean;
    lease: Lease;
    seq: number;
};

export type LocalSource = 'local' | 'remote';

export type FloorplanAction =
    | { type: 'PAINT_TILE'; row: number; col: number; h: number; source: LocalSource }
    | { type: 'ERASE_TILE'; row: number; col: number; source: LocalSource }
    | { type: 'ADJUST_HEIGHT'; row: number; col: number; delta: 1 | -1; source: LocalSource }
    | { type: 'SET_DOOR'; x: number; y: number; source: LocalSource }
    | { type: 'SET_DOOR_DIR'; dir: EntryDir; source: LocalSource }
    | { type: 'SET_THICKNESS'; wall?: ThicknessLevel; floor?: ThicknessLevel; source: LocalSource }
    | { type: 'SET_WALL_HEIGHT'; value: number; source: LocalSource }
    | { type: 'SET_SURFACE'; floorAlpha?: number; floorTint?: number; wallAlpha?: number; wallTint?: number; backgroundColor?: number; source: LocalSource }
    | { type: 'SET_AMBIENT'; ambient: IRoomAmbient; source: LocalSource }
    | { type: 'SET_OCCUPIED_TILES'; map: boolean[][]; locked?: boolean }
    | { type: 'BRUSH_SET'; h?: number; action?: FloorActionMode }
    | { type: 'SELECT_RECT'; from: [number, number]; to: [number, number] }
    | { type: 'SELECT_ALL' }
    | { type: 'CLEAR_SELECTION' }
    | { type: 'APPLY_BRUSH_TO_SELECTION'; source: LocalSource }
    | { type: 'SQUARE_SELECT_TOGGLE' }
    | { type: 'IMPORT_STRING'; raw: string; door?: Door; thickness?: { wall: ThicknessLevel; floor: ThicknessLevel }; wallHeight?: number; surface?: SurfaceStyle; ambient?: IRoomAmbient; source: LocalSource }
    | {
          type: 'APPLY_REMOTE_DIFF';
          diff: {
              tiles?: Array<{ row: number; col: number; h: number; blocked: boolean }>;
              door?: Door;
              thickness?: { wall: ThicknessLevel; floor: ThicknessLevel };
              wallHeight?: number;
          };
          seq: number;
          editorUserId: number;
      }
    | { type: 'APPLY_REMOTE_SNAPSHOT'; raw: string; door: Door; thickness: { wall: ThicknessLevel; floor: ThicknessLevel }; wallHeight: number; surface?: SurfaceStyle; ambient?: IRoomAmbient; seq: number };
