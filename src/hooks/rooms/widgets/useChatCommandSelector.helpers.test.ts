import { describe, expect, it } from 'vitest';
import { CommandDefinition } from '../../../api';
import { getChatCommandQuery, getCommandsMatchingPrefix, getRankedCommandSuggestions } from './useChatCommandSelector.helpers';

const commands: CommandDefinition[] = [
    { key: 'commands', description: 'Mostra tutti i comandi' },
    { key: 'empty', description: 'Svuota la stanza' },
    { key: 'emptybots', description: 'Svuota inventario bot' },
    { key: 'xempty', description: 'Comando di test' },
    { key: 'ejectall', description: 'Espelli tutti i furni' },
    { key: 'togglefps', description: 'Mostra o nasconde FPS' }
];

describe('getChatCommandQuery', () => {
    it('returns null when the input is not a command prefix', () => {
        expect(getChatCommandQuery('ciao')).toBeNull();
        expect(getChatCommandQuery(':empty ')).toBeNull();
    });

    it('returns the normalized command query', () => {
        expect(getChatCommandQuery(':Em')).toBe('em');
    });
});

describe('getRankedCommandSuggestions', () => {
    it('ranks prefix matches before contains and description matches', () => {
        const result = getRankedCommandSuggestions(commands, 'em', 10);

        expect(result.map((command) => command.key)).toEqual(['empty', 'emptybots', 'xempty']);
    });

    it('matches command descriptions when the key does not match', () => {
        const result = getRankedCommandSuggestions(commands, 'furni', 10);

        expect(result.map((command) => command.key)).toEqual(['ejectall']);
        expect(result[0].matchType).toBe('description');
    });

    it('limits the visible suggestions', () => {
        const result = getRankedCommandSuggestions(commands, '', 2);

        expect(result).toHaveLength(2);
    });
});

describe('getCommandsMatchingPrefix', () => {
    const server: CommandDefinition[] = [
        { key: 'reload_catalogue', description: '', aliases: ['reload_cata', 'update_catalogue', 'update_cata', 'update_catalog', 'update_shop'] },
        { key: 'uach', description: '', aliases: ['update_achievements'] },
        { key: 'update_bots', description: '', aliases: ['updatebots'] },
        { key: 'pickall', description: 'Raccogli tutto' }
    ];
    const keys = (query: string) => getCommandsMatchingPrefix(server, query).map((command) => command.key);

    it('lists each command once under its first name when nothing is typed', () => {
        expect(keys('')).toEqual(['pickall', 'reload_catalogue', 'uach', 'update_bots']);
    });

    it('suggests a command through an alias that is not its first name', () => {
        expect(keys('update')).toEqual(['update_achievements', 'update_bots', 'update_catalogue']);
        expect(keys('update_catalog')).toEqual(['update_catalogue']);
        expect(keys('update_s')).toEqual(['update_shop']);
    });

    it('keeps the first name when it matches too', () => {
        expect(keys('reload')).toEqual(['reload_catalogue']);
    });

    it('carries the description of the command onto the alias', () => {
        const [match] = getCommandsMatchingPrefix([{ key: 'tele', description: '<x> <y>', aliases: ['teleport'] }], 'telep');

        expect(match).toEqual({ key: 'teleport', description: '<x> <y>', aliases: ['teleport'] });
    });

    it('shows one entry when an alias equals the name of another command', () => {
        const overlapping: CommandDefinition[] = [
            { key: 'ejectall', description: 'client' },
            { key: 'kickfurni', description: 'server', aliases: ['ejectall'] }
        ];

        expect(getCommandsMatchingPrefix(overlapping, 'eject')).toEqual([{ key: 'ejectall', description: 'client' }]);
    });

    it('matches nothing for a prefix no name starts with', () => {
        expect(keys('catalog')).toEqual([]);
    });
});
