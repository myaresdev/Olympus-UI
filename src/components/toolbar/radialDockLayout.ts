export interface RadialDockSlot {
    angle: number;
    radius: number;
}

export interface RadialDockLayout {
    slots: RadialDockSlot[];
    width: number;
    height: number;
    closedWidth: number;
    closedHeight: number;
    hubLeft: number;
    hubBottom: number;
    hubCenterX: number;
    hubCenterY: number;
}

/* Seat table: the nth name here takes the nth seat of the fan, ring by ring, top to bottom.
   Order is a product decision, never derived from the DOM. Icons missing from the table
   queue up behind the named ones in DOM order. */
export const RADIAL_SEAT_ORDER: string[] = [
    'habbo',
    'house',
    'rooms',
    'catalog',
    'inventory',
    'pearphone',
    'fortune-wheel',
    'buildersclub',
    'me-badge-creator',
    'me-forums',
    'progression',
    'game',
    'stories',
    'wired-tools',
    'youtube',
    'soundboard',
    'buildheight',
    'me-helper-tool',
    'modtools',
    'housekeeping'
];

/* Permission-gated icons. They always open a ring of their own past the base rings, so
   the base icons sit on the same seats for a user who does not see them. */
export const RADIAL_OUTER_SEATS: string[] = ['me-helper-tool', 'modtools', 'housekeeping'];

/* Hand-tuned overrides keyed by the seat the formula produces, so they follow the position
   and not whichever icon happens to sit there. A seat that stops existing drops its tweak. */
export const RADIAL_SEAT_TWEAKS: { radius: number; angle: number; toRadius: number; toAngle: number }[] = [];

/* Same diameter as the friends sphere on the right (--friends-dock-sphere-size), so the
   two ends of the dock match. */
export const RADIAL_HUB_SIZE = 92;
export const RADIAL_SLOT_SIZE = 44;

/* Six sprites are too big for a 44px circle (rooms/progression/inventory are 44 wide,
   game 43, pearphone and wired-tools 45 tall). Their circle grows instead of the sprite shrinking. */
export const RADIAL_WIDE_SLOT_SIZE = 52;
export const RADIAL_WIDE_SEATS: string[] = ['rooms', 'progression', 'game', 'inventory', 'pearphone', 'wired-tools'];

/* The fan sweeps from above the hub down to the dock line, so the room stays uncovered on the left. */
export const RADIAL_SPAN_TOP = 125;
export const RADIAL_SPAN_FLOOR = -32;

/* Daylight between any two neighbouring circles. Every pair is spaced on its own two
   diameters, so a 44px neighbour sits as close as a 52px one and nothing ever touches. */
export const RADIAL_CLEARANCE = 4;
/* Breath between the hub and the first ring. */
export const RADIAL_HUB_GAP = 8;
const RADIAL_EDGE_PADDING = 6;

/* Pivot of the fan = centre of the hub = centre line of the 46px dock band, whose bottom
   edge is the shell's bottom. The hub hangs past the band like the friends sphere does;
   FlatChrome.css corrects the shell offset when the cluster is zoomed. */
export const RADIAL_DOCK_BAND_CENTER = 23;
const RADIAL_PIVOT_Y = RADIAL_DOCK_BAND_CENTER;
const RADIAL_HUB_BOTTOM = RADIAL_PIVOT_Y - RADIAL_HUB_SIZE / 2;

/* Satellites may hang as low as the hub does, never lower, and never left of its edge. */
const RADIAL_LEFT_LIMIT = RADIAL_HUB_SIZE / 2;
const RADIAL_ROLL_RANGE = 120;
const RADIAL_ROLL_STEPS = 48;

interface RadialPoint {
    x: number;
    y: number;
    angle: number;
    radius: number;
    size: number;
}

const toDegrees = (radians: number): number => (radians * 180) / Math.PI;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const round = (value: number): number => Math.round(value * 100) / 100;

const tweakSeat = (slot: RadialDockSlot): RadialDockSlot => {
    const tweak = RADIAL_SEAT_TWEAKS.find((entry) => entry.radius === slot.radius && entry.angle === slot.angle);

    return tweak ? { angle: tweak.toAngle, radius: tweak.toRadius } : slot;
};

const toPoint = (angle: number, radius: number, size: number): RadialPoint => {
    const seat = tweakSeat({ angle: round(angle), radius: round(radius) });
    const radians = toRadians(seat.angle);

    return { x: seat.radius * Math.cos(radians), y: seat.radius * Math.sin(radians), angle: seat.angle, radius: seat.radius, size };
};

const clearance = (a: RadialPoint, b: RadialPoint): number => Math.hypot(a.x - b.x, a.y - b.y) - (a.size + b.size) / 2;

/* Where a circle of this size comes to rest on the ray at `angle`: the smallest radius at
   which it clears the hub and every circle of the ring inside it. */
const restingRadius = (angle: number, size: number, inner: RadialPoint[]): number => {
    const radians = toRadians(angle);
    const ux = Math.cos(radians);
    const uy = Math.sin(radians);

    let radius = RADIAL_HUB_SIZE / 2 + RADIAL_HUB_GAP + size / 2;

    for (const circle of inner) {
        const reach = (circle.size + size) / 2 + RADIAL_CLEARANCE;
        const along = ux * circle.x + uy * circle.y;
        const discriminant = along * along - (circle.x * circle.x + circle.y * circle.y) + reach * reach;

        if (discriminant > 0) radius = Math.max(radius, along + Math.sqrt(discriminant));
    }

    return radius;
};

