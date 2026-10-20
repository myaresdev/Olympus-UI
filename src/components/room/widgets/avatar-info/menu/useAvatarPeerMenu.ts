import {
    CreateLinkEvent,
    FlatControllerAddedEvent,
    FlatControllerRemovedEvent,
    GetSessionDataManager,
    RoomControllerLevel,
    RoomObjectVariable,
    RoomUnitGiveHandItemComposer,
    SetRelationshipStatusComposer,
    TradingOpenComposer
} from '@olympus/renderer';
import { useEffect, useMemo, useState } from 'react';
import {
    AvatarInfoUser,
    DispatchUiEvent,
    GetOwnRoomObject,
    GetUserProfile,
    LocalizeText,
    localizeWithFallback,
    MessengerFriend,
    ReportType,
    RoomWidgetUpdateChatInputContentEvent,
    SendMessageComposer
} from '../../../../../api';
import { useFriends, useHelp, useIsUserIgnored, useMessageEvent, useRoom, useSessionInfo, useWiredTools } from '../../../../../hooks';
import { BezelItem } from './AvatarBezelMenu';

const MODE_NORMAL = 0;
const MODE_MODERATE = 1;
const MODE_MODERATE_BAN = 2;
const MODE_MODERATE_MUTE = 3;
const MODE_RELATIONSHIP = 4;
const MODE_MORE = 5;

/* Everything the menu over another avatar can do, as a list of items for the
   current mode: the bezel draws it as a ring on desktop, the mobile sheet as chips. */
/* `inlineMore`: a layout with room for every item shows the "more" entries in the
   main menu instead of behind a sub-menu (the bezel ring holds seven at most). */
