export const STAGE_FIGURE_CANVAS_HEIGHT = 130;
export const STAGE_FIGURE_MAX_HEIGHT = 270;
/* The default stage is 296px tall; the 26px it keeps over the figure's canvas
   are the inset a shorter stage keeps too (see the short-window container query
   in FlatAvatarEditor.css). */
export const STAGE_FIGURE_INSET = 296 - STAGE_FIGURE_MAX_HEIGHT;

export const getStageFigureMaxHeight = (stageHeight: number): number => {
    return (stageHeight > 0) ? (stageHeight - STAGE_FIGURE_INSET) : STAGE_FIGURE_MAX_HEIGHT;
};

/* The room draws the figure at 2x, but a 2x CSS scale on a 125% screen is 2.5
   device pixels per sprite pixel: rows come out alternately 2 and 3 wide and the
   sprite looks grainy. Pick the whole number of device pixels per sprite pixel
   nearest to 2x, stepping down until the canvas fits the stage. */
export const getStageFigureDevicePixels = (devicePixelRatio: number, maxHeight: number = STAGE_FIGURE_MAX_HEIGHT): number => {
    const dpr = (devicePixelRatio > 0) ? devicePixelRatio : 1;
    let devicePixels = Math.max(2, Math.round(2 * dpr));

    while ((devicePixels > 1) && ((STAGE_FIGURE_CANVAS_HEIGHT * devicePixels) / dpr > maxHeight)) devicePixels--;

    return devicePixels;
};

export const getStageFigureScale = (devicePixelRatio: number): number => {
    const dpr = (devicePixelRatio > 0) ? devicePixelRatio : 1;

    return getStageFigureDevicePixels(dpr) / dpr;
};
