import type { IRoomAmbient, IRoomAmbientGrade, IRoomAmbientKeyframe } from '@olympus/renderer';

// Mirrors com.myares.olympus.rooms.ambient.RoomAmbient: the server clamps the same way.
export const ROOM_AMBIENT_FIXED = 0;
export const ROOM_AMBIENT_SCHEDULE = 1;
export const ROOM_AMBIENT_MAX_KEYFRAMES = 8;
export const ROOM_AMBIENT_DAY_MINUTES = 1440;
export const ROOM_AMBIENT_NEUTRAL_COLOR = 0xffffff;
// With the brightness floor, what keeps a room from being graded to black: the brightest
// channel of a tint stops where the darkest moodlight does.
export const ROOM_AMBIENT_MIN_TINT_CHANNEL = 76;
export const ROOM_AMBIENT_LIMITS = {
    brightness: { min: 30, max: 150 },
    saturation: { min: 0, max: 200 },
    contrast: { min: 50, max: 150 }
} as const;

export const NEUTRAL_ROOM_GRADE: IRoomAmbientGrade = { color: ROOM_AMBIENT_NEUTRAL_COLOR, brightness: 100, saturation: 100, contrast: 100 };

export const DEFAULT_ROOM_AMBIENT: IRoomAmbient = { enabled: false, mode: ROOM_AMBIENT_FIXED, fixed: { ...NEUTRAL_ROOM_GRADE }, keyframes: [] };

// Night and day are each held by two keyframes, so only dawn and dusk blend.
export const DAY_NIGHT_KEYFRAMES: IRoomAmbientKeyframe[] = [
    { minute: 5 * 60, color: 0x6e7fd1, brightness: 70, saturation: 85, contrast: 105 },
    { minute: 7 * 60, color: 0xffc9a3, brightness: 95, saturation: 105, contrast: 100 },
    { minute: 9 * 60, color: 0xffffff, brightness: 100, saturation: 100, contrast: 100 },
    { minute: 17 * 60, color: 0xffffff, brightness: 100, saturation: 100, contrast: 100 },
    { minute: 19 * 60 + 30, color: 0xffb37a, brightness: 92, saturation: 110, contrast: 100 },
    { minute: 22 * 60, color: 0x6e7fd1, brightness: 70, saturation: 85, contrast: 105 }
];

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, Number.isFinite(value) ? Math.round(value) : min));

const liftTint = (color: number): number => {
    const channels = [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff];
    const max = Math.max(...channels);

    if (max >= ROOM_AMBIENT_MIN_TINT_CHANNEL) return color;

    const [red, green, blue] = channels.map((channel) => (max ? Math.round((channel * ROOM_AMBIENT_MIN_TINT_CHANNEL) / max) : ROOM_AMBIENT_MIN_TINT_CHANNEL));

    return (red << 16) | (green << 8) | blue;
};

export const normalizeRoomGrade = (grade: IRoomAmbientGrade): IRoomAmbientGrade => ({
    color: liftTint(grade && grade.color >= 0 && grade.color <= 0xffffff ? grade.color | 0 : ROOM_AMBIENT_NEUTRAL_COLOR),
    brightness: clamp(grade?.brightness ?? 100, ROOM_AMBIENT_LIMITS.brightness.min, ROOM_AMBIENT_LIMITS.brightness.max),
    saturation: clamp(grade?.saturation ?? 100, ROOM_AMBIENT_LIMITS.saturation.min, ROOM_AMBIENT_LIMITS.saturation.max),
    contrast: clamp(grade?.contrast ?? 100, ROOM_AMBIENT_LIMITS.contrast.min, ROOM_AMBIENT_LIMITS.contrast.max)
});

/** Clamped, sorted by minute, one keyframe per minute (the last one given wins), at most ROOM_AMBIENT_MAX_KEYFRAMES. */
export const normalizeRoomAmbient = (ambient: IRoomAmbient): IRoomAmbient => {
    if (!ambient) return { ...DEFAULT_ROOM_AMBIENT, fixed: { ...NEUTRAL_ROOM_GRADE }, keyframes: [] };

    const byMinute = new Map<number, IRoomAmbientKeyframe>();

    for (const keyframe of ambient.keyframes ?? []) {
        const minute = clamp(keyframe.minute, 0, ROOM_AMBIENT_DAY_MINUTES - 1);

        if (byMinute.size >= ROOM_AMBIENT_MAX_KEYFRAMES && !byMinute.has(minute)) continue;

        byMinute.set(minute, { minute, ...normalizeRoomGrade(keyframe) });
    }

    const keyframes = [...byMinute.values()].sort((a, b) => a.minute - b.minute);

    return {
        enabled: !!ambient.enabled,
        mode: ambient.mode === ROOM_AMBIENT_SCHEDULE && keyframes.length ? ROOM_AMBIENT_SCHEDULE : ROOM_AMBIENT_FIXED,
        fixed: normalizeRoomGrade(ambient.fixed),
        keyframes
    };
};

const sameGrade = (a: IRoomAmbientGrade, b: IRoomAmbientGrade): boolean =>
    a.color === b.color && a.brightness === b.brightness && a.saturation === b.saturation && a.contrast === b.contrast;

