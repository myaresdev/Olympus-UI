import { describe, expect, it } from 'vitest';
import {
    buildSetupConfig,
    completeConfig,
    defaultAnswers,
    ipHeaderChoices,
    PROXY_IP_HEADERS,
    rendererAssetKeys,
    siteDirAfterAssetsDir,
    siteDirFromAssetsDir
} from './buildSetupConfig';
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
            siteDir: '',
            ipHeader: '',
            hotelName: ''
        });
    });

    it('sends nothing when the user keeps the discovered values', () => {
        expect(buildSetupConfig(state, defaultAnswers(state))).toEqual({ renderer: {}, ui: {} });
    });

    it('ignores blank answers and a trailing slash on the assets url', () => {
        const answers = { ...defaultAnswers(state), socketUrl: '  ', assetsUrl: 'http://localhost:8080/nitro-assets/', assetsDir: '  ', siteDir: '  ', hotelName: '   ' };

        expect(buildSetupConfig(state, answers)).toEqual({ renderer: {}, ui: {} });
    });

    it('overrides socket.url and the hotel name', () => {
        const answers = { ...defaultAnswers(state), socketUrl: 'wss://hotel.example.com:2096', hotelName: ' Olympus ' };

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

describe('website folder on disk', () => {
    const asked: SetupState = { ...state, site: { folder: null, usable: false } };
    const configured: SetupState = { ...state, site: { folder: '/srv/www', usable: true } };

    it('sends the folder the user typed', () => {
        const answers = { ...defaultAnswers(asked), siteDir: ' /srv/www ' };

        expect(buildSetupConfig(asked, answers).site).toEqual({ dir: '/srv/www' });
    });

    it('starts from the folder user content is already saved in and leaves it alone', () => {
        expect(defaultAnswers(configured).siteDir).toBe('/srv/www');
        expect(buildSetupConfig(configured, defaultAnswers(configured))).toEqual({ renderer: {}, ui: {} });
    });

    it('sends a known folder again while user content cannot be written yet', () => {
        const unusable: SetupState = { ...state, site: { folder: '/srv/www', usable: false } };

        expect(buildSetupConfig(unusable, defaultAnswers(unusable)).site).toEqual({ dir: '/srv/www' });
    });

    it('is not sent to a plugin that does not ask for it', () => {
        expect(buildSetupConfig(state, { ...defaultAnswers(state), siteDir: '/srv/www' })).toEqual({ renderer: {}, ui: {} });
    });

    it('reads the website folder from an assets folder kept inside it', () => {
        expect(siteDirFromAssetsDir(' /srv/www/nitro-assets/ ')).toBe('/srv/www');
        expect(siteDirFromAssetsDir('C:\\hotel\\public\\Nitro-Assets')).toBe('C:\\hotel\\public');
        expect(siteDirFromAssetsDir('/opt/assets')).toBe('');
    });

    it('follows the assets folder until the user types a folder of their own', () => {
        const following = { ...defaultAnswers(asked), assetsDir: '/srv/www/nitro-assets', siteDir: '/srv/www' };
        const typed = { ...following, siteDir: '/var/www/site/public' };

        expect(siteDirAfterAssetsDir(defaultAnswers(asked), '/srv/www/nitro-assets')).toBe('/srv/www');
        expect(siteDirAfterAssetsDir(following, '/home/hotel/public/nitro-assets')).toBe('/home/hotel/public');
        expect(siteDirAfterAssetsDir(typed, '/home/hotel/public/nitro-assets')).toBe('/var/www/site/public');
    });
});

describe('behind a proxy', () => {
    const withProxy = (ipHeader: string, seen: string[] = []): SetupState => ({
        ...state,
        proxy: { 'ip.header': ipHeader, 'ip.headers.seen': seen, 'public.url': '' }
    });

    it('proposes the header found on the request and sends it', () => {
        const proxied = withProxy('', ['CF-Connecting-IP', 'X-Forwarded-For']);

        expect(defaultAnswers(proxied).ipHeader).toBe('CF-Connecting-IP');
        expect(buildSetupConfig(proxied, defaultAnswers(proxied)).proxy).toEqual({ 'ip.header': 'CF-Connecting-IP' });
    });

    it('keeps the header already in use', () => {
        const configured = withProxy('X-Real-IP', ['CF-Connecting-IP']);

        expect(defaultAnswers(configured).ipHeader).toBe('X-Real-IP');
        expect(buildSetupConfig(configured, defaultAnswers(configured))).toEqual({ renderer: {}, ui: {} });
    });

    it('clears the header when players connect directly', () => {
        const configured = withProxy('X-Real-IP');

        expect(buildSetupConfig(configured, { ...defaultAnswers(configured), ipHeader: '' }).proxy).toEqual({ 'ip.header': '' });
    });

    it('tells the emulator the address the browser reached it at', () => {
        const direct = withProxy('');

        expect(buildSetupConfig(direct, defaultAnswers(direct), 'https://hotel.example.com:8088/').proxy).toEqual({
            'public.url': 'https://hotel.example.com:8088'
        });
    });

    it('says nothing when the emulator already sees that address', () => {
        const direct = withProxy('');

        expect(buildSetupConfig(direct, defaultAnswers(direct), 'http://LOCALHOST:8088/')).toEqual({ renderer: {}, ui: {} });
        expect(buildSetupConfig(direct, defaultAnswers(direct))).toEqual({ renderer: {}, ui: {} });
    });

    it('proposes the socket on the host the browser reached when the emulator only sees its local address', () => {
        const hidden: SetupState = {
            ...withProxy(''),
            discovered: {
                ...state.discovered,
                'base.url': 'http://127.0.0.1:8088',
                renderer: { ...state.discovered.renderer, 'socket.url': 'ws://127.0.0.1:2096' }
            }
        };
        const answers = defaultAnswers(hidden, 'https://hotel.example.com/emu');

        expect(answers.socketUrl).toBe('wss://hotel.example.com:2096');
        expect(buildSetupConfig(hidden, answers, 'https://hotel.example.com/emu')).toEqual({
            renderer: { 'socket.url': 'wss://hotel.example.com:2096' },
            ui: {},
            proxy: { 'public.url': 'https://hotel.example.com/emu' }
        });
        expect(defaultAnswers(hidden, 'http://203.0.113.9:8088').socketUrl).toBe('ws://203.0.113.9:2096');
        expect(defaultAnswers({ ...hidden, emulator: { ...hidden.emulator, tls: true } }, 'http://203.0.113.9:8088').socketUrl).toBe('wss://203.0.113.9:2096');
    });

    it('keeps the discovered socket when the emulator sees a public host or the browser runs on its machine', () => {
        const seen: SetupState = { ...state, discovered: { ...state.discovered, renderer: { 'socket.url': 'wss://emu.hotel.example.com:2096' } } };

        expect(defaultAnswers(seen, 'https://hotel.example.com/emu').socketUrl).toBe('wss://emu.hotel.example.com:2096');
        expect(defaultAnswers(state, 'http://127.0.0.1:8088').socketUrl).toBe('ws://localhost:2096');
        expect(defaultAnswers(state, 'not an address').socketUrl).toBe('ws://localhost:2096');
    });

    it('leaves a plugin without these settings alone', () => {
        const answers = { ...defaultAnswers(state), ipHeader: 'X-Real-IP' };

        expect(buildSetupConfig(state, answers, 'https://hotel.example.com')).toEqual({ renderer: {}, ui: {} });
    });

    it('offers a custom header next to the usual ones', () => {
        expect(ipHeaderChoices('')).toEqual(PROXY_IP_HEADERS);
        expect(ipHeaderChoices('X-Real-IP')).toEqual(PROXY_IP_HEADERS);
        expect(ipHeaderChoices('Fly-Client-IP')).toEqual([...PROXY_IP_HEADERS, 'Fly-Client-IP']);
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
