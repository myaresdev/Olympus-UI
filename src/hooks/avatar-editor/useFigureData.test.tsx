import { AvatarFigurePartType } from '@olympus/renderer';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AVATAR_EDITOR_MAX_LAYERS, CanLayerSetType, useFigureData } from './useFigureData';

const HEAD = AvatarFigurePartType.HEAD;

describe('useFigureData layers', () => {
    it('keeps repeated set types as ordered layers and round-trips the figure string', () => {
        const figure = `hr-115-42.${HEAD}-195-19.ch-3030-82.ch-665-92`;
        const { result } = renderHook(() => useFigureData());

        act(() => result.current.loadAvatarData(figure, 'M'));

        expect(result.current.getFigureString).toBe(figure);
        expect(result.current.layers.ch.map((layer) => layer.partId)).toEqual([3030, 665]);
        expect(result.current.selectedParts.ch).toBe(3030);
    });

    it('never stacks the body: a repeated head keeps the last part', () => {
        const { result } = renderHook(() => useFigureData());

        act(() => result.current.loadAvatarData(`${HEAD}-180-1.${HEAD}-195-19`, 'M'));

        expect(result.current.layers[HEAD]).toHaveLength(1);
        expect(result.current.selectedParts[HEAD]).toBe(195);
        expect(CanLayerSetType(HEAD)).toBe(false);
        expect(CanLayerSetType('ch')).toBe(true);
    });

    it('a new layer is empty, active, inherits the colours and is filled by the next selection', () => {
        const { result } = renderHook(() => useFigureData());

        act(() => result.current.loadAvatarData('ch-3030-82', 'M'));
        act(() => result.current.addLayer('ch'));

        expect(result.current.layers.ch).toHaveLength(2);
        expect(result.current.getActiveLayer('ch')).toBe(1);
        expect(result.current.selectedParts.ch).toBeUndefined();
        expect(result.current.getFigureString).toBe('ch-3030-82');

        act(() => result.current.selectPart('ch', 665));
        act(() => result.current.selectColor('ch', 0, 92));

        expect(result.current.getFigureString).toBe('ch-3030-82.ch-665-92');
        expect(result.current.selectedParts.ch).toBe(665);
        expect(result.current.selectedColors.ch).toEqual([92]);
    });

    it('caps the stack, reorders and removes single layers', () => {
        const { result } = renderHook(() => useFigureData());

        act(() => result.current.loadAvatarData('ch-1-1.ch-2-2.ch-3-3.ch-4-4', 'M'));

        expect(result.current.layers.ch).toHaveLength(AVATAR_EDITOR_MAX_LAYERS);
        expect(result.current.getFigureString).toBe('ch-1-1.ch-2-2.ch-4-4');

        act(() => result.current.addLayer('ch'));
        expect(result.current.layers.ch).toHaveLength(AVATAR_EDITOR_MAX_LAYERS);

        act(() => result.current.moveLayer('ch', 0, 2));
        expect(result.current.getFigureString).toBe('ch-2-2.ch-4-4.ch-1-1');
        expect(result.current.getActiveLayer('ch')).toBe(2);

        act(() => result.current.removeLayer('ch', 1));
        expect(result.current.getFigureString).toBe('ch-2-2.ch-1-1');

        act(() => result.current.setActiveLayer('ch', 0));
        act(() => result.current.selectPart('ch', -1));
        expect(result.current.getFigureString).toBe('ch-1-1');

        act(() => result.current.selectPart('ch', -1));
        expect(result.current.layers.ch).toBeUndefined();
        expect(result.current.getFigureString).toBe('');
    });
});
