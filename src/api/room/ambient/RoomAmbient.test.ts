import { describe, expect, it } from 'vitest';
import {
    applyRoomGrade,
    DAY_NIGHT_KEYFRAMES,
    DEFAULT_ROOM_AMBIENT,
    formatAmbientMinute,
    moodlightTint,
    NEUTRAL_ROOM_GRADE,
    normalizeRoomAmbient,
    parseAmbientMinute,
    resolveRoomAmbient,
    resolveRoomGrade,
    ROOM_AMBIENT_FIXED,
    ROOM_AMBIENT_MAX_KEYFRAMES,
    ROOM_AMBIENT_SCHEDULE,
    roomAmbientKeyframeAt,
    roomGradeToCss,
    sameRoomAmbient
} from './RoomAmbient';

const grade = (color: number, brightness = 100, saturation = 100, contrast = 100) => ({ color, brightness, saturation, contrast });
const cycle = (...keyframes: Array<{ minute: number; color: number; brightness?: number }>) => ({
    enabled: true,
    mode: ROOM_AMBIENT_SCHEDULE,
    fixed: { ...NEUTRAL_ROOM_GRADE },
    keyframes: keyframes.map((keyframe) => ({ ...grade(keyframe.color, keyframe.brightness), minute: keyframe.minute }))
});

describe('normalizeRoomAmbient', () => {
    it('clamps every value, sorts the keyframes and keeps the last one given for a minute', () => {
        const ambient = normalizeRoomAmbient({
            enabled: true,
            mode: ROOM_AMBIENT_SCHEDULE,
            fixed: grade(0x1000000, 5, 900, -3),
            keyframes: [
                { minute: 1200, ...grade(0xa1a1a1) },
                { minute: 360, ...grade(0xa2a2a2) },
                { minute: 1200, ...grade(0xa3a3a3) },
                { minute: 5000, ...grade(0xa4a4a4) }
            ]
        });

        expect(ambient.fixed).toEqual(grade(0xffffff, 30, 200, 50));
        expect(ambient.keyframes.map((keyframe) => [keyframe.minute, keyframe.color])).toEqual([
            [360, 0xa2a2a2],
            [1200, 0xa3a3a3],
            [1439, 0xa4a4a4]
        ]);
    });

    it('caps the keyframes and turns a cycle without keyframes into a fixed grade', () => {
        const many = Array.from({ length: 20 }, (_, index) => ({ minute: index * 60, ...grade(0x445566) }));

        expect(normalizeRoomAmbient({ ...DEFAULT_ROOM_AMBIENT, keyframes: many }).keyframes).toHaveLength(ROOM_AMBIENT_MAX_KEYFRAMES);
        expect(normalizeRoomAmbient({ ...DEFAULT_ROOM_AMBIENT, mode: ROOM_AMBIENT_SCHEDULE }).mode).toBe(ROOM_AMBIENT_FIXED);
        expect(normalizeRoomAmbient(null)).toEqual(DEFAULT_ROOM_AMBIENT);
    });

    it('lifts a tint that would black the room out, keeping its hue', () => {
        const tint = (color: number) => normalizeRoomAmbient({ ...DEFAULT_ROOM_AMBIENT, fixed: grade(color) }).fixed.color;

        expect(tint(0x000000)).toBe(0x4c4c4c);
        expect(tint(0x000026)).toBe(0x00004c);
        expect(tint(0x130026)).toBe(0x26004c);
        expect(tint(0x00004c)).toBe(0x00004c);
        expect(tint(0x202060)).toBe(0x202060);
    });

    it('leaves the day and night preset untouched', () => {
        const ambient = normalizeRoomAmbient({ ...DEFAULT_ROOM_AMBIENT, enabled: true, mode: ROOM_AMBIENT_SCHEDULE, keyframes: DAY_NIGHT_KEYFRAMES });

        expect(ambient.keyframes).toEqual(DAY_NIGHT_KEYFRAMES);
        expect(sameRoomAmbient(ambient, normalizeRoomAmbient(ambient))).toBe(true);
        expect(sameRoomAmbient(ambient, { ...ambient, keyframes: ambient.keyframes.slice(1) })).toBe(false);
    });
});

