import { describe, expect, it } from 'vitest';
import { buildSetupConfig, completeConfig, defaultAnswers, rendererAssetKeys } from './buildSetupConfig';
import type { SetupState } from './setupApi';

const state: SetupState = {
    completed: false,
    writable: true,
    loopback: true,
    discovered: {
        'base.url': 'http://localhost:8088',
        'site.url': 'http://localhost:8080',
        'assets.url': 'http://localhost:8080/nitro-assets',
        renderer: {
            'socket.url': 'ws://localhost:2096',
            'api.url': 'http://localhost:8088',
            'asset.url': 'http://localhost:8080/nitro-assets/bundled'
        },
        ui: { 'url.prefix': 'http://localhost:8080' }
    },
    auth: { required: false, 'min.rank': 7, account: null },
    emulator: { version: '3.5.5', 'ws.port': 2096, tls: false },
    assets: { present: false },
    ui: { 'configuration.dir': 'C:\\arcturus\\plugins\\olympus-ui' }
};

describe('buildSetupConfig', () => {
    it('precompiles the answers from the discovered values', () => {
        expect(defaultAnswers(state)).toEqual({
            socketUrl: 'ws://localhost:2096',
            assetsUrl: 'http://localhost:8080/nitro-assets',
            assetsDir: '',
            hotelName: ''
        });
    });

    it('sends nothing when the user keeps the discovered values', () => {
        expect(buildSetupConfig(state, defaultAnswers(state))).toEqual({ renderer: {}, ui: {} });
    });

    it('ignores blank answers and a trailing slash on the assets url', () => {
        const answers = { socketUrl: '  ', assetsUrl: 'http://localhost:8080/nitro-assets/', assetsDir: '  ', hotelName: '   ' };

        expect(buildSetupConfig(state, answers)).toEqual({ renderer: {}, ui: {} });
    });

    it('overrides socket.url and the hotel name', () => {
        const answers = { socketUrl: 'wss://hotel.example.com:2096', assetsUrl: state.discovered['assets.url'], assetsDir: '', hotelName: ' Olympus ' };

        expect(buildSetupConfig(state, answers)).toEqual({
            renderer: { 'socket.url': 'wss://hotel.example.com:2096' },
            ui: { 'hotel.name': 'Olympus' }
        });
    });

    it('derives every asset key from a custom assets url', () => {
        const answers = { ...defaultAnswers(state), assetsUrl: 'https://cdn.example.com/client/' };

        expect(buildSetupConfig(state, answers).renderer).toEqual({
            'asset.url': 'https://cdn.example.com/client/bundled',
            'image.library.url': 'https://cdn.example.com/client/c_images/',
            'hof.furni.url': 'https://cdn.example.com/client/dcr/hof_furni',
            'images.url': 'https://cdn.example.com/client/images',
            'gamedata.url': 'https://cdn.example.com/client/gamedata',
            'sounds.url': 'https://cdn.example.com/client/sounds/%sample%.mp3'
        });
        expect(rendererAssetKeys('https://cdn.example.com/client')).toEqual(rendererAssetKeys('https://cdn.example.com/client/'));
    });
});

describe('assets folder on disk', () => {
    const configured: SetupState = { ...state, assets: { present: false, folder: '/srv/www/nitro-assets', 'badges.usable': true } };

    it('sends the folder the user typed', () => {
        const answers = { ...defaultAnswers(state), assetsDir: ' /srv/www/nitro-assets ' };

        expect(buildSetupConfig(state, answers).assets).toEqual({ dir: '/srv/www/nitro-assets' });
    });

    it('starts from the folder the badges are already written to and leaves it alone', () => {
        expect(defaultAnswers(configured).assetsDir).toBe('/srv/www/nitro-assets');
        expect(buildSetupConfig(configured, defaultAnswers(configured))).toEqual({ renderer: {}, ui: {} });
    });

    it('sends a known folder again while badges cannot be written yet', () => {
        const hosted: SetupState = { ...state, assets: { present: true, dir: '/opt/assets', folder: '/opt/assets', 'badges.usable': false } };

        expect(buildSetupConfig(hosted, defaultAnswers(hosted)).assets).toEqual({ dir: '/opt/assets' });
    });
});

describe('completeConfig', () => {
    it('applies the overrides on top of the proposal and flags the setup as completed', () => {
        const proposal = { 'socket.url': 'ws://localhost:2096', 'hotel.name': 'My Hotel', 'setup.completed': false, 'logout.redirect.url': '' };

        expect(completeConfig(proposal, { 'hotel.name': 'Olympus', 'logout.redirect.url': null })).toEqual({
            'socket.url': 'ws://localhost:2096',
            'hotel.name': 'Olympus',
            'setup.completed': true
        });
        expect(proposal['setup.completed']).toBe(false);
    });
});
