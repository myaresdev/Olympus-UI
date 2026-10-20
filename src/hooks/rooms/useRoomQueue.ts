import { ChangeQueueMessageComposer, RoomQueueSetData, RoomQueueStatusEvent, RoomQueueStatusParser, RoomSessionEvent } from '@olympus/renderer';
import { useState } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent, useNitroEvent } from '../events';

export interface RoomQueueState {
    flatId: number;
    position: number;
}

/** People ahead of us in the visitor queue: the club lane is served first, so both lanes count. */
export const queuePosition = (parser: Pick<RoomQueueStatusParser, 'getQueueSet'>) => {
    const visitors = parser.getQueueSet(RoomQueueSetData.TARGET_VISITOR);

    if (!visitors) return 0;

    return visitors.getQueueSize(RoomQueueSetData.QUEUE_TYPE_CLUB) + visitors.getQueueSize(RoomQueueSetData.QUEUE_TYPE_NORMAL) + 1;
};

export const useRoomQueue = () => {
    const [queue, setQueue] = useState<RoomQueueState>(null);

    useMessageEvent<RoomQueueStatusEvent>(RoomQueueStatusEvent, (event) => {
        const parser = event.getParser();

        setQueue({ flatId: parser.flatId, position: queuePosition(parser) });
    });

    useNitroEvent<RoomSessionEvent>(RoomSessionEvent.CREATED, () => setQueue(null));

    const leaveQueue = () => {
        SendMessageComposer(new ChangeQueueMessageComposer(0));
        setQueue(null);
    };

    return { queue, leaveQueue };
};
