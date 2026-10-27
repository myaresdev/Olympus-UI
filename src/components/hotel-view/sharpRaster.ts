// The hotel view fills the screen with one fractional scale (1.11 on a 1916x913 viewport),
// and the editor adds its own (an avatar at 145%). Pixel art drawn at such a size by the
// browser is either uneven (nearest neighbour) or smeared (bilinear), and Chrome's mipmaps
// undo any pre-scaling trick. So the sprite is rasterised here at the exact device size by
// area sampling: each device pixel takes the average of the sprite pixels it covers, which
// keeps every interior pixel exact and blends only the device pixels on a sprite edge.
// The result is shown 1:1, so the browser never resamples it again.
//
// Avatars skip the blending (pixelArtPlan): plain nearest neighbour at the exact device size,
// so the editor scale stays gradual and every device pixel is a sprite colour, never a mix.

export interface SharpRasterPlan {
    width: number;
    height: number;
    // Nearest-neighbour upscale to 2^halvings times the target, then exact 2x2 averages.
    halvings: number;
    smooth: boolean;
}

const MAX_OVERSAMPLED_PIXELS = 16_000_000;
const MAX_HALVINGS = 3;

export const sharpRasterPlan = (sourceWidth: number, sourceHeight: number, deviceFactor: number): SharpRasterPlan | null => {
    if (!(sourceWidth > 0) || !(sourceHeight > 0) || !(deviceFactor > 0)) return null;

    const width = Math.max(1, Math.round(sourceWidth * deviceFactor));
    const height = Math.max(1, Math.round(sourceHeight * deviceFactor));

    // Shrinking already averages, and the browser's smooth filter does it well.
    if (deviceFactor < 1) return { width, height, halvings: 0, smooth: true };
    // A whole factor is crisp with plain nearest neighbour.
    if (Number.isInteger(deviceFactor)) return { width, height, halvings: 0, smooth: false };

    let halvings = MAX_HALVINGS;

    while (halvings > 1 && (width << halvings) * (height << halvings) > MAX_OVERSAMPLED_PIXELS) halvings--;

    return { width, height, halvings, smooth: false };
};

// Device pixels per sprite pixel of an avatar at 100%: the stage's device scale rounded to a
// whole number, so 100%, 200%... draw exact squares on every screen and the editor scale
// stays gradual between them.
export const spriteBaseFactor = (stageDeviceScale: number) => (stageDeviceScale > 0 ? Math.max(1, Math.round(stageDeviceScale)) : 1);

// On a fractional factor the sprite pixels come out 1 or 2 device pixels wide (n or n+1),
// the price of a gradual size with hard edges; a whole factor gives exact squares.
export const pixelArtPlan = (sourceWidth: number, sourceHeight: number, deviceFactor: number): SharpRasterPlan | null => {
    const plan = sharpRasterPlan(sourceWidth, sourceHeight, deviceFactor);

    return plan && { ...plan, halvings: 0, smooth: false };
};

// Local CSS pixels per device pixel of the raster: the element is sized with this so that
// the ancestors' scale and the devicePixelRatio map it back to exactly one device pixel.
export const sharpRasterCssSize = (plan: SharpRasterPlan, cssScale: number, deviceFactor: number) => ({
    width: (plan.width * cssScale) / deviceFactor,
    height: (plan.height * cssScale) / deviceFactor
});

export const drawSharpRaster = (source: CanvasImageSource, plan: SharpRasterPlan, target: HTMLCanvasElement): boolean => {
    let width = plan.width << plan.halvings;
    let height = plan.height << plan.halvings;
    let current: HTMLCanvasElement = plan.halvings ? document.createElement('canvas') : target;

    current.width = width;
    current.height = height;

    const first = current.getContext('2d');

    if (!first) return false;

    first.imageSmoothingEnabled = plan.smooth;
    first.imageSmoothingQuality = 'high';
    first.clearRect(0, 0, width, height);
    first.drawImage(source, 0, 0, width, height);

    for (let step = 0; step < plan.halvings; step++) {
        const next = step === plan.halvings - 1 ? target : document.createElement('canvas');

        width /= 2;
        height /= 2;
        next.width = width;
        next.height = height;

        const context = next.getContext('2d');

        if (!context) return false;

        // A bilinear sample at exactly half size lands between two texels: a true 2x2 average.
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'low';
        context.clearRect(0, 0, width, height);
        context.drawImage(current, 0, 0, width, height);
        current = next;
    }

    return true;
};
