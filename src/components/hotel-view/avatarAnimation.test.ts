import { AvatarAction } from '@olympus/renderer';
import { describe, expect, it } from 'vitest';
import { AVATAR_ANIMATIONS, avatarAnimationActions, avatarFrameLoop, isAvatarAnimation } from './avatarAnimation';

describe('hotel view avatar animation', () => {
    it('finds the loop inside a rendered frame sequence', () => {
        expect(avatarFrameLoop(['a', 'b', 'c', 'a', 'b', 'c', 'a', 'b'])).toEqual(['a', 'b', 'c']);
        expect(avatarFrameLoop(['a', 'a', 'a'])).toEqual(['a']);
        expect(avatarFrameLoop(['a', 'b', 'a', 'c'])).toEqual(['a', 'b', 'a', 'c']);
        expect(avatarFrameLoop([])).toEqual([]);
    });

    it('builds the room actions for every animation, posture first', () => {
        for (const { value } of AVATAR_ANIMATIONS) {
            const actions = avatarAnimationActions(value);

            expect(actions[0].type).toBe(AvatarAction.POSTURE);
        }

        expect(avatarAnimationActions('dance3').at(-1)).toEqual({ type: AvatarAction.DANCE, parameter: '3' });
        expect(avatarAnimationActions('sit')).toEqual([{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_SIT }]);
        expect(avatarAnimationActions('wave').at(-1)).toEqual({ type: AvatarAction.EXPRESSION_WAVE });
    });

    it('treats anything the plugin would reject as standing', () => {
        expect(isAvatarAnimation('')).toBe(true);
        expect(isAvatarAnimation('dance2')).toBe(true);
        expect(isAvatarAnimation('moonwalk')).toBe(false);
        expect(avatarAnimationActions('moonwalk')).toEqual([{ type: AvatarAction.POSTURE, parameter: AvatarAction.POSTURE_STAND }]);
    });
});
