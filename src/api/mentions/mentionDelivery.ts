/* Every mention is stored server-side; one said in the room the target stands in is
   already on screen, so it goes to the panel as read and never counts on the bell. */
export const isMentionSaidHere = (mentionRoomId: number, currentRoomId: number): boolean =>
    currentRoomId > 0 && mentionRoomId === currentRoomId;
