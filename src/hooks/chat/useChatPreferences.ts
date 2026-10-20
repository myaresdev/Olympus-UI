import { RoomChatSettings, UserSettingsChatPreferencesComposer, UserSettingsEvent } from '@olympus/renderer';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { IRoomChatSettings, LocalStorageKeys, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';
import { useLocalStorage } from '../useLocalStorage';

/**
 * The three chat preferences the official client keeps per user (ChatSettingsView): how bubbles
 * flow, how wide they are and how fast they drift. The values are the RoomChatSettings constants
 * so they can replace the room-level fields directly.
 */
export interface ChatPreferences {
    mode: number;
    bubbleWidth: number;
    scrollSpeed: number;
}

// Built on demand: tests mock the renderer module per file and would crash on a module-level read of RoomChatSettings.
export const getDefaultChatPreferences = (): ChatPreferences => ({
    mode: RoomChatSettings.CHAT_MODE_FREE_FLOW,
    bubbleWidth: RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL,
    scrollSpeed: RoomChatSettings.CHAT_SCROLL_SPEED_NORMAL
});

const pickKnownValue = (value: unknown, known: number[], fallback: number): number => (typeof value === 'number' && known.includes(value) ? value : fallback);

// The official client sanitizes each value before storing it: an unknown mode falls back to free
// flow, an unknown width or speed falls back to normal.
export const sanitizeChatPreferences = (value: Partial<ChatPreferences> | null | undefined): ChatPreferences => {
    const defaults = getDefaultChatPreferences();

    return {
        mode: pickKnownValue(value?.mode, [RoomChatSettings.CHAT_MODE_FREE_FLOW, RoomChatSettings.CHAT_MODE_LINE_BY_LINE], defaults.mode),
        bubbleWidth: pickKnownValue(
            value?.bubbleWidth,
            [RoomChatSettings.CHAT_BUBBLE_WIDTH_WIDE, RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL, RoomChatSettings.CHAT_BUBBLE_WIDTH_THIN],
            defaults.bubbleWidth
        ),
        scrollSpeed: pickKnownValue(
            value?.scrollSpeed,
            [RoomChatSettings.CHAT_SCROLL_SPEED_FAST, RoomChatSettings.CHAT_SCROLL_SPEED_NORMAL, RoomChatSettings.CHAT_SCROLL_SPEED_SLOW],
            defaults.scrollSpeed
        )
    };
};

export const areChatPreferencesEqual = (a: ChatPreferences, b: ChatPreferences): boolean =>
    a.mode === b.mode && a.bubbleWidth === b.bubbleWidth && a.scrollSpeed === b.scrollSpeed;

/**
 * The settings the chat widget actually renders with. The official client builds them from the
 * user's own mode, width and speed and only takes the flood sensitivity from the room, so a room
 * owner's choice never overrides what the user picked for themselves.
 */
export const resolveEffectiveChatSettings = (roomSettings: IRoomChatSettings, preferences: ChatPreferences): IRoomChatSettings => {
    const safePreferences = sanitizeChatPreferences(preferences);

    return {
        mode: safePreferences.mode,
        weight: safePreferences.bubbleWidth,
        speed: safePreferences.scrollSpeed,
        distance: roomSettings.distance,
        protection: roomSettings.protection
    };
};

/**
 * Kept server-side like the official client: SetChatPreferences (2506) on every change, read back
 * from the UserSettings packet on login. Local storage only bridges the gap until that packet
 * arrives.
 */
const useChatPreferencesState = () => {
    const [storedValue, setStoredValue] = useLocalStorage<ChatPreferences>(LocalStorageKeys.CHAT_PREFERENCES, getDefaultChatPreferences());
    const preferences = sanitizeChatPreferences(storedValue);

    useMessageEvent<UserSettingsEvent>(UserSettingsEvent, (event) => {
        const parser = event.getParser();

        setStoredValue(sanitizeChatPreferences({ mode: parser.chatMode, bubbleWidth: parser.chatBubbleWidth, scrollSpeed: parser.chatScrollSpeed }));
    });

    const setPreferences = (update: Partial<ChatPreferences>) => {
        const next = sanitizeChatPreferences({ ...preferences, ...update });

        // HabboFreeFlowChat.updateChatPreferences only stores and sends when something changed.
        if (areChatPreferencesEqual(next, preferences)) return;

        setStoredValue(next);
        SendMessageComposer(new UserSettingsChatPreferencesComposer(next.mode, next.bubbleWidth, next.scrollSpeed));
    };

    return [preferences, setPreferences] as const;
};

export const useChatPreferences = () => useSharedHook(useChatPreferencesState);

registerSharedHook(useChatPreferencesState);
