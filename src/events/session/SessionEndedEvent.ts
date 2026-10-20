import { NitroEvent } from '@olympus/renderer';

export class SessionEndedEvent extends NitroEvent {
    /** Fired by the purse logout once the hotel session is closed: App takes the client to the expired screen. */
    public static LOGGED_OUT: string = 'SESSION_LOGGED_OUT';

    constructor() {
        super(SessionEndedEvent.LOGGED_OUT);
    }
}
