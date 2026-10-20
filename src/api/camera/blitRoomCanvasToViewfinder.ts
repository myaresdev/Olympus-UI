import { GetRenderer, GetRoomEngine, NitroRectangle, TextureUtils } from '@olympus/renderer';

/**
 * AIR CameraViewFinder.update() snapshots the room display object
 * (snapshotRoomCanvasToBitmap), not the WebGL backbuffer. Copying
 * GetRenderer().canvas every animation frame flickers because the
 * drawing buffer is cleared after present.
 *
 * generateTexture.frame is in the room master's local pixels. Map the
 * viewfinder from CSS into that space: canvas.width / resolution is the
 * logical renderer size (not the backing-store scale), then invert the
 * master's world transform when it is not identity.
 *
 * Pass explicit width/height (AIR 320×320 / 110×110) so a subpixel CSS
 * rect cannot resize and clear the 2D canvas.
 */
const toMasterLocal = (master: { worldTransform?: { applyInverse?: (point: { x: number; y: number }) => { x: number; y: number } } }, screenX: number, screenY: number): { x: number; y: number } =>
{
    const inverse = master?.worldTransform?.applyInverse;

    if(typeof inverse === 'function')
    {
        const point = inverse.call(master.worldTransform, { x: screenX, y: screenY });

        return { x: point.x, y: point.y };
    }

    return { x: screenX, y: screenY };
};

/* The room is drawn on canvas 1 (the id the capture view also passes to
   createTextureFromRoom). The engine's "active" canvas is only assigned by the
   first mouse event on the room, so it is still -1 for a player who opens the
   camera without having hovered the room. */
const ROOM_CANVAS_ID = 1;

/**
 * The buffer is anchored on the centre of the frame, not its top-left corner: when the
 * phone is zoomed down to fit a laptop the frame on screen is smaller than the 320px the
 * photo keeps, and the picture should grow evenly around what the player framed.
 */
export const anchorBufferOnFrame = (frame: { left: number; top: number; width: number; height: number }, bufferWidth: number, bufferHeight: number): { left: number; top: number } =>
({
    left: frame.left + ((frame.width - bufferWidth) / 2),
    top: frame.top + ((frame.height - bufferHeight) / 2)
});

const getRoomMaster = () =>
{
    const roomEngine = GetRoomEngine();

    if(!roomEngine) return null;

    const canvas = roomEngine.getRoomInstanceRenderingCanvas?.(roomEngine.activeRoomId, ROOM_CANVAS_ID) ?? roomEngine.getActiveRoomInstanceRenderingCanvas?.();

    return canvas?.master ?? null;
};

export const getViewfinderRoomFrame = (target: Element | null, width?: number, height?: number): InstanceType<typeof NitroRectangle> | null =>
{
    if(!target) return null;

    try
    {
        const master = getRoomMaster();
        const renderer = GetRenderer();
        const source = renderer?.canvas as HTMLCanvasElement | undefined;

        if(!master || !source) return null;

        const srcRect = source.getBoundingClientRect();
        const dstRect = target.getBoundingClientRect();

        if(srcRect.width <= 0 || srcRect.height <= 0 || dstRect.width <= 0 || dstRect.height <= 0) return null;

        const bufferWidth = width ?? Math.max(1, Math.round(dstRect.width));
        const bufferHeight = height ?? Math.max(1, Math.round(dstRect.height));
        const resolution = Number(renderer?.resolution) || 1;
        const logicalWidth = (source.width > 0) ? (source.width / resolution) : srcRect.width;
        const logicalHeight = (source.height > 0) ? (source.height / resolution) : srcRect.height;
        const scaleX = logicalWidth / srcRect.width;
        const scaleY = logicalHeight / srcRect.height;
        const anchor = anchorBufferOnFrame(dstRect, bufferWidth, bufferHeight);
        const screenX = (anchor.left - srcRect.left) * scaleX;
        const screenY = (anchor.top - srcRect.top) * scaleY;
        const screenW = bufferWidth * scaleX;
        const screenH = bufferHeight * scaleY;
        const topLeft = toMasterLocal(master, screenX, screenY);
        const bottomRight = toMasterLocal(master, screenX + screenW, screenY + screenH);
        const x = Math.round(Math.min(topLeft.x, bottomRight.x));
        const y = Math.round(Math.min(topLeft.y, bottomRight.y));
        const frameWidth = Math.max(1, Math.round(Math.abs(bottomRight.x - topLeft.x)));
        const frameHeight = Math.max(1, Math.round(Math.abs(bottomRight.y - topLeft.y)));

        return new NitroRectangle(x, y, frameWidth, frameHeight);
    }
    catch
    {
        return null;
    }
};

export const blitRoomCanvasToViewfinder = (target: HTMLCanvasElement | null, width?: number, height?: number): boolean =>
{
    if(!target) return false;
    if((typeof document !== 'undefined') && document.hidden) return false;

    try
    {
        const master = getRoomMaster();
        const frame = getViewfinderRoomFrame(target, width, height);

        if(!master || !frame) return false;

        const bufferWidth = width ?? frame.width;
        const bufferHeight = height ?? frame.height;

        if(target.width !== bufferWidth) target.width = bufferWidth;
        if(target.height !== bufferHeight) target.height = bufferHeight;

        const snapshot = TextureUtils.generateTexture({
            target: master,
            frame,
            resolution: 1
        });

        if(!snapshot) return false;

        const extracted = TextureUtils.generateCanvas(snapshot) as CanvasImageSource | undefined;

        snapshot.destroy?.(true);

        const context = target.getContext('2d');

        if(!context || !extracted) return false;

        context.imageSmoothingEnabled = false;
        context.fillStyle = '#000000';
        context.fillRect(0, 0, bufferWidth, bufferHeight);
        context.drawImage(extracted, 0, 0, bufferWidth, bufferHeight);

        return true;
    }
    catch
    {
        return false;
    }
};
