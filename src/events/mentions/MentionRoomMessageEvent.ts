import { NitroEvent } from '@olympus/renderer';

/* A mention said in another room, shown as a bubble in the room the target is in. */
export class MentionRoomMessageEvent extends NitroEvent {
    public static readonly ROOM_MESSAGE = 'MENTION_ROOM_MESSAGE';

    constructor(
        public readonly senderUsername: string,
        public readonly senderFigure: string,
        public readonly roomName: string,
        public readonly message: string
    ) {
        super(MentionRoomMessageEvent.ROOM_MESSAGE);
    }
}
