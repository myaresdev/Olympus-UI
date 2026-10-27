import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import { drawSharpRaster, sharpRasterCssSize, sharpRasterPlan } from './sharpRaster';

interface HotelViewSceneImageProps {
    src: string;
    // Editor scale of the image in its canvas, and the same times stage scale and devicePixelRatio.
    scale: number;
    deviceScale: number;
}

/**
 * Edge artwork drawn into a canvas at its exact device size (see sharpRaster.ts). A canvas
 * may draw a cross-origin image without CORS, it only becomes unreadable, which is fine:
 * the pixels are never read back.
 */
export const HotelViewSceneImage: FC<HotelViewSceneImageProps> = ({ src, scale, deviceScale }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [image, setImage] = useState<HTMLImageElement>(null);

    useEffect(() => {
        let cancelled = false;
        const next = new Image();

        setImage(null);
        next.onload = () => !cancelled && setImage(next);
        next.src = src;

        return () => {
            cancelled = true;
        };
    }, [src]);

    const plan = image ? sharpRasterPlan(image.naturalWidth, image.naturalHeight, deviceScale) : null;

    useEffect(() => {
        if (image && plan && canvasRef.current) drawSharpRaster(image, plan, canvasRef.current);
    }, [image, plan?.width, plan?.height, plan?.halvings, plan?.smooth]);

    if (!plan) return null;

    const size = sharpRasterCssSize(plan, scale, deviceScale);
    const style: CSSProperties = { width: `${size.width}px`, height: `${size.height}px`, imageRendering: 'pixelated' };

    return <canvas ref={canvasRef} className="hotelview-edge-image" style={style} />;
};
