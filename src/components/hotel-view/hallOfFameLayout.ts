import { isAvatarAnimation } from './avatarAnimation';

/** The plugin ranks at most ten users. */
export const HALL_OF_FAME_SLOTS = 10;

export interface HallOfFameSlotLayout {
    /** Design-space pixels inside the 1172x822 stage; -1 keeps the avatar in the strip. */
    x: number;
    y: number;
    /** Percent, 100 = natural size. */
    scale: number;
    direction: number;
    animation: string;
}

/** The strip alternates the facing so neighbours look at each other. */
export const defaultHallOfFameSlot = (index: number): HallOfFameSlotLayout => ({ x: -1, y: -1, scale: 100, direction: [2, 4][index % 2], animation: '' });

const isDefault = (slot: HallOfFameSlotLayout, index: number) => {
    const fallback = defaultHallOfFameSlot(index);

    return slot.x < 0 && slot.y < 0 && slot.scale === 100 && slot.direction === fallback.direction && !slot.animation;
};

const asInt = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback);

/** Tolerant of anything: a hand-edited or truncated value falls back slot by slot. */
export const parseHallOfFameLayout = (json: string): HallOfFameSlotLayout[] => {
    let entries: unknown[] = [];

    try {
        const parsed = json ? JSON.parse(json) : [];

        if (Array.isArray(parsed)) entries = parsed;
    } catch {
        entries = [];
    }

    return Array.from({ length: HALL_OF_FAME_SLOTS }, (_, index) => {
        const fallback = defaultHallOfFameSlot(index);
        const entry = entries[index];

        if (!entry || typeof entry !== 'object') return fallback;

        const raw = entry as Record<string, unknown>;
        const direction = asInt(raw.direction, fallback.direction);
        const scale = asInt(raw.scale, 100);

        return {
            x: asInt(raw.x, -1),
            y: asInt(raw.y, -1),
            scale: scale > 0 ? scale : 100,
            direction: direction >= 0 && direction <= 7 ? direction : fallback.direction,
            animation: typeof raw.animation === 'string' && isAvatarAnimation(raw.animation) ? raw.animation : ''
        };
    });
};

/** '' when nothing was changed, so an untouched Hall of Fame stays an untouched row. */
export const serializeHallOfFameLayout = (slots: HallOfFameSlotLayout[]): string => {
    let last = -1;

    slots.forEach((slot, index) => {
        if (!isDefault(slot, index)) last = index;
    });

    if (last < 0) return '';

    return JSON.stringify(slots.slice(0, last + 1).map((slot, index) => (isDefault(slot, index) ? null : slot)));
};
