// Pure helpers for the chat bar mode switch (Parla / Sussurra / Urla) and the
// whisper recipient picker. Framework-free so they stay unit-testable.

export type ChatMode = 'speak' | 'whisper' | 'shout';

export const CHAT_MODES: ReadonlyArray<ChatMode> = ['speak', 'whisper', 'shout'];

export const CHAT_MODE_LABELS: Record<ChatMode, string> = {
    speak: 'Parla',
    whisper: 'Sussurra',
    shout: 'Urla'
};

export interface ChatModePrefixes {
    speak: string;
    whisper: string;
    shout: string;
}

export interface ResolvedChatMessage {
    mode: ChatMode;
    recipient: string;
    text: string;
    /** the mode came from a typed prefix (`:sussurra nome`), not from the switch */
    fromPrefix: boolean;
}

/**
 * Typed prefixes keep working so old habits are not broken; without one, the
 * switch decides and Shift+Enter still shouts. In whisper mode the recipient is
 * the one picked in the chip.
 */
export const resolveChatMessage = (
    value: string,
    prefixes: ChatModePrefixes,
    mode: ChatMode,
    whisperTarget: string,
    shiftKey: boolean
): ResolvedChatMessage => {
    const parts = value.split(' ');

    switch (parts[0]) {
        case prefixes.whisper:
            return { mode: 'whisper', recipient: parts[1] || '', text: parts.slice(2).join(' '), fromPrefix: true };
        case prefixes.shout:
            return { mode: 'shout', recipient: '', text: parts.slice(1).join(' '), fromPrefix: true };
        case prefixes.speak:
            return { mode: 'speak', recipient: '', text: parts.slice(1).join(' '), fromPrefix: true };
    }

    const effectiveMode: ChatMode = shiftKey ? 'shout' : mode;

    return {
        mode: effectiveMode,
        recipient: effectiveMode === 'whisper' ? whisperTarget : '',
        text: value,
        fromPrefix: false
    };
};

export interface WhisperCandidate {
    id: number;
    name: string;
    figure: string;
}

interface WhisperRoomUser {
    webID: number;
    name: string;
    figure?: string;
    type: number;
}

const USER_TYPE_REAL_USER = 1;

/** Real users in the room minus the viewer, filtered by a substring and sorted by name. */
export const buildWhisperCandidates = (
    roomUserList: ReadonlyArray<WhisperRoomUser>,
    ownUserId: number,
    ownUsername: string,
    query: string
): WhisperCandidate[] => {
    const q = (query || '').trim().toLowerCase();
    const ownNameLower = (ownUsername || '').toLowerCase();
    const out: WhisperCandidate[] = [];

    for (const user of roomUserList || []) {
        if (!user || user.type !== USER_TYPE_REAL_USER || !user.name) continue;
        if (user.webID === ownUserId || (ownNameLower && user.name.toLowerCase() === ownNameLower)) continue;
        if (q && !user.name.toLowerCase().includes(q)) continue;

        out.push({ id: user.webID, name: user.name, figure: user.figure || '' });
    }

    return out.sort((a, b) => a.name.localeCompare(b.name, 'it', { sensitivity: 'base' }));
};
