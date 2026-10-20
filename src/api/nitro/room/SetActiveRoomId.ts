import { GetRoomEngine } from '@olympus/renderer';

export function SetActiveRoomId(roomId: number): void {
    GetRoomEngine().setActiveRoomId(roomId);
}
