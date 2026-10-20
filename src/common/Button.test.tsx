import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './Button';

afterEach(() => cleanup());

const classesOf = (ui: ReactElement) => Array.from(render(ui).container.firstElementChild!.classList);

describe('Button', () => {
    it('renders the theme pill with accent and small size by default', () => {
        const classes = classesOf(<Button>Ok</Button>);

        expect(classes).toContain('ui-pill');
        expect(classes).toContain('ui-pill--accent');
        expect(classes).toContain('ui-pill--sm');
        expect(classes.some((name) => name.startsWith('habbo-btn'))).toBe(false);
    });

    it('maps variants to the pill modifiers', () => {
        expect(classesOf(<Button variant="danger">X</Button>)).toContain('ui-pill--danger');

        const secondary = classesOf(<Button variant="secondary">X</Button>);
        expect(secondary).toContain('ui-pill');
        expect(secondary).not.toContain('ui-pill--accent');
        expect(secondary).not.toContain('ui-pill--danger');
    });

    it('drops the small modifier for larger sizes', () => {
        expect(classesOf(<Button size="lg">X</Button>)).not.toContain('ui-pill--sm');
    });

    it('exposes active and disabled states', () => {
        expect(classesOf(<Button active>X</Button>)).toContain('is-active');

        const disabled = classesOf(<Button disabled>X</Button>);
        expect(disabled).toContain('is-disabled');
        expect(disabled).toContain('pointer-events-none');
    });

    it('keeps only the caller classes with skin="none"', () => {
        const classes = classesOf(
            <Button skin="none" classNames={['nitro-groups-button']}>
                X
            </Button>
        );

        expect(classes).toContain('nitro-groups-button');
        expect(classes.some((name) => name.startsWith('ui-pill'))).toBe(false);
    });
});
