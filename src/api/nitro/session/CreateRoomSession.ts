import { GetRoomSessionManager } from '@olympus/renderer';
import { captureRoomTransitionSnapshot } from '../room/RoomTransitionSnapshot';

export function CreateRoomSession(roomId: number, password: string = null): void {
    // Adding the new session disposes the current room at once: keep its last frame for the dissolve.
    // getSession() cannot tell rooms apart (the manager keys every session the same way), so compare the viewer's id.
    const current = GetRoomSessionManager().viewerSession;

    if (current && current.roomId !== roomId) captureRoomTransitionSnapshot();

    GetRoomSessionManager().createSession(roomId, password);
}
