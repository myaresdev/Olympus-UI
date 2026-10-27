// The free space around the stage is split in two and rounded to whole device pixels, so
// the canvases start on a device pixel and the sharp rasters keep their 1:1 mapping.
export const snapStageOffset = (free: number, devicePixelRatio: number): number => {
    const half = Math.max(0, free) / 2;

    if (!(devicePixelRatio > 0)) return half;

    return Math.round(half * devicePixelRatio) / devicePixelRatio;
};
