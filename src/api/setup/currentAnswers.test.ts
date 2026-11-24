import { describe, expect, it } from 'vitest';
import { answersFromConfig } from './currentAnswers';

const detected = {
    socketUrl: 'ws://localhost:2096',
    assetsUrl: 'http://localhost:8088/nitro-assets',
    assetsDir: '/srv/www/nitro-assets',
    siteDir: '/srv/www',
    ipHeader: 'X-Real-IP',
    hotelName: ''
};

describe('answersFromConfig', () => {
    it('starts a reopened setup from the values the hotel runs with', () => {
        const config: Record<string, unknown> = {
            'socket.url': 'wss://hotel.test/ws',
            'asset.url': 'https://cdn.hotel.test/nitro-assets/bundled',
            'hotel.name': 'Bobba'
        };

        expect(answersFromConfig((key) => config[key], detected)).toEqual({
            socketUrl: 'wss://hotel.test/ws',
            assetsUrl: 'https://cdn.hotel.test/nitro-assets',
            assetsDir: '/srv/www/nitro-assets',
            siteDir: '/srv/www',
            ipHeader: 'X-Real-IP',
            hotelName: 'Bobba'
        });
    });

    it('falls back to the detected values when the config has none', () => {
        expect(answersFromConfig(() => null, detected)).toEqual(detected);
    });

    it('ignores an asset url that does not follow the bundled layout', () => {
        expect(answersFromConfig((key) => (key === 'asset.url' ? 'https://cdn.hotel.test/other' : null), detected).assetsUrl).toBe(detected.assetsUrl);
    });
});
