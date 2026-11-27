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

// At least 8 samples across a sprite pixel, so its edges land within an eighth of its
// width: 8x8 per device pixel just above 1:1, fewer once a sprite pixel spans several.
const SAMPLES_PER_SPRITE_PIXEL = 8;
const MAX_HALVINGS = 3;
// The oversampled image is worked one tile at a time, so the sampling never depends on the
// artwork size. In one piece a 1120x960 piazza at 1.11 needs 85 megapixels; capped at 2x
// instead, its pixels came out 1 or 2 device pixels wide and every line zigzagged.
const TILE_WORK_SIDE = 2048;

export const sharpRasterPlan = (sourceWidth: number, sourceHeight: number, deviceFactor: number): SharpRasterPlan | null => {
    if (!(sourceWidth > 0) || !(sourceHeight > 0) || !(deviceFactor > 0)) return null;

    const width = Math.max(1, Math.round(sourceWidth * deviceFactor));
    const height = Math.max(1, Math.round(sourceHeight * deviceFactor));

    // Shrinking already averages, and the browser's smooth filter does it well.
    if (deviceFactor < 1) return { width, height, halvings: 0, smooth: true };
    // A whole factor is crisp with plain nearest neighbour.
    if (Number.isInteger(deviceFactor)) return { width, height, halvings: 0, smooth: false };

    let halvings = 1;

    while (halvings < MAX_HALVINGS && (1 << halvings) * deviceFactor < SAMPLES_PER_SPRITE_PIXEL) halvings++;

    return { width, height, halvings, smooth: false };
};

export const sharpRasterTiles = (plan: SharpRasterPlan) => {
    const side = TILE_WORK_SIDE >> plan.halvings;
    const tiles: { left: number; top: number; width: number; height: number }[] = [];

    for (let top = 0; top < plan.height; top += side) {
        for (let left = 0; left < plan.width; left += side) tiles.push({ left, top, width: Math.min(side, plan.width - left), height: Math.min(side, plan.height - top) });
    }

    return tiles;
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
    target.width = plan.width;
    target.height = plan.height;

    const output = target.getContext('2d');

    if (!output) return false;

    output.clearRect(0, 0, plan.width, plan.height);

    if (!plan.halvings) {
        output.imageSmoothingEnabled = plan.smooth;
        output.imageSmoothingQuality = 'high';
        output.drawImage(source, 0, 0, plan.width, plan.height);

        return true;
    }

    // One work canvas per halving: the first holds a tile at 2^halvings, the last at 2x.
    const work: CanvasRenderingContext2D[] = [];

    for (let level = 0; level < plan.halvings; level++) {
        const canvas = document.createElement('canvas');

        canvas.width = TILE_WORK_SIDE >> level;
        canvas.height = canvas.width;

        const context = canvas.getContext('2d');

        if (!context) return false;

        // A bilinear sample at exactly half size lands between two texels: a true 2x2 average.
        context.imageSmoothingEnabled = level > 0;
        context.imageSmoothingQuality = 'low';
        work.push(context);
    }

    output.imageSmoothingEnabled = true;
    output.imageSmoothingQuality = 'low';

    const oversample = 1 << plan.halvings;

    for (const tile of sharpRasterTiles(plan)) {
        // The whole image at the oversampled size, shifted so that this tile lands on the
        // canvas: every tile samples the same grid, and its margin holds the real neighbours.
        work[0].clearRect(0, 0, TILE_WORK_SIDE, TILE_WORK_SIDE);
        work[0].drawImage(source, -tile.left * oversample, -tile.top * oversample, plan.width * oversample, plan.height * oversample);

        for (let level = 1; level < plan.halvings; level++) {
            const side = TILE_WORK_SIDE >> level;

            work[level].clearRect(0, 0, side, side);
            work[level].drawImage(work[level - 1].canvas, 0, 0, side, side);
        }

        output.drawImage(work[plan.halvings - 1].canvas, 0, 0, tile.width * 2, tile.height * 2, tile.left, tile.top, tile.width, tile.height);
    }

    return true;
};
