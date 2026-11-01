import { useEffect, useState } from 'react';
import { getStageFigureDevicePixels } from '../../../../avatar-editor/AvatarEditorStageScale';

/* Tallest the 130px figure canvas may grow to, in CSS pixels of the card before its laptop
   zoom: the room draws the figure at 2 device pixels per sprite pixel, and so does the card
   on any screen (260px at 100%, 208px at 125%); 3 per sprite pixel on a 150% screen (260px)
   fits too. The stage widens with it (FlatInfoStand.css). A lower cap left a 100% screen
   at 1x, with a figure half the size it has on a laptop at 125%. */
export const INFOSTAND_FIGURE_MAX_HEIGHT = 260;

/* The laptop breakpoints of FlatInfoStand.css; the test keeps the two in step. */
export const INFOSTAND_LAPTOP_ZOOMS: ReadonlyArray<{ maxHeight: number; zoom: number }> = [
    { maxHeight: 600, zoom: 0.75 },
    { maxHeight: 700, zoom: 0.85 }
];

export const getInfostandZoom = (viewportHeight: number): number => {
    for (const step of INFOSTAND_LAPTOP_ZOOMS) if (viewportHeight <= step.maxHeight) return step.zoom;

    return 1;
};

/* The card's zoom scales the figure too, so a whole number of device pixels per sprite
   pixel has to be taken on dpr x zoom: 2 CSS-scaled pixels under a .75 zoom on a 150%
   screen were 1.5 device pixels and the sprite came out grainy. The height cap is in
   the card's own pixels, so it loosens by the same zoom. */
export const getInfostandFigure = (devicePixelRatio: number, zoom: number): { pixels: number; scale: number } => {
    const dpr = (devicePixelRatio > 0) ? devicePixelRatio : 1;
    const ratio = dpr * ((zoom > 0) ? zoom : 1);
    const pixels = getStageFigureDevicePixels(ratio, INFOSTAND_FIGURE_MAX_HEIGHT / ((zoom > 0) ? zoom : 1));

    return { pixels, scale: pixels / ratio };
};

export const useInfostandZoom = (): number => {
    const [zoom, setZoom] = useState(() => getInfostandZoom(window.innerHeight));

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;

        const queries = INFOSTAND_LAPTOP_ZOOMS.map((step) => window.matchMedia(`(max-height: ${step.maxHeight}px)`));
        const onChange = () => setZoom(getInfostandZoom(window.innerHeight));

        queries.forEach((query) => query.addEventListener('change', onChange));
        onChange();

        return () => queries.forEach((query) => query.removeEventListener('change', onChange));
    }, []);

    return zoom;
};
