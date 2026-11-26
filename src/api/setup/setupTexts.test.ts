import { describe, expect, it } from 'vitest';
import { setupSaveFailure, setupText } from './setupTexts';

describe('setupText', () => {
    it('writes a value made of replacement patterns as it came', () => {
        expect(setupText('setup.error.save', { error: '$& $1' }, 'en')).toBe('Save failed ($& $1).');
    });
});

describe('setupSaveFailure', () => {
    it('explains the refusals the plugin names', () => {
        expect(setupSaveFailure('write_failed', 'en')).toBe(setupText('setup.error.save.write_failed', {}, 'en'));
        expect(setupSaveFailure('invalid_ip_header', 'it')).toBe(setupText('setup.error.save.invalid_ip_header', {}, 'it'));
        expect(setupSaveFailure('usercontent_unwritable', 'en')).toBe(setupText('setup.site.dir.fail.usercontent_unwritable', {}, 'en'));
    });

    it('shows a code it does not know, even one named like an object member', () => {
        expect(setupSaveFailure('http_502', 'en')).toBe('Save failed (http_502).');
        expect(setupSaveFailure('constructor', 'it')).toBe('Salvataggio fallito (constructor).');
    });
});
