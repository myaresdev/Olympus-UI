import { GetSessionDataManager } from '@olympus/renderer';
import { useRef } from 'react';
import { SendMessageComposer as SendPacket } from '../../../api';
import { createMessengerActionsController } from './messengerControllers';
import { useMessengerStore } from './useMessengerStore';

export const useMessengerActions = () =>
{
    const { getState, dispatch } = useMessengerStore();
    // one controller per mount: the confirmation ids it hands out must never restart on a re-render
    const controller = useRef<ReturnType<typeof createMessengerActionsController>>(null);

    if(!controller.current) controller.current = createMessengerActionsController(getState, dispatch, SendPacket, () => GetSessionDataManager().userId);

    return controller.current;
};
