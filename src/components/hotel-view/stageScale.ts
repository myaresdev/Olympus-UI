// The free space around a canvas is split in two and rounded to whole device pixels, so
// the canvas starts on a device pixel and the sharp rasters keep their 1:1 mapping. A
// canvas wider than the screen gets a negative offset: it stays centred and is cropped.
export const snapCentredOffset = (free: number, devicePixelRatio: number): number => {
    const half = free / 2;

    if (!(devicePixelRatio > 0)) return half;

    return Math.round(half * devicePixelRatio) / devicePixelRatio;
};

export const snapStageOffset = (free: number, devicePixelRatio: number): number => snapCentredOffset(Math.max(0, free), devicePixelRatio);
