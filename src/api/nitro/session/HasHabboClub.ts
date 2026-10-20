import { GetSessionDataManager, HabboClubLevelEnum } from '@olympus/renderer';

export function HasHabboClub(): boolean {
    return GetSessionDataManager().clubLevel >= HabboClubLevelEnum.CLUB;
}