export const sameRoomAmbient = (a: IRoomAmbient, b: IRoomAmbient): boolean =>
    a.enabled === b.enabled &&
    a.mode === b.mode &&
    sameGrade(a.fixed, b.fixed) &&
    a.keyframes.length === b.keyframes.length &&
    a.keyframes.every((keyframe, index) => keyframe.minute === b.keyframes[index].minute && sameGrade(keyframe, b.keyframes[index]));

const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

const mixColor = (from: number, to: number, t: number): number => {
    const channel = (shift: number) => Math.round(mix((from >> shift) & 0xff, (to >> shift) & 0xff, t)) << shift;

    return channel(16) | channel(8) | channel(0);
};

/**
 * The grade a room shows at `minuteOfDay` (fractions welcome). A day cycle blends
 * linearly between the two keyframes around that minute, across midnight too.
 */
export const resolveRoomAmbient = (ambient: IRoomAmbient, minuteOfDay: number): IRoomAmbientGrade => {
    if (!ambient?.enabled) return NEUTRAL_ROOM_GRADE;
    if (ambient.mode !== ROOM_AMBIENT_SCHEDULE || !ambient.keyframes.length) return ambient.fixed;

    const keyframes = ambient.keyframes;

    if (keyframes.length === 1) return keyframes[0];

    const minute = ((minuteOfDay % ROOM_AMBIENT_DAY_MINUTES) + ROOM_AMBIENT_DAY_MINUTES) % ROOM_AMBIENT_DAY_MINUTES;
    const nextIndex = keyframes.findIndex((keyframe) => keyframe.minute > minute);
    const next = keyframes[nextIndex === -1 ? 0 : nextIndex];
    const previous = keyframes[(nextIndex === -1 ? keyframes.length : nextIndex || keyframes.length) - 1];
    const span = (next.minute - previous.minute + ROOM_AMBIENT_DAY_MINUTES) % ROOM_AMBIENT_DAY_MINUTES;
    const t = ((minute - previous.minute + ROOM_AMBIENT_DAY_MINUTES) % ROOM_AMBIENT_DAY_MINUTES) / span;

    return {
        color: mixColor(previous.color, next.color, t),
        brightness: mix(previous.brightness, next.brightness, t),
        saturation: mix(previous.saturation, next.saturation, t),
        contrast: mix(previous.contrast, next.contrast, t)
    };
};

/**
 * The tint of the moodlight, null when there is none to show. A moodlight at full brightness,
 * or one that only colours the background, gives white like one that is off: the dimmer state
 * tells them apart.
 */
export const moodlightTint = (dimmerOn: boolean, color: number): number => (dimmerOn || color !== ROOM_AMBIENT_NEUTRAL_COLOR ? color : null);

/** What the room shows: a moodlight that is on replaces the ambient with its own tint, white included. */
export const resolveRoomGrade = (moodlight: number, ambient: IRoomAmbient, minuteOfDay: number): IRoomAmbientGrade =>
    moodlight === null ? resolveRoomAmbient(ambient, minuteOfDay) : { ...NEUTRAL_ROOM_GRADE, color: moodlight };

/** The keyframe that rules `minuteOfDay`: the last one at or before it, wrapping to the day's last. */
export const roomAmbientKeyframeAt = (keyframes: IRoomAmbientKeyframe[], minuteOfDay: number): IRoomAmbientKeyframe => {
    if (!keyframes.length) return null;

    return [...keyframes].reverse().find((keyframe) => keyframe.minute <= minuteOfDay) ?? keyframes[keyframes.length - 1];
};

type RoomGradeTarget = { red: number; green: number; blue: number; brightness: number; saturation: number; contrast: number };

/** Writes a grade on the room's adjustment filter (NitroAdjustmentFilter, every value 1 = untouched). */
export const applyRoomGrade = (filter: RoomGradeTarget, grade: IRoomAmbientGrade): void => {
    filter.red = ((grade.color >> 16) & 0xff) / 255;
    filter.green = ((grade.color >> 8) & 0xff) / 255;
    filter.blue = (grade.color & 0xff) / 255;
    filter.brightness = grade.brightness / 100;
    filter.saturation = grade.saturation / 100;
    filter.contrast = grade.contrast / 100;
};

/** What white turns into under the grade: enough to draw a day cycle as a CSS gradient. */
export const roomGradeToCss = (grade: IRoomAmbientGrade): string => {
    const channel = (shift: number) => Math.min(255, Math.round((((grade.color >> shift) & 0xff) * grade.brightness) / 100));

    return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
};

export const formatAmbientMinute = (minuteOfDay: number): string => {
    const minute = Math.floor(minuteOfDay);

    return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
};

/** "HH:MM" from a time input to a minute of the day, -1 when it is not a time. */
export const parseAmbientMinute = (time: string): number => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(time ?? '');

    if (!match) return -1;

    const minute = Number(match[1]) * 60 + Number(match[2]);

    return minute < ROOM_AMBIENT_DAY_MINUTES && Number(match[2]) < 60 ? minute : -1;
};
