import { AvailableCommandsEvent, GetCommunication } from '@olympus/renderer';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CommandDefinition, DEFAULT_ICONS_COMMAND, HotelIconsCommand, LocalizeText } from '../../../api';
import { createNitroStore } from '../../../state/createNitroStore';
import { useMessageEvent } from '../../events';
import { useHasPermission } from '../../session';
import { getCommandsMatchingPrefix } from './useChatCommandSelector.helpers';

// Client-only commands are static; safe to keep at module scope. The
// `descriptionKey` is a LocalizeText slot resolved at merge time so
// hotels in different locales see the right language. Keep this list equal
// to the `:xxx` cases intercepted in useChatInputActions: the server sends
// its own commands (AvailableCommandsEvent), these never reach it.
const CLIENT_COMMANDS: { key: string; descriptionKey: string }[] = [
    // Room effects
    { key: 'shake', descriptionKey: 'chatcmd.client.shake' },
    { key: 'rotate', descriptionKey: 'chatcmd.client.rotate' },
    { key: 'zoom', descriptionKey: 'chatcmd.client.zoom' },
    // :flip is an alias of :iddqd, both turn the room upside down: one text for the two.
    { key: 'flip', descriptionKey: 'chatcmd.client.iddqd' },
    { key: 'iddqd', descriptionKey: 'chatcmd.client.iddqd' },
    { key: 'screenshot', descriptionKey: 'chatcmd.client.screenshot' },
    { key: 'togglefps', descriptionKey: 'chatcmd.client.togglefps' },
    // Expressions
    { key: 'd', descriptionKey: 'chatcmd.client.laugh' },
    { key: 'kiss', descriptionKey: 'chatcmd.client.kiss' },
    { key: 'jump', descriptionKey: 'chatcmd.client.jump' },
    { key: 'idle', descriptionKey: 'chatcmd.client.idle' },
    { key: 'sign', descriptionKey: 'chatcmd.client.sign' },
    { key: 'habbicon', descriptionKey: 'chatcmd.client.habbicon' },
    // Room management
    { key: 'furni', descriptionKey: 'chatcmd.client.furni' },
    { key: 'chooser', descriptionKey: 'chatcmd.client.chooser' },
    { key: 'floor', descriptionKey: 'chatcmd.client.floor' },
    { key: 'bcfloor', descriptionKey: 'chatcmd.client.floor' },
    { key: 'pickall', descriptionKey: 'chatcmd.client.pickall' },
    { key: 'ejectall', descriptionKey: 'chatcmd.client.ejectall' },
    { key: 'settings', descriptionKey: 'chatcmd.client.settings' },
    { key: 'customize', descriptionKey: 'chatcmd.client.customize' },
    { key: 'wired', descriptionKey: 'chatcmd.client.wired' },
    // Windows without a toolbar icon
    { key: 'rari', descriptionKey: 'chatcmd.client.rari' },
    { key: 'discord', descriptionKey: 'chatcmd.client.discord' },
    // Info
    { key: 'client', descriptionKey: 'chatcmd.client.info' },
    { key: 'olympus', descriptionKey: 'chatcmd.client.info' }
];

// Intercepted for moderators only: the popover lists them to nobody else.
const STAFF_CLIENT_COMMANDS: { key: string; descriptionKey: string }[] = [
    { key: 'emustats', descriptionKey: 'chatcmd.client.emustats' }
];

// Intercepted only for who holds the permission the plugin checks on every badge manager packet.
const BADGE_ADMIN_CLIENT_COMMANDS: { key: string; descriptionKey: string }[] = [
    { key: 'badgeslist', descriptionKey: 'chatcmd.client.badges' }
];

/**
 * Server-pushed command cache. Lives in a Zustand store (instead of
 * module-level `let` variables) so the React Compiler can analyze the
 * surrounding hook cleanly, and so a future test can `setState({…})`
 * a deterministic fixture without monkey-patching the module.
 *
 * The `isListenerRegistered` flag prevents the renderer from getting
 * two AvailableCommandsEvent listeners — one from the module-level
 * pre-mount registration (which captures the server's reply that lands
 * during login, BEFORE any React widget mounts) and one from the
 * in-hook `useMessageEvent` (which covers later rank-change refreshes).
 */
interface ChatCommandStore {
    serverCommands: CommandDefinition[];
    isListenerRegistered: boolean;
    setServerCommands: (commands: CommandDefinition[]) => void;
    markListenerRegistered: () => void;
}

