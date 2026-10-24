import { GetRoomSessionManager } from '@olympus/renderer';
import { captureRoomTransitionSnapshot } from '../room/RoomTransitionSnapshot';

export function CreateRoomSession(roomId: number, password: string = null): void {
    // Adding the new session disposes the current room at once: keep its last frame for the dissolve.
    if (!GetRoomSessionManager().getSession(roomId) && GetRoomSessionManager().viewerSession) captureRoomTransitionSnapshot();

    GetRoomSessionManager().createSession(roomId, password);
}
