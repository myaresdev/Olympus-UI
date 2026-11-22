import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Soundboard room feedback', () => {
    it('adds a plain room-info history entry without an emoji prefix', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/hooks/rooms/widgets/useChatWidget.ts'), 'utf8');
        const start = source.indexOf('useUiEvent<SoundboardRoomMessageEvent>');
        const end = source.indexOf('useNitroEvent<RoomDragEvent>', start);
        const handler = source.slice(start, end);

        expect(handler).toContain('addChatEntry({');
        expect(handler).toContain('ChatEntryType.TYPE_ROOM_INFO');
        expect(handler).not.toContain('prefixText');
        expect(handler).not.toContain('1F50A');
    });
});

describe('Chat bubble identity', () => {
    it('takes the whole prefix from the room unit when the chat packet carries none', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/hooks/rooms/widgets/useChatWidget.ts'), 'utf8');

        // Arcturus sends prefix and icon with the room unit, not with each line of chat:
        // reading the event alone left every bubble without the prefix.
        expect(source).toContain('const prefixSource = event.prefixText ? event : userData;');
        for (const field of ['prefixText', 'prefixColor', 'prefixIcon', 'prefixEffect', 'prefixFont']) {
            expect(source).toContain(`chatMessage.${field} = prefixSource.${field} || '';`);
        }
        expect(source).not.toContain("chatMessage.prefixText = event.prefixText || '';");
    });
});
