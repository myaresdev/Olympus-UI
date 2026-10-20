import { GetRoomSessionManager, IRoomSession } from '@olympus/renderer';

export function StartRoomSession(session: IRoomSession): void {
    GetRoomSessionManager().startSession(session);
}
