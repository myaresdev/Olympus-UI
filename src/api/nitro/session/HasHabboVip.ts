import { GetSessionDataManager, HabboClubLevelEnum } from '@olympus/renderer';

export function HasHabboVip(): boolean {
    return GetSessionDataManager().clubLevel >= HabboClubLevelEnum.VIP;
}
