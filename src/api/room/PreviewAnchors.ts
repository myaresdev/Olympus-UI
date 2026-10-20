import { IRoomPreviewAnchor } from '@olympus/renderer';

/**
 * Where the room sits in a previewer drawn over the fixed stage picture
 * (catalog/preview-backdrop.webp), in the engine's own canvas offset.
 *
 * The picture's centre is not the middle of a tile but the top corner of the
 * bright one below it, and the previewer draws the item's tile around the
 * canvas centre - the offset is what puts that tile onto the bright one,
 * measured off the picture's grout lines. A wall item hangs above the floor
 * the picture shows, hence its own anchor.
 */
export const PREVIEW_FLOOR_ANCHOR: IRoomPreviewAnchor = { x: 11, y: 49 };
export const PREVIEW_WALL_ANCHOR: IRoomPreviewAnchor = { x: 58, y: 77 };
