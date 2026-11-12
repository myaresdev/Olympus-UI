import type { IRoomAmbient } from '@olympus/renderer';
import { RoomWidgetUpdateEvent } from './RoomWidgetUpdateEvent';

/** The floorplan editor shows an unsaved ambient in the room; `minute` pins the day cycle to one moment, null follows hotel time. */
export class RoomWidgetUpdateAmbientPreviewEvent extends RoomWidgetUpdateEvent {
    public static PREVIEW = 'RWUAPE_PREVIEW';
    public static CLEAR_PREVIEW = 'RWUAPE_CLEAR_PREVIEW';

    private _ambient: IRoomAmbient;
    private _minute: number;

    constructor(type: string, ambient: IRoomAmbient = null, minute: number = null) {
        super(type);

        this._ambient = ambient;
        this._minute = minute;
    }

    public get ambient(): IRoomAmbient {
        return this._ambient;
    }

    public get minute(): number {
        return this._minute;
    }
}
