import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmulatorUnreachableView } from './EmulatorUnreachableView';

const detailsEnabled = vi.fn(() => false);

vi.mock('../../api/setup', async () => {
    const actual = await vi.importActual<typeof import('../../api/setup')>('../../api/setup');

    return { ...actual, emulatorDetailsEnabled: () => detailsEnabled() };
});

vi.mock('../loading/LoadingScene', () => ({ LoadingScene: () => null }));

afterEach(() => cleanup());

const problem = {
    kind: 'config',
    url: 'http://127.0.0.1:8088/configuration/renderer-config.json',
    error: 'Failed to fetch config'
} as const;

describe('EmulatorUnreachableView', () => {
    it('hides the address, the error and the checklist for players', () => {
        detailsEnabled.mockReturnValue(false);

        const { container } = render(<EmulatorUnreachableView problem={problem} />);
        const text = container.textContent ?? '';

        expect(text).not.toContain('127.0.0.1');
        expect(text).not.toContain('Failed to fetch');
        expect(container.querySelector('.setup-facts')).toBeNull();
        expect(container.querySelector('.setup-checklist')).toBeNull();
        expect(container.querySelector('.setup-btn--primary')).not.toBeNull();
    });

    it('shows the technical facts and the checklist for the operator', () => {
        detailsEnabled.mockReturnValue(true);

        const { container } = render(<EmulatorUnreachableView problem={problem} />);
        const text = container.textContent ?? '';

        expect(text).toContain(problem.url);
        expect(text).toContain(problem.error);
        expect(container.querySelectorAll('.setup-checklist li')).toHaveLength(3);
    });
});
