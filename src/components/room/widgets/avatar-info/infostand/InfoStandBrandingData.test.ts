import { describe, expect, it } from 'vitest';
import { buildBrandingDataMap } from './InfoStandBrandingData';

describe('branding data map', () => {
    it('keeps a full image url and every key in order', () => {
        const map = buildBrandingDataMap(
            ['imageUrl', 'offsetX', 'offsetY', 'offsetZ'],
            ['http://127.0.0.1:8081/nitro-assets/c_images/Public-rooms/Olympus-reception1.png', '-300', '200', '9000']
        );

        expect([...map.entries()]).toEqual([
            ['imageUrl', 'http://127.0.0.1:8081/nitro-assets/c_images/Public-rooms/Olympus-reception1.png'],
            ['offsetX', '-300'],
            ['offsetY', '200'],
            ['offsetZ', '9000']
        ]);
    });

    it('never carries an empty key or an undefined value', () => {
        const map = buildBrandingDataMap(['imageUrl', '', 'clickUrl'], ['a.png', 'x']);

        expect(map.has('')).toBe(false);
        expect(map.get('clickUrl')).toBe('');
        for (const value of map.values()) expect(typeof value).toBe('string');
    });
});
