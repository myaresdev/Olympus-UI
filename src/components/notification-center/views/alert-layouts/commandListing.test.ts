import { describe, expect, it, vi } from 'vitest';
import { NotificationAlertItem } from '../../../../api';
import { categorizeCommand, filterCommands, isCommandListAlert, parseCommandListing } from './commandListing';

vi.mock('../../../../api', () => ({ LocalizeText: (key: string) => key }));

const listing = ['Your Commands (5):', ':sit', ':ban <username> <time in seconds>', ':alert <username> <message>', 'Enables / Disables the tradelock for a user.', ':bankbalance', ':update_items', ':frobnicate <x>'];

describe('command listing', () => {
    it('recognises the :commands alert by its heading or by several command lines', () => {
        expect(isCommandListAlert({ messages: [listing.join('\r')] } as NotificationAlertItem)).toBe(true);
        expect(isCommandListAlert({ messages: [':a\n:b\n:c\n:d'] } as NotificationAlertItem)).toBe(true);
        expect(isCommandListAlert({ messages: ['Welcome to the hotel'] } as NotificationAlertItem)).toBe(false);
    });

    it('splits name, arguments and trailing description, and groups by category', () => {
        const parsed = parseCommandListing(listing);

        expect(parsed.intro).toEqual(['Your Commands (5):']);
        expect(parsed.commands.map((entry) => [entry.command, entry.args, entry.category])).toEqual([
            [':sit', '', 'me'],
            [':ban', '<username> <time in seconds>', 'moderation'],
            [':alert', '<username> <message>', 'moderation'],
            [':bankbalance', '', 'economy'],
            [':update_items', '', 'system'],
            [':frobnicate', '<x>', 'other']
        ]);
        expect(parsed.commands[2].description).toBe('Enables / Disables the tradelock for a user.');
    });

    it('categorises without the colon and case-insensitively', () => {
        expect(categorizeCommand('sA')).toBe('announce');
        expect(categorizeCommand(':SIT')).toBe('me');
        expect(categorizeCommand(':copystack')).toBe('room');
    });

    it('files commands by who runs them and whom they act on', () => {
        expect(['roommute', 'kickall', 'softkick', 'roomrestriction'].map(categorizeCommand)).toEqual(['moderation', 'moderation', 'moderation', 'moderation']);
        expect(['danceall', 'hug', 'push', 'rps'].map(categorizeCommand)).toEqual(['social', 'social', 'social', 'social']);
        expect(['ha', 'roomalert', 'sayall'].map(categorizeCommand)).toEqual(['announce', 'announce', 'announce']);
        expect(['closeroom', 'ejectall', 'welcome'].map(categorizeCommand)).toEqual(['room', 'room', 'room']);
    });

    it('filters by tab and by text across name, arguments and description', () => {
        const { commands } = parseCommandListing(listing);

        expect(filterCommands(commands, 'all', '').length).toBe(6);
        expect(filterCommands(commands, 'moderation', '').map((entry) => entry.command)).toEqual([':ban', ':alert']);
        expect(filterCommands(commands, 'all', 'tradelock').map((entry) => entry.command)).toEqual([':alert']);
        expect(filterCommands(commands, 'economy', 'ban').map((entry) => entry.command)).toEqual([':bankbalance']);
    });
});
