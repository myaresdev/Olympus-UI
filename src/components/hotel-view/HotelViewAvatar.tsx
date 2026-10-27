import { AvatarScaleType, AvatarSetType, GetAvatarRenderManager } from '@olympus/renderer';
import { CSSProperties, FC, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AVATAR_FRAME_MS, AVATAR_MAX_FRAMES, avatarAnimationActions, avatarFrameLoop } from './avatarAnimation';
import { drawSharpRaster, pixelArtPlan, sharpRasterCssSize, type SharpRasterPlan } from './sharpRaster';

interface HotelViewAvatarProps {
    figure: string;
    gender: string;
    direction: number;
    animation: string;
    className?: string;
    style?: CSSProperties;
    // Size of the figure in its parent (the editor scale), and the same times every
    // ancestor scale and devicePixelRatio: the raster is drawn for the latter.
    scale?: number;
    deviceScale?: number;
}

interface AvatarLoop {
    frames: HTMLImageElement[];
    plan: SharpRasterPlan;
}

const LOOP_CACHE: Map<string, AvatarLoop> = new Map();
const LOOP_CACHE_MAX = 64;
const SNAP_VARS = ['--hotelview-avatar-snap-x', '--hotelview-avatar-snap-y', '--hotelview-avatar-fit-x', '--hotelview-avatar-fit-y'];

const loadImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });

const rasteriseLoop = async (frames: string[], deviceScale: number): Promise<AvatarLoop> => {
    const images = await Promise.all(frames.map(loadImage));

    if (images.some((image) => !image)) return null;

    const plan = pixelArtPlan(images[0].naturalWidth, images[0].naturalHeight, deviceScale);

    if (!plan) return null;

    const rasterised = images.map((image) => {
        const canvas = document.createElement('canvas');

        return drawSharpRaster(image, plan, canvas) ? canvas.toDataURL('image/png') : null;
    });

    if (rasterised.some((url) => !url)) return null;

    // Kept as encoded images rather than canvases: a 48-frame loop stays small in the cache.
    const decoded = await Promise.all(rasterised.map(loadImage));

    return decoded.some((image) => !image) ? null : { frames: decoded, plan };
};

/**
 * The viewer's own avatar and the Hall of Fame figures. Every pose, still or animated, is
 * rendered frame by frame off one AvatarImage (the SnowWar arena does the same), enlarged
 * with nearest neighbour to its device size and drawn on a canvas shown 1:1 with its corner
 * on a device pixel: no device pixel is ever a blend of two sprite colours. A canvas, not a
 * CSS background: next to the artwork canvases Chrome rasterised a background-image layer
 * at the unscaled size and stretched it, and .avatar-image shifts backgrounds by 8px.
 */
