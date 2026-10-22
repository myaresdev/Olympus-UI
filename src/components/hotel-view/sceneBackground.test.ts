import { describe, expect, it } from 'vitest';
import { defaultSceneBackground, parseSceneBackground, sceneBackgroundImage, serializeSceneBackground } from './sceneBackground';

describe('parseSceneBackground', () => {
    it('tells an image, a solid colour and a gradient apart', () => {
        expect(parseSceneBackground('')).toEqual({ kind: 'none' });
        expect(parseSceneBackground('${images.url}/reception/pool.png')).toEqual({ kind: 'image', url: '${images.url}/reception/pool.png' });
        expect(parseSceneBackground(' #27AFCF ')).toEqual({ kind: 'solid', color: '#27afcf' });
        expect(parseSceneBackground('linear-gradient(180deg, #8FD3FF, #27afcf)')).toEqual({ kind: 'gradient', angle: 180, from: '#8fd3ff', to: '#27afcf' });
    });

    it('treats anything that is not a strict hex colour or gradient as an image url', () => {
        expect(parseSceneBackground('red').kind).toBe('image');
        expect(parseSceneBackground('linear-gradient(180deg, red, blue)').kind).toBe('image');
        expect(parseSceneBackground('#27afcf; color: red').kind).toBe('image');
    });
});

describe('serializeSceneBackground', () => {
    it('round-trips every kind and normalises the angle', () => {
        expect(serializeSceneBackground(parseSceneBackground('#ABC'))).toBe('#abc');
        expect(serializeSceneBackground({ kind: 'gradient', angle: -90, from: '#000', to: '#FFF' })).toBe('linear-gradient(270deg, #000, #fff)');
        expect(serializeSceneBackground({ kind: 'none' })).toBe('');
        expect(serializeSceneBackground({ kind: 'image', url: 'x.png' })).toBe('x.png');
    });
});

describe('sceneBackgroundImage', () => {
    const resolve = (url: string) => url.replace('${images.url}', 'http://cms/images');

    it('produces a background-image for each kind', () => {
        expect(sceneBackgroundImage('', resolve)).toBe('none');
        expect(sceneBackgroundImage('${images.url}/reception/pool.png', resolve)).toBe('url("http://cms/images/reception/pool.png")');
        expect(sceneBackgroundImage('#112233', resolve)).toBe('linear-gradient(#112233, #112233)');
        expect(sceneBackgroundImage('linear-gradient(135deg, #f6d365, #fda085)', resolve)).toBe('linear-gradient(135deg, #f6d365, #fda085)');
    });
});

describe('defaultSceneBackground', () => {
    it('keeps the current value when the kind does not change and carries colours across', () => {
        const solid = { kind: 'solid', color: '#e5484d' } as const;

        expect(defaultSceneBackground('solid', solid)).toBe(solid);
        expect(defaultSceneBackground('gradient', solid)).toMatchObject({ kind: 'gradient', to: '#e5484d' });
        expect(defaultSceneBackground('solid', { kind: 'gradient', angle: 0, from: '#111', to: '#222' })).toEqual({ kind: 'solid', color: '#111' });
        expect(defaultSceneBackground('image', solid)).toEqual({ kind: 'image', url: '' });
    });
});
