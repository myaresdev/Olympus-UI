import { AvatarScaleType, AvatarSetType, GetAvatarRenderManager } from '@olympus/renderer';
import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import { LayoutAvatarImageView } from '../../common';
import { upscaleImageUrlNearest } from '../../common/layout/avatarImageCrop';
import { AVATAR_FRAME_MS, AVATAR_MAX_FRAMES, avatarAnimationActions, avatarFrameLoop } from './avatarAnimation';

interface HotelViewAvatarProps {
    figure: string;
    gender: string;
    direction: number;
    animation: string;
    className?: string;
    style?: CSSProperties;
    /** whole factor the bitmap is pre-scaled by with nearest neighbour; see sharpPixelScale */
    pixelScale?: number;
}

interface AvatarLoop {
    frames: string[];
    width: number;
    height: number;
}

const LOOP_CACHE: Map<string, AvatarLoop> = new Map();
const LOOP_CACHE_MAX = 32;

/**
 * The viewer's own avatar on the hotel view. A still pose is the shared imager; an
 * animation is rendered frame by frame off one AvatarImage (the SnowWar arena does the
 * same) and played back as a CSS background, so nothing of the room engine is needed.
 */
const imageSize = (url: string): Promise<{ width: number; height: number }> =>
    new Promise((resolve) => {
        const image = new Image();

        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => resolve({ width: 0, height: 0 });
        image.src = url;
    });

// The frames are shown at their native CSS size whatever the pre-scale, so the layout box
// (and the editor drag that measures it) never changes with the screen.
const scaleLoop = async (frames: string[], pixelScale: number): Promise<AvatarLoop> => {
    const { width, height } = await imageSize(frames[0]);

    if (pixelScale <= 1) return { frames, width, height };

    return { frames: await Promise.all(frames.map((frame) => upscaleImageUrlNearest(frame, pixelScale))), width, height };
};

export const HotelViewAvatar: FC<HotelViewAvatarProps> = ({ figure, gender, direction, animation, className = 'hotelview-avatar', style, pixelScale = 1 }) => {
    const [loop, setLoop] = useState<AvatarLoop>(null);
    const [frame, setFrame] = useState(0);
    const requestIdRef = useRef(0);

    useEffect(() => {
        const requestId = ++requestIdRef.current;

        setLoop(null);

        if (!animation) return;

        const cacheKey = [figure, gender, direction, animation, pixelScale].join('|');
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

            const frames = Array.from({ length: AVATAR_MAX_FRAMES }, (_, index) => {
                avatarImage.resetAnimationFrameCounter();
                avatarImage.updateAnimationByFrames(index);
                return avatarImage.processAsImageUrl(AvatarSetType.FULL);
            });
            const isPlaceholder = avatarImage.isPlaceholder();

            avatarImage.dispose();

            if (requestIdRef.current !== requestId || frames.some((url) => !url)) return;

            const rendered = await scaleLoop(avatarFrameLoop(frames), pixelScale);

            if (requestIdRef.current !== requestId) return;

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
    }, [figure, gender, direction, animation, pixelScale]);

    useEffect(() => {
        setFrame(0);

        if (!loop || loop.frames.length < 2) return;

        const timer = window.setInterval(() => setFrame((current) => (current + 1) % loop.frames.length), AVATAR_FRAME_MS);

        return () => window.clearInterval(timer);
    }, [loop]);

    // A pre-scaled bitmap is only ever shrunk by the browser, which needs smoothing; a
    // nearest-neighbour shrink would drop whole pixel rows.
    const sharpStyle: CSSProperties = pixelScale > 1 ? { imageRendering: 'auto' } : {};

    if (!loop) return <LayoutAvatarImageView classNames={[className]} figure={figure} gender={gender} direction={direction} pixelScale={pixelScale} style={{ ...sharpStyle, ...style }} />;

    return (
        <div
            className={`avatar-image ${className} w-[90px] h-[130px] bg-no-repeat pointer-events-none`}
            style={{ ...sharpStyle, ...style, backgroundImage: `url('${loop.frames[frame % loop.frames.length]}')`, ...(pixelScale > 1 && loop.width ? { backgroundSize: `${loop.width}px ${loop.height}px` } : {}) }}
        />
    );
};
