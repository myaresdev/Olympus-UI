/*
 * The room reaches the screen in two steps: drawn at 1x, blitted with nearest
 * sampling to the renderer resolution (an integer, 2 on a 125% laptop), then
 * fitted to its CSS box by the browser. A plain 320px <img> goes from 1x straight
 * to the device ratio instead: nearest leaves every fourth pixel doubled at 1.25,
 * bilinear goes uniformly soft. Painting the photo through the same two steps
 * makes it look like the room it was taken from.
 */
export interface PhotoBackingPlan {
    /** Backing store side, in device pixels. */
    device: number;
    /** Nearest-neighbour step, in image pixels; equals `device` when no second step is needed. */
    integer: number;
}

export const photoBackingPlan = (side: number, ratio: number): PhotoBackingPlan => {
    const safeRatio = (Number.isFinite(ratio) && ratio > 0) ? ratio : 1;
    const device = Math.max(1, Math.round(side * safeRatio));
    const integer = Math.max(device, side * Math.ceil(safeRatio));

    return { device, integer };
};

const nearestUpscale = (image: HTMLImageElement, side: number): HTMLCanvasElement => {
    const stage = document.createElement('canvas');

    stage.width = side;
    stage.height = side;

    const context = stage.getContext('2d');

    if (context) {
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, side, side);
    }

    return stage;
};

export const paintRoomPhoto = (canvas: HTMLCanvasElement, image: HTMLImageElement, side: number, ratio: number = window.devicePixelRatio): boolean => {
    if (!image.naturalWidth || !image.naturalHeight) return false;

    const { device, integer } = photoBackingPlan(side, ratio);

    if (canvas.width !== device) canvas.width = device;
    if (canvas.height !== device) canvas.height = device;

    const context = canvas.getContext('2d');

    if (!context) return false;

    context.clearRect(0, 0, device, device);

    if (integer === device) {
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, device, device);

        return true;
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(nearestUpscale(image, integer), 0, 0, device, device);

    return true;
};
