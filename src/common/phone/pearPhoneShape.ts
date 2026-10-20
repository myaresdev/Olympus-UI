/* The capture window is a pear-shaped phone traced from the design mockup:
   a short neck left of centre for the title, a right flank that swells out
   early, a nearly straight left flank and a round base with the controls.
   The outline is stored as 40 points of the unit box, sampled by arc length,
   and turned into a closed Catmull-Rom spline for any width/height. */
export const PHONE_WIDTH = 480;
export const PHONE_HEIGHT = 671;
/* white shell and dark screen bezel, both drawn as strokes of the outline */
export const PHONE_RING = 6;
export const PHONE_BEZEL = 8;

/* The body is transparent in live mode, so the room shows through 1:1 and the
   frame marks exactly the 320x320 room pixels the shutter captures. The taken
   photograph is shown in the same box, again 1:1. */
export const CAPTURE_SIZE = 320;
export const FRAME_LEFT = 65;
export const FRAME_TOP = 236;

export const PEAR_OUTLINE: ReadonlyArray<readonly [number, number]> = [
    [0.3872, 0.0056], [0.4787, 0.0153], [0.5509, 0.0502], [0.5936, 0.1060],
    [0.6284, 0.1682], [0.6798, 0.2258], [0.7469, 0.2772], [0.8181, 0.3259],
    [0.8836, 0.3776], [0.9350, 0.4345], [0.9699, 0.4967], [0.9901, 0.5632],
    [0.9964, 0.6324], [0.9891, 0.7016], [0.9693, 0.7682], [0.9356, 0.8307],
    [0.8851, 0.8880], [0.8181, 0.9360], [0.7375, 0.9695], [0.6471, 0.9885],
    [0.5504, 0.9970], [0.4511, 0.9985], [0.3534, 0.9929], [0.2620, 0.9773],
    [0.1798, 0.9468], [0.1123, 0.8999], [0.0639, 0.8423], [0.0322, 0.7790],
    [0.0125, 0.7124], [0.0031, 0.6432], [0.0042, 0.5725], [0.0151, 0.5033],
    [0.0353, 0.4368], [0.0634, 0.3724], [0.0962, 0.3099], [0.1299, 0.2478],
    [0.1606, 0.1845], [0.1892, 0.1205], [0.2302, 0.0618], [0.2983, 0.0208]
];

const fmt = (value: number): string => String(Math.round(value * 100) / 100);

export const pearPath = (width: number = PHONE_WIDTH, height: number = PHONE_HEIGHT): string => {
    const points = PEAR_OUTLINE.map(([x, y]) => [x * width, y * height]);
    const count = points.length;
    const at = (index: number) => points[(index + count) % count];
    const parts = [`M ${fmt(at(0)[0])} ${fmt(at(0)[1])}`];

    for (let index = 0; index < count; index++) {
        const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];

        parts.push(`C ${fmt(c1[0])} ${fmt(c1[1])} ${fmt(c2[0])} ${fmt(c2[1])} ${fmt(p2[0])} ${fmt(p2[1])}`);
    }

    parts.push('Z');

    return parts.join(' ');
};

export const pearClipPath = (width: number = PHONE_WIDTH, height: number = PHONE_HEIGHT): string => `path('${pearPath(width, height)}')`;

export interface SideButton {
    x: number;
    y: number;
    angle: number;
    length: number;
}

/* volume keys on the left flank, power key on the right: outline points 33/34
   and 8, each key lying along the local tangent and pushed out along the
   normal so that it protrudes from the shell */
const SIDE_BUTTONS: ReadonlyArray<{ index: number; length: number }> = [
    { index: 33, length: 34 },
    { index: 34, length: 34 },
    { index: 8, length: 46 }
];
const SIDE_BUTTON_PROTRUSION = 3;

export const pearSideButtons = (width: number = PHONE_WIDTH, height: number = PHONE_HEIGHT): SideButton[] => {
    const count = PEAR_OUTLINE.length;
    const at = (index: number) => {
        const [x, y] = PEAR_OUTLINE[(index + count) % count];

        return [x * width, y * height];
    };

    return SIDE_BUTTONS.map(({ index, length }) => {
        const [x, y] = at(index);
        const [px, py] = at(index - 1);
        const [nx, ny] = at(index + 1);
        const tangent = Math.atan2(ny - py, nx - px);
        const outward = x < width / 2 ? -1 : 1;
        const normalX = Math.sin(tangent) * -1;
        const normalY = Math.cos(tangent);
        const sign = Math.sign(normalX) === outward ? 1 : -1;

        return {
            x: x + normalX * sign * SIDE_BUTTON_PROTRUSION,
            y: y + normalY * sign * SIDE_BUTTON_PROTRUSION,
            angle: (tangent * 180) / Math.PI,
            length
        };
    });
};
