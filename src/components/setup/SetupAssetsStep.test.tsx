import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SetupState, setupText } from '../../api/setup';
import { SetupAssetsStep } from './SetupAssetsStep';

const checkAssetsFolder = vi.fn();
const checkSiteFolder = vi.fn();

vi.mock('../../api/setup', async () => {
    const actual = await vi.importActual<typeof import('../../api/setup')>('../../api/setup');

    return {
        ...actual,
        checkAssetsFolder: (dir: string, token: string) => checkAssetsFolder(dir, token),
        checkSiteFolder: (dir: string, token: string) => checkSiteFolder(dir, token)
    };
});

afterEach(() => {
    cleanup();
    checkAssetsFolder.mockReset();
    checkSiteFolder.mockReset();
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

const renderStep = (stepState: SetupState, assetsDir = '/srv/www/nitro-assets', siteDir = '/srv/www') => {
    const onDirChange = vi.fn();
    const onSiteDirChange = vi.fn();

    render(
        <SetupAssetsStep
            state={stepState}
            token="token"
            assetsUrl="http://localhost:8080/nitro-assets"
            assetsDir={assetsDir}
            siteDir={siteDir}
            onChange={vi.fn()}
            onDirChange={onDirChange}
            onSiteDirChange={onSiteDirChange}
            onTokenRefused={vi.fn()}
        />
    );

    return { onDirChange, onSiteDirChange };
};

describe('SetupAssetsStep', () => {
    it('asks for the folder on disk when the site serves the assets', () => {
        const { onDirChange } = renderStep(state);
        const field = screen.getByLabelText(setupText('setup.assets.dir.label'));

        expect(field).toHaveValue('/srv/www/nitro-assets');

        fireEvent.change(field, { target: { value: '/var/www/assets' } });

        expect(onDirChange).toHaveBeenCalledWith('/var/www/assets');
    });

    it('does not ask for it when the emulator already hosts the assets', () => {
        renderStep({ ...state, assets: { present: true, dir: '/opt/assets', folder: '/opt/assets', 'badges.usable': true } });

        expect(screen.queryByLabelText(setupText('setup.assets.dir.label'))).toBeNull();
        expect(screen.queryByRole('button', { name: setupText('setup.assets.dir.test') })).toBeNull();
        expect(screen.getByText('/opt/assets')).toBeInTheDocument();
    });

    it('leaves the source out when the site serves the assets', () => {
        renderStep(state);

        expect(screen.queryByText(setupText('setup.assets.source'))).toBeNull();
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
        expect(screen.queryByText(setupText('setup.assets.dir.hint'))).toBeNull();
        expect(screen.getByText(setupText('setup.assets.hint'))).toBeInTheDocument();
    });

    it('drops a folder answer that arrives after the folder was edited', async () => {
        let answer: (checked: { dir: string; ok: boolean }) => void = () => {};

        checkAssetsFolder.mockReturnValue(
            new Promise((resolve) => {
                answer = resolve;
            })
        );
        renderStep(state);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.assets.dir.test') }));
        fireEvent.change(screen.getByLabelText(setupText('setup.assets.dir.label')), { target: { value: '/var/www/assets' } });

        await act(async () => answer({ dir: '/srv/www/nitro-assets', ok: true }));

        expect(screen.queryByText(setupText('setup.assets.dir.status.ok'))).toBeNull();
        expect(screen.getByRole('button', { name: setupText('setup.assets.dir.test') })).toBeEnabled();
    });
});

describe('SetupAssetsStep website folder', () => {
    const asked: SetupState = { ...state, site: { folder: null, usable: false } };

    it('asks for the website folder next to the assets folder', () => {
        const { onSiteDirChange } = renderStep(asked);
        const field = screen.getByLabelText(setupText('setup.site.dir.label'));

        expect(field).toHaveValue('/srv/www');

        fireEvent.change(field, { target: { value: '/var/www/site/public' } });

        expect(onSiteDirChange).toHaveBeenCalledWith('/var/www/site/public');
    });

    it('still asks for it when the emulator hosts the assets', () => {
        renderStep({ ...asked, assets: { present: true, dir: '/opt/assets', folder: '/opt/assets', 'badges.usable': true } });

        expect(screen.getByLabelText(setupText('setup.site.dir.label'))).toBeInTheDocument();
        expect(screen.queryByLabelText(setupText('setup.assets.dir.label'))).toBeNull();
    });

    it('does not ask a plugin that cannot store it', () => {
        renderStep(state);

        expect(screen.queryByLabelText(setupText('setup.site.dir.label'))).toBeNull();
        expect(screen.queryByRole('button', { name: setupText('setup.site.dir.test') })).toBeNull();
    });

    it('reports a website folder that can take photos and voice messages', async () => {
        checkSiteFolder.mockResolvedValue({ dir: '/srv/www', ok: true });
        renderStep(asked, '/srv/www/nitro-assets', ' /srv/www ');

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.site.dir.test') }));

        expect(await screen.findByText(setupText('setup.assets.dir.status.ok'))).toBeInTheDocument();
        expect(screen.getByText(setupText('setup.site.dir.hint'))).toBeInTheDocument();
        expect(checkSiteFolder).toHaveBeenCalledWith('/srv/www', 'token');
        expect(checkAssetsFolder).not.toHaveBeenCalled();
    });

    it('explains why a website folder cannot take them', async () => {
        checkSiteFolder.mockResolvedValue({ dir: '/srv/www', ok: false, error: 'usercontent_unwritable' });
        renderStep(asked);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.site.dir.test') }));

        expect(await screen.findByText(setupText('setup.site.dir.fail.usercontent_unwritable'))).toBeInTheDocument();
    });

    it('says when the website folder is not on the emulator machine', async () => {
        checkSiteFolder.mockResolvedValue({ dir: '/srv/www', ok: false, error: 'folder_not_found' });
        renderStep(asked);

        fireEvent.click(screen.getByRole('button', { name: setupText('setup.site.dir.test') }));

        expect(await screen.findByText(setupText('setup.assets.dir.fail.folder_not_found'))).toBeInTheDocument();
    });
});
