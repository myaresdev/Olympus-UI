import { AvatarFigurePartType } from '@olympus/renderer';
import { useCallback, useMemo, useState } from 'react';

export interface IFigureLayer {
    partId: number;
    colors: number[];
}

export type FigureLayers = { [index: string]: IFigureLayer[] };

export const AVATAR_EDITOR_MAX_LAYERS = 3;

// The body, pets and companions stay single-layer: stacking them makes no sense.
const SINGLE_LAYER_SET_TYPES: string[] = [AvatarFigurePartType.HEAD, AvatarFigurePartType.PET, AvatarFigurePartType.MISC];

export const CanLayerSetType = (setType: string) => !!setType && SINGLE_LAYER_SET_TYPES.indexOf(setType) === -1;

const parseFigure = (figure: string): FigureLayers => {
    const layers: FigureLayers = {};

    for (const set of (figure ?? '').split('.')) {
        const parts = set.split('-');

        if (parts.length < 2) continue;

        const setType = parts[0];
        const partId = parseInt(parts[1]);
        const colors = parts.slice(2).map((value) => parseInt(value));

        if (!colors.length) colors.push(0);

        if (!setType || isNaN(partId) || partId < 0) continue;

        const existing = layers[setType] ?? [];

        // One layer for the body and for any type repeated beyond the cap.
        if (existing.length && (!CanLayerSetType(setType) || existing.length >= AVATAR_EDITOR_MAX_LAYERS)) {
            existing[existing.length - 1] = { partId, colors };
        } else {
            existing.push({ partId, colors });
        }

        layers[setType] = existing;
    }

    return layers;
};

const useFigureDataState = () => {
    const [layers, setLayers] = useState<FigureLayers>({});
    const [activeLayers, setActiveLayers] = useState<{ [index: string]: number }>({});
    const [gender, setGender] = useState<string>(AvatarFigurePartType.MALE);

    const getActiveLayer = useCallback((setType: string) => Math.min(activeLayers[setType] ?? 0, Math.max((layers[setType]?.length ?? 1) - 1, 0)), [activeLayers, layers]);

    const loadAvatarData = useCallback((figureString: string, gender: string) => {
        setLayers(parseFigure(figureString));
        setActiveLayers({});
        setGender(gender);
    }, []);

    const updateLayer = useCallback((setType: string, index: number, update: (layer: IFigureLayer) => IFigureLayer) => {
        setLayers((prevValue) => {
            const list = [...(prevValue[setType] ?? [])];

            while (list.length <= index) list.push({ partId: 0, colors: [] });

            list[index] = update(list[index]);

            return { ...prevValue, [setType]: list };
        });
    }, []);

    const selectPart = useCallback(
        (setType: string, partId: number) => {
            if (!setType || !setType.length) return;

            const index = getActiveLayer(setType);

            if (partId === -1) {
                setLayers((prevValue) => {
                    const list = (prevValue[setType] ?? []).filter((_, i) => i !== index);
                    const newValue = { ...prevValue };

                    if (list.length) newValue[setType] = list;
                    else delete newValue[setType];

                    return newValue;
                });
                setActiveLayers((prevValue) => ({ ...prevValue, [setType]: Math.max(index - 1, 0) }));

                return;
            }

            updateLayer(setType, index, (layer) => ({ partId, colors: layer?.colors ?? [] }));
        },
        [getActiveLayer, updateLayer]
    );

    const selectColor = useCallback(
        (setType: string, paletteId: number, colorId: number) => {
            if (!setType || !setType.length) return;

            updateLayer(setType, getActiveLayer(setType), (layer) => {
                const colors = [...(layer?.colors ?? [])];

                while (colors.length <= paletteId) colors.push(0);

                colors[paletteId] = colorId;

                return { partId: layer?.partId ?? 0, colors };
            });
        },
        [getActiveLayer, updateLayer]
    );

    const setActiveLayer = useCallback((setType: string, index: number) => {
        if (!setType) return;

        setActiveLayers((prevValue) => ({ ...prevValue, [setType]: Math.max(index, 0) }));
    }, []);

    // A new layer starts empty and becomes the active one, so the next tile click fills it.
    const addLayer = useCallback(
        (setType: string) => {
            if (!CanLayerSetType(setType)) return;

            const count = layers[setType]?.length ?? 0;

            if (count >= AVATAR_EDITOR_MAX_LAYERS) return;

            const colors = layers[setType]?.[count - 1]?.colors ?? [];

            updateLayer(setType, count, () => ({ partId: 0, colors: [...colors] }));
            setActiveLayers((prevValue) => ({ ...prevValue, [setType]: count }));
        },
        [layers, updateLayer]
    );

    const removeLayer = useCallback((setType: string, index: number) => {
        setLayers((prevValue) => {
            const list = (prevValue[setType] ?? []).filter((_, i) => i !== index);
            const newValue = { ...prevValue };

            if (list.length) newValue[setType] = list;
            else delete newValue[setType];

            return newValue;
        });
        setActiveLayers((prevValue) => ({ ...prevValue, [setType]: Math.max(Math.min(prevValue[setType] ?? 0, index - 1), 0) }));
    }, []);

    const moveLayer = useCallback((setType: string, from: number, to: number) => {
        setLayers((prevValue) => {
            const list = [...(prevValue[setType] ?? [])];

            if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return prevValue;

            const [moved] = list.splice(from, 1);

            list.splice(to, 0, moved);

            return { ...prevValue, [setType]: list };
        });
        setActiveLayers((prevValue) => ({ ...prevValue, [setType]: to }));
    }, []);

    const selectedParts = useMemo(() => {
        const parts: { [index: string]: number } = {};

        for (const setType of Object.keys(layers)) {
            const partId = layers[setType][getActiveLayer(setType)]?.partId ?? 0;

            if (partId > 0) parts[setType] = partId;
        }

        return parts;
    }, [layers, getActiveLayer]);

    const selectedColors = useMemo(() => {
        const colors: { [index: string]: number[] } = {};

        for (const setType of Object.keys(layers)) {
            const layer = layers[setType][getActiveLayer(setType)];

            if (layer?.colors?.length) colors[setType] = layer.colors;
        }

        return colors;
    }, [layers, getActiveLayer]);

    const getFigureString = useMemo(() => {
        const partSets: string[] = [];

        for (const setType of Object.keys(layers)) {
            for (const layer of layers[setType]) {
                if (!layer.partId) continue;

                partSets.push([setType, layer.partId, ...(layer.colors ?? [])].join('-'));
            }
        }

        return partSets.join('.');
    }, [layers]);

    const getFigureStringWithFace = useCallback(
        (overridePartId: number, override: boolean = true) => {
            const figureSets = [AvatarFigurePartType.HEAD].map((setType) => {
                let partId = setType === AvatarFigurePartType.HEAD && override ? overridePartId : selectedParts[setType];
                const colors = selectedColors[setType] || [];

                let figureSet = `${setType}-${partId}`;

                if (partId >= 0) figureSet += colors.map((color) => `-${color}`).join('');

                return figureSet;
            });

            return figureSets.join('.');
        },
        [selectedParts, selectedColors]
    );

    return {
        selectedParts,
        selectedColors,
        layers,
        activeLayers,
        getActiveLayer,
        setActiveLayer,
        addLayer,
        removeLayer,
        moveLayer,
        gender,
        setGender,
        loadAvatarData,
        selectPart,
        selectColor,
        getFigureString,
        getFigureStringWithFace,
    };
};

export const useFigureData = useFigureDataState;
