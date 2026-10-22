/**
 * Canvas pixels per CSS pixel for a previewer drawn over the stage picture.
 *
 * At 1 the canvas is scaled up in CSS with nearest sampling, which a phone at 2-3x
 * turns into a staircase along every diagonal of the picture. Drawn at the device
 * ratio instead, the picture is sampled from its own pixels and the engine draws the
 * item at that same scale, so one engine pixel still covers one CSS pixel. Capped at
 * 3: beyond that the render texture costs more than the screen can show.
 *
 * Whole numbers only: at 1.25 or 1.5 every sprite texel would cover a pixel and a
 * fraction, and pixel art resampled that way loses its grid. Those ratios fall back to
 * 1 and the browser scales the finished canvas, exactly as it does for the room itself.
 */
export const GetPreviewResolution = (): number => Math.min(3, Math.max(1, Math.floor(window.devicePixelRatio || 1)));
