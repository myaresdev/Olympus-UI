import { describe, expect, it } from 'vitest';
import { formatFloorplanErrors } from './floorplanErrors';

const texts: Record<string, string> = {
    'notification.floorplan_editor.error.title': 'Floor plan validation failed',
    'notification.floorplan_editor.error.message.too_large_width': 'La Stanza \u00e8 troppo larga'
};
const localize = (key: string) => texts[key] ?? key;

describe('floor plan error notification', () => {
    it('localizes a single error key', () => {
        expect(formatFloorplanErrors('${notification.floorplan_editor.error.message.too_large_width}', localize)).toBe('La Stanza \u00e8 troppo larga');
    });

    it('localizes each of several errors on its own line', () => {
        const message = '${notification.floorplan_editor.error.title}<br />${notification.floorplan_editor.error.message.too_large_width}';

        expect(formatFloorplanErrors(message, localize)).toBe('Floor plan validation failed\nLa Stanza \u00e8 troppo larga');
    });

    it('keeps a plain sentence with its line numbers', () => {
        expect(formatFloorplanErrors('(General): Line 12 is of different length than line 1', localize)).toBe('(General): Line 12 is of different length than line 1');
    });

    it('does not throw when the server sent no message', () => {
        expect(formatFloorplanErrors(undefined, localize)).toBe('');
    });
});
