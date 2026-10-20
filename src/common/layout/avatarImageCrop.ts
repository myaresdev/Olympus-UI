export interface OpaqueBounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

export const findOpaqueBounds = (pixels: Uint8ClampedArray, width: number, height: number): OpaqueBounds => {
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (pixels[(y * width + x) * 4 + 3] === 0) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
        }
    }

    if (right < left || bottom < top) return { x: 0, y: 0, width, height };
    return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
};

/**
 * Padding that keeps a square head inside a round `size` thumbnail: the circle only
 * contains the square inscribed in it, anything wider gets its corners (the hair) cut.
 */
export const inscribedHeadPadding = (size: number) => Math.floor((size * (1 - Math.SQRT1_2)) / 2);

export const fitBoundsIntoSquare = (bounds: OpaqueBounds, size: number = 22, padding: number = 1): OpaqueBounds => {
    const availableSize = Math.max(1, size - padding * 2);
    // Pixel art is never stretched: a head that already fits stays at its own size.
    const scale = Math.min(1, availableSize / bounds.width, availableSize / bounds.height);
    const width = Math.max(1, Math.round(bounds.width * scale));
    const height = Math.max(1, Math.round(bounds.height * scale));

    return { x: Math.floor((size - width) / 2), y: Math.floor((size - height) / 2), width, height };
};

/**
 * Crops the transparent border off an image at native resolution (no
 * scaling). Full-body avatar canvases are 90x130 with the figure occupying
 * only part of it — and not always centered — so tile layouts that
 * object-fit the raw canvas end up with tiny, drifting figures. Returns the
 * original url unchanged when nothing can be cropped.
 */
export const cropOpaqueBoundsImageUrl = (imageUrl: string, padding: number = 2): Promise<string> =>
    new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
            try {
                const source = document.createElement('canvas');
                source.width = image.naturalWidth;
                source.height = image.naturalHeight;
                const sourceContext = source.getContext('2d', { willReadFrequently: true });
                if (!sourceContext) return resolve(imageUrl);
                sourceContext.drawImage(image, 0, 0);
                const bounds = findOpaqueBounds(sourceContext.getImageData(0, 0, source.width, source.height).data, source.width, source.height);
                const x = Math.max(0, bounds.x - padding);
                const y = Math.max(0, bounds.y - padding);
                const width = Math.min(source.width - x, bounds.width + padding * 2);
                const height = Math.min(source.height - y, bounds.height + padding * 2);
                if (width >= source.width && height >= source.height) return resolve(imageUrl);
                const output = document.createElement('canvas');
                output.width = width;
                output.height = height;
                const outputContext = output.getContext('2d');
                if (!outputContext) return resolve(imageUrl);
                outputContext.imageSmoothingEnabled = false;
                outputContext.drawImage(source, x, y, width, height, 0, 0, width, height);
                resolve(output.toDataURL('image/png'));
            } catch {
                resolve(imageUrl);
            }
        };
        image.onerror = () => resolve(imageUrl);
        image.src = imageUrl;
    });

/* Whole device pixels per sprite pixel, drawn once here, so the browser shows
   the bitmap 1:1 and never gets to pick a filter: Chrome resamples a
   `pixelated` background bilinearly on fractional-DPR screens. */
export const upscaleImageUrlNearest = (imageUrl: string, factor: number): Promise<string> =>
    new Promise((resolve) => {
        if (!(factor > 1) || factor % 1) return resolve(imageUrl);
        const image = new Image();
        image.onload = () => {
            try {
                const output = document.createElement('canvas');
                output.width = image.naturalWidth * factor;
                output.height = image.naturalHeight * factor;
                const context = output.getContext('2d');
                if (!context) return resolve(imageUrl);
                context.imageSmoothingEnabled = false;
                context.drawImage(image, 0, 0, output.width, output.height);
                resolve(output.toDataURL('image/png'));
            } catch {
                resolve(imageUrl);
            }
        };
        image.onerror = () => resolve(imageUrl);
        image.src = imageUrl;
    });

/** device pixels per CSS pixel the compact head bitmap is rendered for; CSS shows it at targetSize */
export const COMPACT_HEAD_OVERSAMPLE = 2;

