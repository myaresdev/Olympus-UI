/* A room asked for before the hotel has decided where to bring the user in takes the place of the home room: the page
   that frames the client can send the visitor straight into one, and entering the home room first would load two. */
let asked = false;

export const askEntryRoom = (): void => {
    asked = true;
};

/* Whether a room was asked for since the last call. */
export const takeEntryRoom = (): boolean => {
    const was = asked;

    asked = false;

    return was;
};
