import { GetRenderer, GetRoomEngine, IRoomObjectSpriteVisualization, RoomObjectCategory } from '@olympus/renderer';

/**
 * Where the drawn head of an avatar is, relative to the object's screen location
 * (the tile point ContextMenuView centres on). The bounding box is the whole avatar
 * canvas: ~36px of air above a bare head, and the head itself is drawn off the tile
 * centre by a few px depending on direction and hair, so a popup centred on the box
 * looks off. Reading the avatar texture once per generated image gives the real head.
 */
export interface AvatarHeadAnchor {
    /* Head centre, px right of the object's screen location. */
    offsetX: number;
    /* Top of the drawn head, px above the object's screen location. */
    top: number;
}

/* Hair and hats included: the widest of these rows below the first drawn one is
   the head's centre line. */
const HEAD_ROWS = 34;
const ALPHA_MIN = 32;
/* A new texture every frame (walking, waving) would read the GPU back every
   frame: while that happens, reuse the last answer for a while. */
const REREAD_INTERVAL_MS = 120;

interface TextureAnchor {
    offsetX: number;
    top: number;
}

const byTextureSource = new WeakMap<object, TextureAnchor>();
let lastRead = 0;
let lastAnchor: TextureAnchor = null;

const readTexture = (texture: { source: object; width: number; height: number }): TextureAnchor => {
    const cached = byTextureSource.get(texture.source);

    if (cached) return cached;

    const now = Date.now();

    if (lastAnchor && now - lastRead < REREAD_INTERVAL_MS) return lastAnchor;

    lastRead = now;

    const { pixels, width, height } = GetRenderer().texture.getPixels(texture as never);
    let firstRow = -1;
    let widest = -1;
    let left = 0;
    let right = 0;

    for (let y = 0; y < height; y++) {
        let rowLeft = -1;
        let rowRight = -1;

        for (let x = 0; x < width; x++) {
            if (pixels[(y * width + x) * 4 + 3] < ALPHA_MIN) continue;

            if (rowLeft < 0) rowLeft = x;
            rowRight = x;
        }

        if (rowLeft < 0) continue;
        if (firstRow < 0) firstRow = y;
        if (y - firstRow >= HEAD_ROWS) break;

        const rowWidth = rowRight - rowLeft;

        if (rowWidth > widest) {
            widest = rowWidth;
            left = rowLeft;
            right = rowRight;
        }
    }

    if (firstRow < 0) return null;

    const anchor: TextureAnchor = { offsetX: (left + right + 1) / 2, top: firstRow };

    byTextureSource.set(texture.source, anchor);
    lastAnchor = anchor;

    return anchor;
};

export const GetAvatarHeadAnchor = (roomId: number, objectId: number, canvasId = 1): AvatarHeadAnchor => {
    const roomEngine = GetRoomEngine();
    const roomObject = roomEngine.getRoomObject(roomId, objectId, RoomObjectCategory.UNIT);
    const sprite = (roomObject?.visualization as IRoomObjectSpriteVisualization)?.getSprite?.(0);
    const texture = sprite?.texture;

    if (!texture?.source || !texture.width || !texture.height) return null;

    let inTexture: TextureAnchor = null;

    try {
        inTexture = readTexture(texture);
    } catch {
        return null;
    }

    if (!inTexture) return null;

    const scale = roomEngine.getRoomInstanceRenderingCanvasScale(roomId, canvasId) || 1;

    return {
        offsetX: (sprite.offsetX + inTexture.offsetX) * scale,
        top: -(sprite.offsetY + inTexture.top) * scale
    };
};