export const cropTransparentImageUrl = (imageUrl: string, targetSize: number = 22, padding: number = 1): Promise<string> =>
    new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
            try {
                const source = document.createElement('canvas');
                source.width = image.naturalWidth;
                source.height = image.naturalHeight;
                const sourceContext = source.getContext('2d', { willReadFrequently: true });
                if (!sourceContext) return resolve(imageUrl);
                sourceContext.drawImage(image, 0, 0);
                const bounds = findOpaqueBounds(sourceContext.getImageData(0, 0, source.width, source.height).data, source.width, source.height);
                const destination = fitBoundsIntoSquare(bounds, targetSize, padding);
                // The head sprite is ~30px: resampling it bilinearly to a nearby size (and then
                // to device pixels) reads as grain. Blow it up whole-pixel to at least twice the
                // output first, so the smooth pass is a real shrink and averages pixels instead
                // of picking between them, and hand back an oversampled bitmap so HiDPI/zoomed
                // screens still have real pixels to sample.
                const oversample = COMPACT_HEAD_OVERSAMPLE;
                const nearestFactor = Math.max(1, Math.ceil((destination.width * oversample * 2) / bounds.width));
                const crisp = document.createElement('canvas');
                crisp.width = bounds.width * nearestFactor;
                crisp.height = bounds.height * nearestFactor;
                const crispContext = crisp.getContext('2d');
                if (!crispContext) return resolve(imageUrl);
                crispContext.imageSmoothingEnabled = false;
                crispContext.drawImage(source, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, crisp.width, crisp.height);
                const output = document.createElement('canvas');
                output.width = targetSize * oversample;
                output.height = targetSize * oversample;
                const outputContext = output.getContext('2d');
                if (!outputContext) return resolve(imageUrl);
                outputContext.imageSmoothingEnabled = true;
                outputContext.imageSmoothingQuality = 'high';
                outputContext.drawImage(
                    crisp,
                    0,
                    0,
                    crisp.width,
                    crisp.height,
                    destination.x * oversample,
                    destination.y * oversample,
                    destination.width * oversample,
                    destination.height * oversample
                );
                resolve(output.toDataURL('image/png'));
            } catch {
                resolve(imageUrl);
            }
        };
        image.onerror = () => resolve(imageUrl);
        image.src = imageUrl;
    });

// Head and shoulders window on the 90x130 scale-h canvas: 46 source px shown
// in the 92px hub sphere. The bitmap is baked at the device factor the dock
// resolves (dockScale.ts) so the browser never resamples it; `pixelScale` is
// the 1:1-display default.
export const AIR_ME_MENU_FACE = {
    canvasWidth: 90,
    canvasHeight: 130,
    x: 23,
    y: 32,
    size: 46,
    pixelScale: 2
};

export const airMeMenuFaceScale = (naturalWidth: number, naturalHeight: number): number => {
    const horizontal = naturalWidth / AIR_ME_MENU_FACE.canvasWidth;
    const vertical = naturalHeight / AIR_ME_MENU_FACE.canvasHeight;
    const scale = Math.min(horizontal, vertical);

    if (!Number.isFinite(scale) || scale <= 0) return 1;

    return scale;
};

export const scaledAirMeMenuFaceCrop = (naturalWidth: number, naturalHeight: number) => {
    const scale = airMeMenuFaceScale(naturalWidth, naturalHeight);

    return {
        sx: AIR_ME_MENU_FACE.x * scale,
        sy: AIR_ME_MENU_FACE.y * scale,
        sw: AIR_ME_MENU_FACE.size * scale,
        sh: AIR_ME_MENU_FACE.size * scale
    };
};

export const cropAirMeMenuFaceImageUrl = (imageUrl: string, pixelScale: number = AIR_ME_MENU_FACE.pixelScale): Promise<string> =>
    new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                const factor = Math.max(1, Math.round(pixelScale));
                canvas.width = AIR_ME_MENU_FACE.size * factor;
                canvas.height = AIR_ME_MENU_FACE.size * factor;
                const context = canvas.getContext('2d');
                if (!context) return resolve(imageUrl);
                context.imageSmoothingEnabled = false;
                const crop = scaledAirMeMenuFaceCrop(image.naturalWidth, image.naturalHeight);
                // focusUserFace copies with BitmapData.copyPixels, which only
                // transfers the part of the window that overlaps the source and
                // leaves the rest transparent. Clamping the window and then
                // stretching it over the whole icon instead would distort the face.
                const sx = Math.max(0, Math.min(crop.sx, image.naturalWidth));
                const sy = Math.max(0, Math.min(crop.sy, image.naturalHeight));
                const sw = Math.max(0, Math.min(crop.sx + crop.sw, image.naturalWidth) - sx);
                const sh = Math.max(0, Math.min(crop.sy + crop.sh, image.naturalHeight) - sy);
                if (sw > 0 && sh > 0) {
                    const stretch = (AIR_ME_MENU_FACE.size * factor) / crop.sw;
                    context.drawImage(image, sx, sy, sw, sh, (sx - crop.sx) * stretch, (sy - crop.sy) * stretch, sw * stretch, sh * stretch);
                }
                // No circular mask is baked in: the toolbar sphere already clips the
                // face with overflow, and a second circle would eat the hair and ears.
                resolve(canvas.toDataURL('image/png'));
            } catch {
                resolve(imageUrl);
            }
        };
        image.onerror = () => resolve(imageUrl);
        image.src = imageUrl;
    });