const useChatCommandStore = createNitroStore<ChatCommandStore>()((set) => ({
    serverCommands: [],
    isListenerRegistered: false,
    setServerCommands: (commands) => set({ serverCommands: commands }),
    markListenerRegistered: () => set({ isListenerRegistered: true })
}));

const ensureGlobalListener = (): void => {
    if (useChatCommandStore.getState().isListenerRegistered) return;

    try {
        const event = new AvailableCommandsEvent((event: AvailableCommandsEvent) => {
            const parser = event.getParser();
            useChatCommandStore.getState().setServerCommands(parser.commands.map((cmd) => ({ key: cmd.key, description: cmd.description, aliases: cmd.aliases })));
        });

        GetCommunication().registerMessageEvent(event);
        useChatCommandStore.getState().markListenerRegistered();
    } catch {
        // Communication not ready yet — the in-hook useMessageEvent
        // below covers later mounts.
    }
};

// Try once at module load so the server's response landing before any
// React mount still hits the cache.
ensureGlobalListener();

export const useChatCommandSelector = (chatValue: string) => {
    const serverCommands = useChatCommandStore((s) => s.serverCommands);
    const setServerCommands = useChatCommandStore((s) => s.setServerCommands);
    const canSeeEmuStats = useHasPermission('acc_modtool_room_info');
    const canManageBadges = useHasPermission('acc_badges_manage');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        // Cover the case where the module-level registration failed
        // because GetCommunication() wasn't ready at import time.
        ensureGlobalListener();
    }, []);

    // Late updates (rank change, etc.) — go through the store so all
    // consumers see the same data.
    useMessageEvent<AvailableCommandsEvent>(AvailableCommandsEvent, (event) => {
        const parser = event.getParser();
        setServerCommands(parser.commands.map((cmd) => ({ key: cmd.key, description: cmd.description, aliases: cmd.aliases })));
    });

    const allCommands = useMemo(() => {
        const byKey = new Map<string, CommandDefinition>();

        for (const cmd of serverCommands) {
            if (!byKey.has(cmd.key)) byKey.set(cmd.key, cmd);
        }

        const clientCommands = canSeeEmuStats ? [...CLIENT_COMMANDS, ...STAFF_CLIENT_COMMANDS] : CLIENT_COMMANDS;
        const offeredCommands = canManageBadges ? [...clientCommands, ...BADGE_ADMIN_CLIENT_COMMANDS] : clientCommands;

        for (const clientCmd of offeredCommands) {
            const key = clientCmd.key === DEFAULT_ICONS_COMMAND ? HotelIconsCommand() : clientCmd.key;

            if (byKey.has(key)) continue;
            byKey.set(key, { key, description: LocalizeText(clientCmd.descriptionKey) });
        }

        return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
    }, [serverCommands, canSeeEmuStats, canManageBadges]);

    const filterText = useMemo(() => {
        if (!chatValue.startsWith(':') || chatValue.includes(' ')) return '';

        return chatValue.slice(1).toLowerCase();
    }, [chatValue]);

    const filteredCommands = useMemo(() => {
        if (!filterText && !chatValue.startsWith(':')) return [];

        return getCommandsMatchingPrefix(allCommands, filterText);
    }, [allCommands, filterText, chatValue]);

    const isVisible = useMemo(() => {
        return chatValue.startsWith(':') && !chatValue.includes(' ') && filteredCommands.length > 0 && !dismissed;
    }, [chatValue, filteredCommands, dismissed]);

    const moveUp = useCallback(() => {
        setSelectedIndex((prev) => (prev <= 0 ? filteredCommands.length - 1 : prev - 1));
    }, [filteredCommands.length]);

    const moveDown = useCallback(() => {
        setSelectedIndex((prev) => (prev >= filteredCommands.length - 1 ? 0 : prev + 1));
    }, [filteredCommands.length]);

    const selectCurrent = useCallback((): CommandDefinition | null => {
        if (selectedIndex >= 0 && selectedIndex < filteredCommands.length) {
            return filteredCommands[selectedIndex];
        }

        return null;
    }, [selectedIndex, filteredCommands]);

    const close = useCallback(() => {
        setDismissed(true);
    }, []);

    // Reset dismissed when chatValue changes to a new command start
    useEffect(() => {
        if (chatValue === ':' || chatValue === '') setDismissed(false);
    }, [chatValue]);

    // Reset selectedIndex when filtered list changes
    useEffect(() => {
        setSelectedIndex(0);
    }, [filterText]);

    return { isVisible, filteredCommands, selectedIndex, setSelectedIndex, moveUp, moveDown, selectCurrent, close };
};
