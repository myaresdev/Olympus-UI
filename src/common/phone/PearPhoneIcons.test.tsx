import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PearPhoneIcons } from './PearPhoneIcons';
import { PHONE_HEIGHT, PHONE_WIDTH } from './pearPhoneShape';

describe('PearPhoneIcons.Phone', () => {
    it('draws the shell, three side keys, notch and home bar in the current ink', () => {
        const { container } = render(<PearPhoneIcons.Phone />);
        const svg = container.querySelector('svg');

        expect(svg?.getAttribute('viewBox')).toBe(`0 0 ${PHONE_WIDTH} ${PHONE_HEIGHT}`);
        expect(container.querySelectorAll('line')).toHaveLength(3);
        expect(container.querySelector('path')?.getAttribute('stroke')).toBe('currentColor');
        expect(container.querySelector('path')?.getAttribute('fill')).toContain('var(--ui-surface');
        expect(container.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
        expect(container.querySelector('rect')?.getAttribute('fill')).toBe('currentColor');
    });

    it('puts two keys on the left flank and one on the right', () => {
        const { container } = render(<PearPhoneIcons.Phone />);
        const keys = Array.from(container.querySelectorAll('line')).map((line) => ({
            x: (Number(line.getAttribute('x1')) + Number(line.getAttribute('x2'))) / 2,
            y: (Number(line.getAttribute('y1')) + Number(line.getAttribute('y2'))) / 2
        }));
        const body = PHONE_WIDTH - 2 * 52;
        const left = keys.filter((key) => key.x < body * 0.1);
        const right = keys.filter((key) => key.x > body * 0.85);

        expect(left).toHaveLength(2);
        expect(right).toHaveLength(1);
        for (const key of keys) expect(key.y).toBeGreaterThan(0);
    });
});
