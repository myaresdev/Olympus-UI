import { describe, expect, it } from 'vitest';
import { buildWhisperCandidates, resolveChatMessage } from './chatMode.helpers';

const prefixes = { speak: ':parla', whisper: ':sussurra', shout: ':urla' };

describe('resolveChatMessage', () => {
    it('follows the switch when nothing is typed as a prefix', () => {
        expect(resolveChatMessage('ciao', prefixes, 'speak', '', false)).toEqual({ mode: 'speak', recipient: '', text: 'ciao', fromPrefix: false });
        expect(resolveChatMessage('ciao', prefixes, 'whisper', 'Giulia', false)).toEqual({
            mode: 'whisper',
            recipient: 'Giulia',
            text: 'ciao',
            fromPrefix: false
        });
        expect(resolveChatMessage('ciao', prefixes, 'shout', '', false)).toEqual({ mode: 'shout', recipient: '', text: 'ciao', fromPrefix: false });
    });

    it('shouts on Shift+Enter whatever the switch says', () => {
        expect(resolveChatMessage('ciao', prefixes, 'whisper', 'Giulia', true)).toMatchObject({ mode: 'shout', recipient: '' });
    });

    it('lets a typed prefix win over the switch', () => {
        expect(resolveChatMessage(':sussurra Marco ci vediamo al bar', prefixes, 'speak', '', false)).toEqual({
            mode: 'whisper',
            recipient: 'Marco',
            text: 'ci vediamo al bar',
            fromPrefix: true
        });
        expect(resolveChatMessage(':urla ehi', prefixes, 'whisper', 'Giulia', false)).toEqual({ mode: 'shout', recipient: '', text: 'ehi', fromPrefix: true });
        expect(resolveChatMessage(':parla ehi', prefixes, 'shout', '', false)).toEqual({ mode: 'speak', recipient: '', text: 'ehi', fromPrefix: true });
    });

    it('reports an empty recipient for a bare whisper prefix', () => {
        expect(resolveChatMessage(':sussurra', prefixes, 'speak', '', false)).toMatchObject({ mode: 'whisper', recipient: '', text: '' });
    });
});

describe('buildWhisperCandidates', () => {
    const room = [
        { webID: 1, name: 'pixel_92', figure: 'f1', type: 1 },
        { webID: 2, name: 'Giulia', figure: 'f2', type: 1 },
        { webID: 3, name: 'Frank', figure: 'bot', type: 4 },
        { webID: 9, name: 'Io', figure: 'me', type: 1 },
        { webID: 4, name: 'marco', figure: '', type: 1 }
    ];

    it('lists real users but not bots nor the viewer, sorted by name', () => {
        expect(buildWhisperCandidates(room, 9, 'Io', '').map((c) => c.name)).toEqual(['Giulia', 'marco', 'pixel_92']);
    });

    it('filters by a case-insensitive substring', () => {
        expect(buildWhisperCandidates(room, 9, 'Io', 'AR').map((c) => c.name)).toEqual(['marco']);
        expect(buildWhisperCandidates(room, 9, 'Io', 'zzz')).toEqual([]);
    });

    it('never offers the viewer even when the id does not match', () => {
        expect(buildWhisperCandidates(room, -1, 'io', '').map((c) => c.name)).not.toContain('Io');
    });
});
