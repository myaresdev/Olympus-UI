import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SetupState, setupText } from '../../api/setup';
import { SetupAssetsStep } from './SetupAssetsStep';

const checkAssetsFolder = vi.fn();

vi.mock('../../api/setup', async () => {
    const actual = await vi.importActual<typeof import('../../api/setup')>('../../api/setup');

    return { ...actual, checkAssetsFolder: (dir: string, token: string) => checkAssetsFolder(dir, token) };
});

afterEach(() => {
    cleanup();
    checkAssetsFolder.mockReset();
});

const state: SetupState = {
    completed: false,
    writable: true,
    loopback: true,
    discovered: {
        'base.url': 'http://localhost:8088',
        'site.url': 'http://localhost:8080',
        'assets.url': 'http://localhost:8080/nitro-assets',
        renderer: {},
        ui: {}
    },
    auth: { required: false, 'min.rank': 7, account: null },
    emulator: { version: '3.5.5', 'ws.port': 2096, tls: false },
    assets: { present: false },
    ui: { 'configuration.dir': '/opt/arcturus/plugins/olympus-ui' }
};

const renderStep = (stepState: SetupState, assetsDir = '/srv/www/nitro-assets') => {
    const onDirChange = vi.fn();

    render(
        <SetupAssetsStep
            state={stepState}
            token="token"
            assetsUrl="http://localhost:8080/nitro-assets"
            assetsDir={assetsDir}
            onChange={vi.fn()}
            onDirChange={onDirChange}
            onTokenRefused={vi.fn()}
        />
    );

    return onDirChange;
};

describe('SetupAssetsStep', () => {
    it('asks for the folder on disk when the site serves the assets', () => {
        const onDirChange = renderStep(state);
        const field = screen.getByLabelText(setupText('setup.assets.dir.label'));

        expect(field).toHaveValue('/srv/www/nitro-assets');

        fireEvent.change(field, { target: { value: '/var/www/assets' } });

        expect(onDirChange).toHaveBeenCalledWith('/var/www/assets');
    });

    it('does not ask for it when the emulator already hosts the assets', () => {
        renderStep({ ...state, assets: { present: true, dir: '/opt/assets', folder: '/opt/assets', 'badges.usable': true } });

        expect(screen.queryByLabelText(setupText('setup.assets.dir.label'))).toBeNull();
        expect(screen.queryByRole('button', { name: setupText('setup.assets.dir.test') })).toBeNull();
    });

    it('reports a folder that holds the badges and can be written', async () => {
        checkAssetsFolder.mockResolvedValue({ dir: '/srv/www/nitro-assets', ok: true });
        renderStep(state, ' /srv/www/nitro-assets ');

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.assets.dir.test') }));

        expect(await screen.findByText(setupText('setup.assets.dir.status.ok'))).toBeInTheDocument();
        expect(checkAssetsFolder).toHaveBeenCalledWith('/srv/www/nitro-assets', 'token');
    });

    it('explains why a folder cannot take the badges', async () => {
        checkAssetsFolder.mockResolvedValue({ dir: '/srv/www/nitro-assets', ok: false, error: 'badge_folder_unusable' });
        renderStep(state);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.assets.dir.test') }));

        expect(await screen.findByText(setupText('setup.assets.dir.fail.badge_folder_unusable'))).toBeInTheDocument();
        expect(screen.getByText(setupText('setup.assets.dir.status.fail'))).toBeInTheDocument();
    });
});