describe('resolveRoomAmbient', () => {
    it('is neutral when there is no ambient or it is switched off', () => {
        expect(resolveRoomAmbient(null, 600)).toEqual(NEUTRAL_ROOM_GRADE);
        expect(resolveRoomAmbient({ ...DEFAULT_ROOM_AMBIENT, fixed: grade(0x112233, 50) }, 600)).toEqual(NEUTRAL_ROOM_GRADE);
    });

    it('returns the fixed grade whatever the time', () => {
        const ambient = { ...DEFAULT_ROOM_AMBIENT, enabled: true, fixed: grade(0x8090ff, 70, 80, 110) };

        expect(resolveRoomAmbient(ambient, 0)).toEqual(ambient.fixed);
        expect(resolveRoomAmbient(ambient, 1439)).toEqual(ambient.fixed);
    });

    it('blends linearly between the two keyframes around the minute', () => {
        const ambient = cycle({ minute: 600, color: 0x000000, brightness: 50 }, { minute: 700, color: 0xff8040, brightness: 150 });

        expect(resolveRoomAmbient(ambient, 600)).toEqual(grade(0x000000, 50));
        expect(resolveRoomAmbient(ambient, 650)).toEqual(grade(0x804020, 100));
        expect(resolveRoomAmbient(ambient, 675).brightness).toBe(125);
    });

    it('wraps across midnight, before the first keyframe and after the last', () => {
        const ambient = cycle({ minute: 60, color: 0xffffff, brightness: 100 }, { minute: 1380, color: 0x000000, brightness: 40 });

        // 23:00 -> 01:00 is a 120 minute blend: midnight sits in the middle.
        expect(resolveRoomAmbient(ambient, 0).brightness).toBe(70);
        expect(resolveRoomAmbient(ambient, 1410).brightness).toBe(55);
        expect(resolveRoomAmbient(ambient, 30).brightness).toBe(85);
        expect(resolveRoomAmbient(ambient, 1440 + 30).brightness).toBe(85);
    });

    it('holds a single keyframe all day and holds the night of the preset', () => {
        expect(resolveRoomAmbient(cycle({ minute: 300, color: 0x123456, brightness: 60 }), 1000)).toMatchObject(grade(0x123456, 60));

        const preset = { ...DEFAULT_ROOM_AMBIENT, enabled: true, mode: ROOM_AMBIENT_SCHEDULE, keyframes: DAY_NIGHT_KEYFRAMES };

        expect(resolveRoomAmbient(preset, 2 * 60)).toMatchObject({ color: 0x6e7fd1, brightness: 70 });
        expect(resolveRoomAmbient(preset, 13 * 60)).toMatchObject(NEUTRAL_ROOM_GRADE);
    });
});

describe('resolveRoomGrade', () => {
    const ambient = { ...DEFAULT_ROOM_AMBIENT, enabled: true, fixed: grade(0x8090ff, 70, 80, 110) };

    it('shows the ambient while the moodlight is off', () => {
        expect(moodlightTint(false, 0xffffff)).toBeNull();
        expect(resolveRoomGrade(null, ambient, 600)).toEqual(ambient.fixed);
        expect(resolveRoomGrade(null, null, 600)).toEqual(NEUTRAL_ROOM_GRADE);
    });

    it('lets a moodlight that is on replace the ambient with its own tint only', () => {
        expect(moodlightTint(true, 0x203040)).toBe(0x203040);
        expect(moodlightTint(false, 0x203040)).toBe(0x203040);
        expect(resolveRoomGrade(0x203040, ambient, 600)).toEqual(grade(0x203040));
    });

    it('a white moodlight that is on still replaces the ambient: the room is neutral, as it was before the ambient existed', () => {
        expect(moodlightTint(true, 0xffffff)).toBe(0xffffff);
        expect(resolveRoomGrade(0xffffff, ambient, 600)).toEqual(NEUTRAL_ROOM_GRADE);
    });
});

describe('room ambient helpers', () => {
    it('picks the keyframe that rules a minute', () => {
        const keyframes = cycle({ minute: 360, color: 1 }, { minute: 1200, color: 2 }).keyframes;

        expect(roomAmbientKeyframeAt(keyframes, 400).color).toBe(1);
        expect(roomAmbientKeyframeAt(keyframes, 1300).color).toBe(2);
        expect(roomAmbientKeyframeAt(keyframes, 100).color).toBe(2);
        expect(roomAmbientKeyframeAt([], 100)).toBeNull();
    });

    it('writes the grade on the filter as multipliers', () => {
        const filter = { red: 1, green: 1, blue: 1, brightness: 1, saturation: 1, contrast: 1 };

        applyRoomGrade(filter, grade(0xff8000, 70, 120, 90));

        expect(filter).toEqual({ red: 1, green: 128 / 255, blue: 0, brightness: 0.7, saturation: 1.2, contrast: 0.9 });
    });

    it('draws a grade as the colour white takes under it', () => {
        expect(roomGradeToCss(NEUTRAL_ROOM_GRADE)).toBe('rgb(255, 255, 255)');
        expect(roomGradeToCss(grade(0x8080ff, 50))).toBe('rgb(64, 64, 128)');
        expect(roomGradeToCss(grade(0xffffff, 150))).toBe('rgb(255, 255, 255)');
    });

    it('formats and parses the time of a keyframe', () => {
        expect(formatAmbientMinute(0)).toBe('00:00');
        expect(formatAmbientMinute(19 * 60 + 30.9)).toBe('19:30');
        expect(parseAmbientMinute('07:05')).toBe(425);
        expect(parseAmbientMinute('24:00')).toBe(-1);
        expect(parseAmbientMinute('12:75')).toBe(-1);
        expect(parseAmbientMinute('')).toBe(-1);
    });
});
