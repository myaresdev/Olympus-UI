import { RoomWidgetUpdateEvent } from './RoomWidgetUpdateEvent';

/** The floorplan editor shows an unsaved background colour in the room: 0xRRGGBB, or -1 for the stock black. */
export class RoomWidgetUpdateRoomBackgroundPreviewEvent extends RoomWidgetUpdateEvent {
    public static PREVIEW = 'RWURBPE_PREVIEW';
    public static CLEAR_PREVIEW = 'RWURBPE_CLEAR_PREVIEW';

    private _color: number;

    constructor(type: string, color: number = -1) {
        super(type);

        this._color = color;
    }

    public get color(): number {
        return this._color;
    }
}