/* A satellite may lean past the vertical, but its centre never crosses the hub's left edge. */
const topAngle = (radius: number): number => Math.min(RADIAL_SPAN_TOP, toDegrees(Math.acos(Math.max(-1, -RADIAL_LEFT_LIMIT / radius))));

/* Satellites may never dip below the hub's bottom edge. */
const fits = (point: RadialPoint): boolean => point.angle >= RADIAL_SPAN_FLOOR && point.y - point.size / 2 >= -RADIAL_HUB_SIZE / 2 - 0.01;

const restAt = (angle: number, size: number, inner: RadialPoint[]): RadialPoint => toPoint(angle, restingRadius(angle, size, inner), size);

/* Rolls the next circle down the chain: it stays on the inner ring and stops where it is
   exactly one clearance away from the circle before it. */
const rollDown = (previous: RadialPoint[], size: number, inner: RadialPoint[]): RadialPoint => {
    const last = previous[previous.length - 1];
    const slack = (point: RadialPoint): number => Math.min(...previous.map((other) => clearance(point, other) - RADIAL_CLEARANCE));

    let high = last.angle;
    let low = last.angle - RADIAL_ROLL_RANGE;

    for (let step = 0; step < RADIAL_ROLL_STEPS; step++) {
        const middle = (high + low) / 2;

        if (slack(restAt(middle, size, inner)) < 0) high = middle;
        else low = middle;
    }

    return restAt(low, size, inner);
};

/* Lays a chain of circles on the ring inside it, top to bottom, as many as fit. */
const chainFrom = (startAngle: number, sizes: number[], inner: RadialPoint[]): RadialPoint[] => {
    const chain = [restAt(startAngle, sizes[0], inner)];

    for (let index = 1; index < sizes.length; index++) {
        const next = rollDown(chain, sizes[index], inner);

        if (!fits(next)) break;

        chain.push(next);
    }

    return chain;
};

/* One ring: the chain is laid from the top of the span, then re-laid lower by half of the
   room left over, so it sits centred on the span like the ring inside it. */
const packRing = (sizes: number[], inner: RadialPoint[]): RadialPoint[] => {
    let top = RADIAL_SPAN_TOP;

    for (let pass = 0; pass < 3; pass++) top = topAngle(restingRadius(top, sizes[0], inner));

    const trial = chainFrom(top, sizes, inner);
    const last = trial[trial.length - 1];
    const floor = Math.max(RADIAL_SPAN_FLOOR, -toDegrees(Math.asin(Math.min(1, (RADIAL_HUB_SIZE / 2 - last.size / 2) / last.radius))));
    const room = Math.max(0, last.angle - floor);
    const chain = chainFrom(top - room / 2, sizes.slice(0, trial.length), inner);

    return chain.length === trial.length ? chain : trial;
};

const packRings = (sizes: number[], previous: RadialPoint[] | null): RadialPoint[] => {
    const points: RadialPoint[] = [];

    let queue = sizes;
    let inner = previous ?? [];

    while (queue.length > 0) {
        const ring = packRing(queue, inner);

        points.push(...ring);
        queue = queue.slice(ring.length);
        inner = [...inner, ...ring];
    }

    return points;
};

/* `seats` lists the circle diameter of every satellite in seat order (a bare count means
   all 44px). The last `outerCount` satellites never share a ring with the base ones. */
export const resolveRadialDockLayout = (seats: number | number[], outerCount = 0): RadialDockLayout => {
    const sizes = typeof seats === 'number' ? new Array<number>(Math.max(0, Math.trunc(seats))).fill(RADIAL_SLOT_SIZE) : seats;
    const outer = Math.min(sizes.length, Math.max(0, Math.trunc(outerCount)));
    const base = packRings(sizes.slice(0, sizes.length - outer), null);
    const points = [...base, ...packRings(sizes.slice(sizes.length - outer), base.length > 0 ? base : null)];

    const halfHub = RADIAL_HUB_SIZE / 2;
    const leftReach = Math.max(halfHub, RADIAL_SLOT_SIZE / 2 + RADIAL_LEFT_LIMIT, ...points.map((point) => point.size / 2 - point.x));
    const rightReach = Math.max(halfHub, ...points.map((point) => point.size / 2 + point.x));
    const topReach = Math.max(halfHub, ...points.map((point) => point.size / 2 + point.y));
    const hubCenterX = RADIAL_EDGE_PADDING + leftReach;
    const hubLeft = round(hubCenterX - halfHub);

    return {
        slots: points.map((point) => ({ angle: point.angle, radius: point.radius })),
        width: round(hubCenterX + rightReach + RADIAL_EDGE_PADDING),
        height: round(RADIAL_PIVOT_Y + topReach + RADIAL_EDGE_PADDING),
        closedWidth: round(hubLeft + RADIAL_HUB_SIZE + RADIAL_EDGE_PADDING),
        closedHeight: RADIAL_HUB_BOTTOM + RADIAL_HUB_SIZE + RADIAL_EDGE_PADDING,
        hubLeft,
        hubBottom: RADIAL_HUB_BOTTOM,
        hubCenterX: round(hubCenterX),
        hubCenterY: RADIAL_PIVOT_Y
    };
};
