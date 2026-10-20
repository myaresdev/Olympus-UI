import { IEventDispatcher, NitroEvent } from '@olympus/renderer';

export const DispatchEvent = (eventDispatcher: IEventDispatcher, event: NitroEvent) => eventDispatcher.dispatchEvent(event);