export const useAvatarPeerMenu = (avatarInfo: AvatarInfoUser, onClose: () => void, { inlineMore = false }: { inlineMore?: boolean } = {}) => {
    const [mode, setMode] = useState(MODE_NORMAL);
    const { canRequestFriend = null } = useFriends();
    const { report = null } = useHelp();
    const { roomSession = null, isHandItemBlocked = false } = useRoom();
    const { userRespectRemaining = 0, respectUser = null } = useSessionInfo();
    const { openInspectionForUser, showInspectButton } = useWiredTools();
    // Reactive: the menu auto-flips Ignore <-> Unignore if the state
    // changes while the popup is open. Direct snapshot hook call
    // scope here) so useSyncExternalStore installs against the real
    // React dispatcher.
    const isIgnored = useIsUserIgnored(avatarInfo.name);
    // Reactive controller level: starts from the cached value at popup
    // open time, then updates from FlatControllerAdded/Removed events
    // and from optimistic clicks so the Give/Remove Rights buttons flip
    // instantly without waiting for a server roundtrip.
    const [controllerLevel, setControllerLevel] = useState(avatarInfo.targetRoomControllerLevel);

    useMessageEvent<FlatControllerAddedEvent>(FlatControllerAddedEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.userId !== avatarInfo.webID) return;

        setControllerLevel(RoomControllerLevel.GUEST);
    });

    useMessageEvent<FlatControllerRemovedEvent>(FlatControllerRemovedEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.userId !== avatarInfo.webID) return;

        setControllerLevel(RoomControllerLevel.NONE);
    });

    const isShowGiveRights = useMemo(() => {
        return avatarInfo.amIOwner && controllerLevel < RoomControllerLevel.GUEST && !avatarInfo.isGuildRoom;
    }, [avatarInfo, controllerLevel]);

    const isShowRemoveRights = useMemo(() => {
        return avatarInfo.amIOwner && controllerLevel === RoomControllerLevel.GUEST && !avatarInfo.isGuildRoom;
    }, [avatarInfo, controllerLevel]);

    const moderateMenuHasContent = useMemo(() => {
        return (
            avatarInfo.amIAnyRoomController ||
            avatarInfo.isAmbassador ||
            avatarInfo.canBeKicked ||
            avatarInfo.canBeBanned ||
            avatarInfo.canBeMuted ||
            isShowGiveRights ||
            isShowRemoveRights
        );
    }, [isShowGiveRights, isShowRemoveRights, avatarInfo]);

    const canGiveHandItem = useMemo(() => {
        if (isHandItemBlocked) return false;

        let flag = false;

        const roomObject = GetOwnRoomObject();

        if (roomObject) {
            const carryId = roomObject.model.getValue<number>(RoomObjectVariable.FIGURE_CARRY_OBJECT);

            if (carryId > 0 && carryId < 999999) flag = true;
        }

        return flag;
    }, [isHandItemBlocked]);

    const processAction = (name: string) => {
        let hideMenu = true;

        if (name) {
            switch (name) {
                case 'more':
                    hideMenu = false;
                    setMode(MODE_MORE);
                    break;
                case 'back_more':
                    hideMenu = false;
                    setMode(inlineMore ? MODE_NORMAL : MODE_MORE);
                    break;
                case 'moderate':
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'ban':
                    hideMenu = false;
                    setMode(MODE_MODERATE_BAN);
                    break;
                case 'mute':
                    hideMenu = false;
                    setMode(MODE_MODERATE_MUTE);
                    break;
                case 'back_moderate':
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'back':
                    hideMenu = false;
                    setMode(MODE_NORMAL);
                    break;
                case 'whisper':
                    DispatchUiEvent(new RoomWidgetUpdateChatInputContentEvent(RoomWidgetUpdateChatInputContentEvent.WHISPER, avatarInfo.name));
                    break;
                case 'friend':
                    CreateLinkEvent(`friends/request/${avatarInfo.webID}/${avatarInfo.name}`);
                    break;
                case 'relationship':
                    hideMenu = false;
                    setMode(MODE_RELATIONSHIP);
                    break;
                case 'respect': {
                    respectUser(avatarInfo.webID);

                    if (userRespectRemaining - 1 >= 1) hideMenu = false;
                    break;
                }
                case 'ignore':
                    GetSessionDataManager().ignoreUser(avatarInfo.name);
                    break;
                case 'unignore':
                    GetSessionDataManager().unignoreUser(avatarInfo.name);
                    break;
                case 'kick':
                    roomSession.sendKickMessage(avatarInfo.webID);
                    break;
                case 'ban_hour':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_HOUR');
                    break;
                case 'ban_day':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_DAY');
                    break;
                case 'perm_ban':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_PERM');
                    break;
                case 'mute_2min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 2);
                    break;
                case 'mute_5min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 5);
                    break;
                case 'mute_10min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 10);
                    break;
                case 'mute_60min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 60);
                    break;
                case 'mute_18hour':
                    roomSession.sendMuteMessage(avatarInfo.webID, 1080);
                    break;
                case 'give_rights':
                    roomSession.sendGiveRightsMessage(avatarInfo.webID);
                    setControllerLevel(RoomControllerLevel.GUEST);
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'remove_rights':
                    roomSession.sendTakeRightsMessage(avatarInfo.webID);
                    setControllerLevel(RoomControllerLevel.NONE);
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'trade':
                    SendMessageComposer(new TradingOpenComposer(avatarInfo.roomIndex));
                    break;
                case 'report':
                    report(ReportType.BULLY, { reportedUserId: avatarInfo.webID });
                    break;
                case 'inspect':
                    openInspectionForUser(avatarInfo.roomIndex);
                    break;
                case 'pass_hand_item':
                    SendMessageComposer(new RoomUnitGiveHandItemComposer(avatarInfo.webID));
                    break;
                case 'ambassador_alert':
                    roomSession.sendAmbassadorAlertMessage(avatarInfo.webID);
                    break;
                case 'mod_alert':
                    CreateLinkEvent(`mod-tools/open-user-info/${avatarInfo.webID}`);
                    break;
                case 'rship_heart':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_HEART));
                    break;
                case 'rship_smile':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_SMILE));
                    break;
                case 'rship_bobba':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_BOBBA));
                    break;
                case 'rship_none':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_NONE));
                    break;
            }
        }

        if (hideMenu) onClose();
    };

    useEffect(() => {
        setMode(MODE_NORMAL);
        setControllerLevel(avatarInfo.targetRoomControllerLevel);
    }, [avatarInfo]);

    const item = (id: string, icon: BezelItem['icon'], label: string, extra: Partial<BezelItem> = {}): BezelItem => ({
        id,
        icon,
        label,
        onClick: () => processAction(id),
        ...extra
    });
    const compact = (entries: unknown[]) => entries.filter(Boolean) as BezelItem[];
    const back = (target: string) => item(target, 'chevron-left', LocalizeText('generic.back'), { variant: 'back' });

    const moreItems = (): BezelItem[] =>
        compact([
            moderateMenuHasContent && item('moderate', 'shield', LocalizeText('infostand.link.moderate'), { hasSub: true }),
            canGiveHandItem && item('pass_hand_item', 'gift', LocalizeText('avatar.widget.pass_hand_item')),
            showInspectButton && item('inspect', 'search', localizeWithFallback('infostand.button.wired_inspect', 'Inspect'))
        ]);

    /* The band holds seven slices at most (see AvatarInfoWidgetOwnAvatarView):
       the everyday actions ride the ring, moderation and the rest sit under "more".
       Kick, mute and ban are never greyed out: canBeKicked & co. come from the
       room's moderation settings, which arrive late and ignore hotel staff, so
       the server stays the judge of what a click may do (as the list menu did).
       Ambassador tools live inside "moderate" too (kick and mute are the very
       same packets). "Alert" opens the mod-tools user card for staff, where the
       reason is typed (the ambassador packet carries no text and the emulator
       flags a non-ambassador who sends it as a scripter). */
    const buildItems = (): BezelItem[] => {
        switch (mode) {
            case MODE_MORE:
                return [back('back'), ...moreItems()];
            case MODE_MODERATE:
                return compact([
                    back('back_more'),
                    item('kick', 'boot', LocalizeText('infostand.button.kick')),
                    item('mute', 'mic-off', LocalizeText('infostand.button.mute'), { hasSub: true }),
                    item('ban', 'ban', LocalizeText('infostand.button.ban'), { hasSub: true }),
                    avatarInfo.amIAnyRoomController && item('mod_alert', 'bell', localizeWithFallback('infostand.button.alert', 'Avvisa')),
                    !avatarInfo.amIAnyRoomController &&
                        avatarInfo.isAmbassador &&
                        item('ambassador_alert', 'bell', localizeWithFallback('infostand.button.alert', 'Avvisa')),
                    isShowGiveRights && item('give_rights', 'key', LocalizeText('infostand.button.giverights')),
                    isShowRemoveRights && item('remove_rights', 'key', LocalizeText('infostand.button.removerights'))
                ]);
            case MODE_MODERATE_BAN:
                return [
                    back('back_moderate'),
                    item('ban_hour', 'clock', LocalizeText('infostand.button.ban_hour')),
                    item('ban_day', 'num-24', LocalizeText('infostand.button.ban_day')),
                    item('perm_ban', 'infinity', LocalizeText('infostand.button.perm_ban'))
                ];
            case MODE_MODERATE_MUTE:
                return [
                    back('back_moderate'),
                    item('mute_2min', 'sign-2', LocalizeText('infostand.button.mute_2min')),
                    item('mute_5min', 'sign-5', LocalizeText('infostand.button.mute_5min')),
                    item('mute_10min', 'sign-10', LocalizeText('infostand.button.mute_10min')),
                    item('mute_60min', 'num-60', LocalizeText('infostand.button.mute_60min')),
                    item('mute_18hour', 'num-18', LocalizeText('infostand.button.mute_18hour'))
                ];
            case MODE_RELATIONSHIP:
                return [
                    back('back'),
                    item('rship_heart', 'heart', localizeWithFallback('avatar.widget.relationship.heart', 'Cuore')),
                    item('rship_smile', 'smile', localizeWithFallback('avatar.widget.relationship.smile', 'Sorriso')),
                    item('rship_bobba', 'bobba', localizeWithFallback('avatar.widget.relationship.bobba', 'Bobba')),
                    item('rship_none', 'heart-off', LocalizeText('avatar.widget.clear_relationship'))
                ];
            default:
                return compact([
                    canRequestFriend(avatarInfo.webID)
                        ? item('friend', 'user-plus', LocalizeText('infostand.button.friend'))
                        : item('relationship', 'heart', LocalizeText('infostand.link.relationship'), { hasSub: true }),
                    item('trade', 'swap', LocalizeText('infostand.button.trade')),
                    item('whisper', 'whisper', LocalizeText('infostand.button.whisper')),
                    userRespectRemaining > 0 &&
                        item('respect', 'thumbs-up', LocalizeText('infostand.button.respect', ['count'], [userRespectRemaining.toString()])),
                    isIgnored
                        ? item('unignore', 'eye', LocalizeText('infostand.button.unignore'))
                        : item('ignore', 'eye-off', LocalizeText('infostand.button.ignore')),
                    item('report', 'flag', LocalizeText('infostand.button.report')),
                    ...(inlineMore ? moreItems() : [moreItems().length > 0 && item('more', 'dots', localizeWithFallback('widget.memenu.more', 'Altro'), { hasSub: true })])
                ]);
        }
    };

    const titleFor = (): string => {
        switch (mode) {
            case MODE_MORE:
                return localizeWithFallback('widget.memenu.more', 'Altro');
            case MODE_MODERATE:
            case MODE_MODERATE_BAN:
            case MODE_MODERATE_MUTE:
                return LocalizeText('infostand.link.moderate');
            case MODE_RELATIONSHIP:
                return LocalizeText('infostand.link.relationship');
            default:
                return avatarInfo.name;
        }
    };

    const isSubMenu = mode !== MODE_NORMAL;
    const backOf = (): string => buildItems().find((entry) => entry.variant === 'back')?.id ?? 'back';
    return {
        mode,
        items: buildItems(),
        title: titleFor(),
        isSubMenu,
        back: () => processAction(backOf()),
        openProfile: () => GetUserProfile(avatarInfo.webID)
    };
};
