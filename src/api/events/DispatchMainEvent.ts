import { GetEventDispatcher, NitroEvent } from '@olympus/renderer';
import { DispatchEvent } from './DispatchEvent';

export const DispatchMainEvent = (event: NitroEvent) => DispatchEvent(GetEventDispatcher(), event);
