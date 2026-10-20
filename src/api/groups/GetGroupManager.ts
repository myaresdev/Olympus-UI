import { CreateLinkEvent } from '@olympus/renderer';

export function GetGroupManager(groupId: number): void {
    CreateLinkEvent(`groups/manage/${groupId}`);
}
