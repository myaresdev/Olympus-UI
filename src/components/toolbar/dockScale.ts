/* The dock cluster zooms with the viewport height (1x at 768px, capped at 1.5).
   Pixel art only survives whole-number zooms, so the value is snapped to the
   nearest step at which the hub face maps onto an integer number of device
   pixels: the face is a 46px source window shown in the 92px sphere, so it needs
   92 * scale * dpr to be a multiple of 46, i.e. steps of 1 / (2 * dpr). */

export const DOCK_SCALE_BASE_HEIGHT = 768;
export const DOCK_SCALE_MAX = 1.5;
export const DOCK_FACE_WINDOW = 46;
export const DOCK_HUB_SIZE = 92;

export interface DockScale {
    scale: number;
    /* Device pixels per source pixel of the hub face; the bitmap is baked at this factor. */
    faceFactor: number;
}

export const resolveDockScale = (viewportHeight: number, devicePixelRatio: number): DockScale => {
    const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const natural = Math.min(DOCK_SCALE_MAX, Math.max(1, viewportHeight / DOCK_SCALE_BASE_HEIGHT));
    const perStep = (DOCK_HUB_SIZE / DOCK_FACE_WINDOW) * dpr;
    const minFactor = Math.ceil(perStep - 1e-9);
    const maxFactor = Math.max(minFactor, Math.floor(DOCK_SCALE_MAX * perStep + 1e-9));
    const factor = Math.min(maxFactor, Math.max(minFactor, Math.round(natural * perStep)));

    return { scale: Math.round((factor / perStep) * 10000) / 10000, faceFactor: factor };
};
