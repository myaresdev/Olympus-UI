import { AvatarAction } from '@olympus/renderer';

export type HotelViewAvatarAnimation = '' | 'wave' | 'dance1' | 'dance2' | 'dance3' | 'dance4' | 'laugh' | 'blow' | 'idle' | 'sit' | 'lay';

export interface HotelViewAvatarAction {
    type: string;
    parameter?: string;
}

export const AVATAR_ANIMATIONS: Array<{ value: HotelViewAvatarAnimation; label: string }> = [
    { value: '', label: 'Standing' },
    { value: 'wave', label: 'Wave' },
    { value: 'dance1', label: 'Dance 1' },
    { value: 'dance2', label: 'Dance 2' },
    { value: 'dance3', label: 'Dance 3' },
    { value: 'dance4', label: 'Dance 4' },
    { value: 'laugh', label: 'Laugh' },
    { value: 'blow', label: 'Blow a kiss' },
    { value: 'idle', label: 'Idle' },
    { value: 'sit', label: 'Sit' },
    { value: 'lay', label: 'Lay' }
];

export const AVATAR_DIRECTIONS: Array<{ value: number; label: string }> = [
    { value: 0, label: 'North' },
    { value: 1, label: 'North-east' },
    { value: 2, label: 'East' },
    { value: 3, label: 'South-east' },
    { value: 4, label: 'South' },
    { value: 5, label: 'South-west' },
    { value: 6, label: 'West' },
    { value: 7, label: 'North-west' }
];

/** Room avatars advance one animation frame roughly every 120 ms. */
export const AVATAR_FRAME_MS = 120;
/** Longest animation in the figure data loops well inside this many frames. */
export const AVATAR_MAX_FRAMES = 48;

export const isAvatarAnimation = (value: string): value is HotelViewAvatarAnimation => AVATAR_ANIMATIONS.some((entry) => entry.value === value);

/** The actions appended to the AvatarImage, posture first, the way the room does. */
export const avatarAnimationActions = (animation: string): HotelViewAvatarAction[] => {
    switch (animation) {
        case 'sit':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_SIT }];
        case 'lay':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_LAY }];
        case 'wave':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }, { type: AvatarAction.EXPRESSION_WAVE }];
        case 'laugh':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }, { type: AvatarAction.EXPRESSION_LAUGH }];
        case 'blow':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }, { type: AvatarAction.EXPRESSION_BLOW_A_KISS }];
        case 'idle':
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }, { type: AvatarAction.EXPRESSION_IDLE }];
        case 'dance1':
        case 'dance2':
        case 'dance3':
        case 'dance4':
            return [
                { type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND },
                { type: AvatarAction.DANCE, parameter: animation.slice(-1) }
            ];
        default:
            return [{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }];
    }
};

/**
 * The figure data does not say how long an animation loops, so the frames are rendered
 * until they repeat: the loop is the shortest prefix the whole sequence is made of.
 * One distinct frame means the pose is still.
 */
export const avatarFrameLoop = (frames: string[]): string[] => {
    if (!frames.length) return [];

    for (let period = 1; period < frames.length; period++) {
        if (frames.every((frame, index) => frame === frames[index % period])) return frames.slice(0, period);
    }

    return frames;
};
