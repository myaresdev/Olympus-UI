export interface CoverSourceRect {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
}

/* The part of the image that fills a box the way object-fit: cover would. */
export const coverSourceRect = (imageWidth: number, imageHeight: number, boxWidth: number, boxHeight: number): CoverSourceRect => {
    if (imageWidth <= 0 || imageHeight <= 0 || boxWidth <= 0 || boxHeight <= 0) return { sx: 0, sy: 0, sw: imageWidth, sh: imageHeight };

    const boxIsWider = boxWidth * imageHeight >= boxHeight * imageWidth;
    const sw = boxIsWider ? imageWidth : (imageHeight * boxWidth) / boxHeight;
    const sh = boxIsWider ? (imageWidth * boxHeight) / boxWidth : imageHeight;

    return { sx: (imageWidth - sw) / 2, sy: (imageHeight - sh) / 2, sw, sh };
};

/*
 * Chrome resamples a downscaled <img> with plain bilinear, which drops texels
 * of 1x pixel art and leaves the room shot grainy. Drawing it ourselves with
 * resizeQuality 'high' (Lanczos) averages every texel into the result.
 */
export const paintRoomThumbnail = async (canvas: HTMLCanvasElement, image: HTMLImageElement): Promise<boolean> => {
    const boxWidth = canvas.clientWidth;
    const boxHeight = canvas.clientHeight;

    if (!boxWidth || !boxHeight || !image.naturalWidth || !image.naturalHeight) return false;

    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(boxWidth * ratio);
    const height = Math.round(boxHeight * ratio);

    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const context = canvas.getContext('2d');

    if (!context) return false;

    const { sx, sy, sw, sh } = coverSourceRect(image.naturalWidth, image.naturalHeight, width, height);

    context.clearRect(0, 0, width, height);

    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(image, sx, sy, sw, sh, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });

            context.drawImage(bitmap, 0, 0);
            bitmap.close();

            return true;
        } catch {
            // fall through to the canvas resampler
        }
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);

    return true;
};
