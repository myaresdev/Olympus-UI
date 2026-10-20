import { FC } from 'react';
import { LocalizeText } from '../../api';
import { Button, NitroCardContentView, NitroCardHeaderView, NitroCardView, Text } from '../../common';
import { useRoomQueue } from '../../hooks';

export const RoomQueueView: FC<{}> = () => {
    const { queue, leaveQueue } = useRoomQueue();

    if (!queue) return null;

    return (
        <NitroCardView className="ui-flat ui-flat--forms nitro-room-queue w-[300px]" theme="primary-slim" uniqueKey="room-queue">
            <NitroCardHeaderView headerText={LocalizeText('room.queue.title')} onCloseClick={leaveQueue} />
            <NitroCardContentView center className="gap-2">
                <Text bold>{LocalizeText('room.queue.position', ['position'], [queue.position.toString()])}</Text>
                <Button fullWidth variant="danger" onClick={leaveQueue}>
                    {LocalizeText('room.queue.leave')}
                </Button>
            </NitroCardContentView>
        </NitroCardView>
    );
};
