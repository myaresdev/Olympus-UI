import { GetCommunication, IMessageComposer } from '@olympus/renderer';

export const SendMessageComposer = (event: IMessageComposer<unknown[]>) => GetCommunication().connection.send(event);
