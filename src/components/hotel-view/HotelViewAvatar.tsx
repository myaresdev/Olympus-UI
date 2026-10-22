import { AvatarScaleType, AvatarSetType, GetAvatarRenderManager } from '@olympus/renderer';
import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import { LayoutAvatarImageView } from '../../common';
import { AVATAR_FRAME_MS, AVATAR_MAX_FRAMES, avatarAnimationActions, avatarFrameLoop } from './avatarAnimation';

interface HotelViewAvatarProps {
    figure: string;
    gender: string;
    direction: number;
    animation: string;
    className?: string;
    style?: CSSProperties;
}

const LOOP_CACHE: Map<string, string[]> = new Map();
const LOOP_CACHE_MAX = 32;

/**
 * The viewer's own avatar on the hotel view. A still pose is the shared imager; an
 * animation is rendered frame by frame off one AvatarImage (the SnowWar arena does the
 * same) and played back as a CSS background, so nothing of the room engine is needed.
 */
export const HotelViewAvatar: FC<HotelViewAvatarProps> = ({ figure, gender, direction, animation, className = 'hotelview-avatar', style }) => {
    const [loop, setLoop] = useState<string[]>(null);
    const [frame, setFrame] = useState(0);
    const requestIdRef = useRef(0);

    useEffect(() => {
        const requestId = ++requestIdRef.current;

        setLoop(null);

        if (!animation) return;

        const cacheKey = [figure, gender, direction, animation].join('|');
        const cached = LOOP_CACHE.get(cacheKey);

        if (cached) {
            setLoop(cached);
            return;
        }

        const render = (renderFigure: string) => {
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

            const rendered = avatarFrameLoop(frames);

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
    }, [figure, gender, direction, animation]);

    useEffect(() => {
        setFrame(0);

        if (!loop || loop.length < 2) return;

        const timer = window.setInterval(() => setFrame((current) => (current + 1) % loop.length), AVATAR_FRAME_MS);

        return () => window.clearInterval(timer);
    }, [loop]);

    if (!loop) return <LayoutAvatarImageView classNames={[className]} figure={figure} gender={gender} direction={direction} style={style} />;

    return (
        <div
            className={`avatar-image ${className} w-[90px] h-[130px] bg-no-repeat pointer-events-none`}
            style={{ ...style, backgroundImage: `url('${loop[frame % loop.length]}')` }}
        />
    );
};
