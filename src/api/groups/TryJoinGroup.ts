import { GroupJoinComposer } from '@olympus/renderer';
import { SendMessageComposer } from '../nitro';

export const TryJoinGroup = (groupId: number) => SendMessageComposer(new GroupJoinComposer(groupId));