export const HotelViewAvatar: FC<HotelViewAvatarProps> = ({ figure, gender, direction, animation, className = 'hotelview-avatar', style, scale = 1, deviceScale = 1 }) => {
    const [loop, setLoop] = useState<AvatarLoop>(null);
    const [frame, setFrame] = useState(0);
    const requestIdRef = useRef(0);
    const elementRef = useRef<HTMLCanvasElement>(null);
    // Rounded so float noise from the layout does not re-render every frame.
    const rasterScale = Math.round(deviceScale * 1000) / 1000;

    useEffect(() => {
        const requestId = ++requestIdRef.current;
        const cacheKey = [figure, gender, direction, animation, rasterScale].join('|');
        const cached = LOOP_CACHE.get(cacheKey);

        if (cached) {
            setLoop(cached);
            return;
        }

        const render = async (renderFigure: string) => {
            if (requestIdRef.current !== requestId) return;

            const avatarImage = GetAvatarRenderManager().createAvatarImage(renderFigure, AvatarScaleType.LARGE, gender, {
                resetFigure: (updatedFigure: string) => render(updatedFigure),
                dispose: null,
                disposed: false
            });

            if (!avatarImage) return;

            avatarImage.initActionAppends();
            avatarImage.setDirection(AvatarSetType.FULL, direction);
            // The room calls expressions without a parameter; an explicit undefined would be stored as action data.
            for (const action of avatarAnimationActions(animation)) {
                if (action.parameter === undefined) avatarImage.appendAction(action.type);
                else avatarImage.appendAction(action.type, action.parameter);
            }
            avatarImage.endActionAppends();

            const frames = Array.from({ length: animation ? AVATAR_MAX_FRAMES : 1 }, (_, index) => {
                avatarImage.resetAnimationFrameCounter();
                avatarImage.updateAnimationByFrames(index);
                return avatarImage.processAsImageUrl(AvatarSetType.FULL);
            });
            const isPlaceholder = avatarImage.isPlaceholder();

            avatarImage.dispose();

            if (requestIdRef.current !== requestId || frames.some((url) => !url)) return;

            const rendered = await rasteriseLoop(avatarFrameLoop(frames), rasterScale);

            if (requestIdRef.current !== requestId || !rendered) return;

            if (!isPlaceholder) {
                if (LOOP_CACHE.size >= LOOP_CACHE_MAX) LOOP_CACHE.delete(LOOP_CACHE.keys().next().value);
                LOOP_CACHE.set(cacheKey, rendered);
            }

            setLoop(rendered);
        };

        render(figure);

        return () => {
            requestIdRef.current++;
        };
    }, [figure, gender, direction, animation, rasterScale]);

    useLayoutEffect(() => {
        const canvas = elementRef.current;
        const image = loop?.frames[frame % loop.frames.length];
        const context = canvas?.getContext('2d');

        if (!image || !context) return;

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0);
    }, [loop, frame]);

    useEffect(() => {
        setFrame(0);

        if (!loop || loop.frames.length < 2) return;

        const timer = window.setInterval(() => setFrame((current) => (current + 1) % loop.frames.length), AVATAR_FRAME_MS);

        return () => window.clearInterval(timer);
    }, [loop]);

    // A 1:1 raster is resampled unless it covers exactly its own size in device pixels and
    // its corner sits on the pixel grid. Layout rounds sizes to 1/64 px and the stage offset
    // and stored position are fractional, so both are measured and corrected after every
    // render: a drag, a resize or a new frame can all move the figure.
    useLayoutEffect(() => {
        const element = elementRef.current;

        if (!element) return;

        for (const name of SNAP_VARS) element.style.removeProperty(name);

        const devicePixelRatio = window.devicePixelRatio || 1;
        const { left, top, width, height } = element.getBoundingClientRect();

        if (!loop || !width || !height) return;

        const localPerDevice = scale / deviceScale;
        const shiftX = (Math.round(left * devicePixelRatio) - (left * devicePixelRatio)) * localPerDevice;
        const shiftY = (Math.round(top * devicePixelRatio) - (top * devicePixelRatio)) * localPerDevice;

        // Vars, not translate or scale themselves: the Hall of Fame figure is centred with its own translate.
        element.style.setProperty('--hotelview-avatar-snap-x', `${shiftX}px`);
        element.style.setProperty('--hotelview-avatar-snap-y', `${shiftY}px`);
        element.style.setProperty('--hotelview-avatar-fit-x', String(loop.plan.width / (width * devicePixelRatio)));
        element.style.setProperty('--hotelview-avatar-fit-y', String(loop.plan.height / (height * devicePixelRatio)));
    });

    // The previous raster stays up while a new size renders, stretched for a moment.
    // Unrounded here: the CSS size must map to exactly one device pixel per raster pixel.
    const size = loop ? sharpRasterCssSize(loop.plan, scale, deviceScale) : null;

    return (
        <canvas
            ref={elementRef}
            className={`${className} pointer-events-none`}
            width={loop?.plan.width ?? 0}
            height={loop?.plan.height ?? 0}
            style={{
                ...style,
                ...(size ? { width: `${size.width}px`, height: `${size.height}px` } : { width: `${90 * scale}px`, height: `${130 * scale}px` }),
                imageRendering: 'pixelated'
            }}
        />
    );
};
