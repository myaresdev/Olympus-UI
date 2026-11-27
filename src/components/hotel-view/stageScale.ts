// The free space before the stage is rounded to whole device pixels, so the canvases start
// on a device pixel and the sharp rasters keep their 1:1 mapping. `share` is the part of
// the free space left before the stage: half centres it, all of it rests it on the far edge.
export const snapStageOffset = (free: number, devicePixelRatio: number, share = 0.5): number => {
    const offset = Math.max(0, free) * share;

    if (!(devicePixelRatio > 0)) return offset;

    return Math.round(offset * devicePixelRatio) / devicePixelRatio;
};
