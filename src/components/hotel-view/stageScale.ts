// Pixel art stays sharp only when one image pixel covers a whole number of device pixels,
// so the fit-to-viewport scale is snapped down to a multiple of 1/devicePixelRatio: a
// monitor at 100% gets 1x or 2x, Windows at 125% gets 0.8x or 1.6x, a browser zoomed to
// 90% gets 1.11x. Any other factor resamples every sprite into a blur (bilinear) or into
// uneven pixels (nearest neighbour). Below the first step the stage simply shrinks to fit:
// downsampling reads fine, blank bands around a tiny stage would not.
export const snapStageScale = (fit: number, devicePixelRatio: number): number => {
    if (!(fit > 0)) return 1;
    if (!(devicePixelRatio > 0)) return fit;

    const snapped = Math.floor((fit * devicePixelRatio) + 1e-6) / devicePixelRatio;

    return snapped > 0 ? snapped : fit;
};

// The free space around the stage is split in two and rounded to whole device pixels: a
// half-pixel offset blurs an otherwise 1:1 image just like a fractional scale does.
export const snapStageOffset = (free: number, devicePixelRatio: number): number => {
    const half = Math.max(0, free) / 2;

    if (!(devicePixelRatio > 0)) return half;

    return Math.round(half * devicePixelRatio) / devicePixelRatio;
};

// A sprite drawn at a fractional size (an editor scale of 145%, a Hall of Fame rank at 130%)
// can be neither crisp nor even: nearest neighbour makes some pixels wider than others,
// bilinear smears every edge. The bitmap is pre-scaled with nearest neighbour to the next
// whole factor of the final device size, so the browser only ever shrinks it a little with
// smoothing: blocky pixels stay blocks and each edge blends over one device pixel at most.
export const sharpPixelScale = (deviceFactor: number): number => {
    if (!(deviceFactor > 1 + 1e-3)) return 1;

    return Math.ceil(deviceFactor - 1e-3);
};
