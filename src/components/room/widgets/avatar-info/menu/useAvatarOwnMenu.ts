import { AvatarAction, AvatarExpressionEnum, CreateLinkEvent, RoomControllerLevel, RoomObjectVariable } from '@olympus/renderer';
import { useState } from 'react';
import {
    AvatarInfoUser,
    DispatchUiEvent,
    GetCanStandUp,
    GetConfigurationValue,
    GetOwnPosture,
    GetOwnRoomObject,
    GetUserProfile,
    HasHabboClub,
    HasHabboVip,
    IsRidingHorse,
    LocalizeText,
    localizeWithFallback,
    PostureTypeEnum
} from '../../../../../api';
import { GuideToolEvent } from '../../../../../events';
import { useRoom, useSessionInfo, useWiredTools } from '../../../../../hooks';
import { BezelItem } from './AvatarBezelMenu';

interface AirSign {
    id: number;
    icon: BezelItem['icon'];
    label: string;
}

/* What the menu needs to know about the own avatar: the infostand's AvatarInfoUser
   carries it, the mobile sheet builds it from the session. */
export type AvatarOwnMenuSubject = Pick<AvatarInfoUser, 'name' | 'webID' | 'roomIndex' | 'amIOwner' | 'amIAnyRoomController' | 'roomControllerLevel'>;

export type AvatarOwnMenuOptions = {
    /* A layout with room for every item shows the "more" entries in the main menu
       instead of behind a sub-menu (the bezel ring holds seven at most). */
    inlineMore?: boolean;
    /* Lists all the signs at once instead of SIGNS_PER_PAGE behind an arrow. */
    allSigns?: boolean;
    /* Decorating is state of the avatar-info widget; the bezel sets it directly,
       the sheet reaches it through `avatar-info/decorate`. */
    decorate?: () => void;
};

export const MODE_NORMAL = 0;
export const MODE_CLUB_DANCES = 1;
export const MODE_EXPRESSIONS = 3;
export const MODE_SIGNS = 4;
export const MODE_MORE = 5;

/* The 18 signs are segments of the band, SIGNS_PER_PAGE at a time between the
   back segment and the arrow that turns the page: three full pages of six. */
export const SIGNS_PER_PAGE = 6;

const AIR_SIGNS: AirSign[] = [
    { id: 1, icon: 'sign-1', label: '1' },
    { id: 2, icon: 'sign-2', label: '2' },
    { id: 3, icon: 'sign-3', label: '3' },
    { id: 4, icon: 'sign-4', label: '4' },
    { id: 5, icon: 'sign-5', label: '5' },
    { id: 6, icon: 'sign-6', label: '6' },
    { id: 7, icon: 'sign-7', label: '7' },
    { id: 8, icon: 'sign-8', label: '8' },
    { id: 9, icon: 'sign-9', label: '9' },
    { id: 10, icon: 'sign-10', label: '10' },
    { id: 11, icon: 'sign-heart', label: 'Cuore' },
    { id: 12, icon: 'sign-skull', label: 'Teschio' },
    { id: 0, icon: 'sign-0', label: '0' },
    { id: 13, icon: 'sign-exclamation', label: 'Esclamativo' },
    { id: 15, icon: 'sign-smile', label: 'Sorriso' },
    { id: 14, icon: 'sign-soccer', label: 'Pallone' },
    { id: 17, icon: 'sign-yellow', label: 'Cartellino giallo' },
    { id: 16, icon: 'sign-red', label: 'Cartellino rosso' }
];
export const SIGN_PAGES = Math.ceil(AIR_SIGNS.length / SIGNS_PER_PAGE);

export const isSignItem = (id: string): boolean => id.startsWith('sign_');

/* Everything the menu over the own avatar can do, as a list of items for the
   current mode: the bezel draws it as a ring on desktop, the mobile sheet as a
   contact card in its "Gestione Avatar" tab. */
export const useAvatarOwnMenu = (subject: AvatarOwnMenuSubject, isDancing: boolean, onClose: () => void, options: AvatarOwnMenuOptions = {}) => {
    const { inlineMore = false, allSigns = false, decorate = () => CreateLinkEvent('avatar-info/decorate') } = options;
    const hasClub = HasHabboClub();
    const hasVip = HasHabboVip();
    const ownPosture = GetOwnPosture();
    const ownRoomObject = GetOwnRoomObject();
    const activeEffectId = ownRoomObject?.model.getValue<number>(RoomObjectVariable.FIGURE_EFFECT) ?? 0;
    const hasActiveEffect = activeEffectId > 0;
    const isRidingHorse = IsRidingHorse();
    const isSwimming = ownPosture === AvatarAction.POSTURE_SWIM;
    const [mode, setMode] = useState(isDancing && hasClub && !hasActiveEffect ? MODE_CLUB_DANCES : MODE_NORMAL);
    const [signsPage, setSignsPage] = useState(0);
    const { roomSession = null } = useRoom();
    const { openInspectionForUser, showInspectButton } = useWiredTools();
    const { canUseGuideTool = false } = useSessionInfo();

    const expressionsMenuEnabled = GetConfigurationValue('avatar.expressions_menu.enabled', true);
    const signsEnabled = GetConfigurationValue('avatar.signs.enabled', true);
    const effectsEnabled = !GetConfigurationValue('memenu.effects.widget.disabled', false);
    const sittingEnabled = GetConfigurationValue('avatar.sitting.enabled', true);
    const expression67Enabled = GetConfigurationValue('avatar.expression.67.enabled', false);
    const guideToolEnabled = GetConfigurationValue('guides.enabled', false) && canUseGuideTool;

    const processAction = (name: string) => {
        let hideMenu = true;

        if (name) {
            if (!hasVip && ['blow', 'expression_67', 'laugh'].includes(name)) {
                CreateLinkEvent('habboUI/open/hccenter');
                hideMenu = false;
            } else if (isSignItem(name)) {
                const sign = parseInt(name.split('_')[1]);

                roomSession.sendSignMessage(sign);
            } else {
                switch (name) {
                    case 'decorate':
                        decorate();
                        break;
                    case 'change_looks':
                        CreateLinkEvent('avatar-editor/show');
                        break;
                    case 'avatar_effect':
                        CreateLinkEvent('avatar-effects/show');
                        break;
                    case 'hand_items':
                        CreateLinkEvent('hand-items/show');
                        break;
                    case 'customize_nick':
                        CreateLinkEvent('customize/show');
                        break;
                    case 'badge_leaderboard':
                        CreateLinkEvent('badge-leaderboard/show');
                        break;
                    case 'badge_creator':
                        CreateLinkEvent('badge-creator/show');
                        break;
                    case 'group_forums':
                        CreateLinkEvent('groupforum/show');
                        break;
                    case 'guide_tool':
                        DispatchUiEvent(new GuideToolEvent(GuideToolEvent.SHOW_GUIDE_TOOL));
                        break;
                    case 'expressions':
                        hideMenu = false;
                        setMode(MODE_EXPRESSIONS);
                        break;
                    case 'more':
                        hideMenu = false;
                        setMode(MODE_MORE);
                        break;
                    case 'sit':
                        roomSession.sendPostureMessage(PostureTypeEnum.POSTURE_SIT);
                        break;
                    case 'stand':
                        roomSession.sendPostureMessage(PostureTypeEnum.POSTURE_STAND);
                        break;
                    case 'wave':
                        roomSession.sendExpressionMessage(AvatarExpressionEnum.WAVE.ordinal);
                        break;
                    case 'blow':
                        roomSession.sendExpressionMessage(AvatarExpressionEnum.BLOW.ordinal);
                        break;
                    case 'expression_67':
                        roomSession.sendExpressionMessage(67);
                        break;
                    case 'laugh':
                        roomSession.sendExpressionMessage(AvatarExpressionEnum.LAUGH.ordinal);
                        break;
                    case 'idle':
                        roomSession.sendExpressionMessage(AvatarExpressionEnum.IDLE.ordinal);
                        break;
                    case 'dance_menu':
                        hideMenu = false;
                        setMode(MODE_CLUB_DANCES);
                        break;
                    case 'dance':
                        roomSession.sendDanceMessage(1);
                        break;
                    case 'dance_stop':
                        roomSession.sendDanceMessage(0);
                        break;
                    case 'dance_1':
                    case 'dance_2':
                    case 'dance_3':
                    case 'dance_4':
                        roomSession.sendDanceMessage(parseInt(name.charAt(name.length - 1)));
                        break;
                    case 'signs':
                        hideMenu = false;
                        setSignsPage(0);
                        setMode(MODE_SIGNS);
                        break;
                    case 'signs_next':
                        hideMenu = false;
                        setSignsPage((page) => (page + 1) % SIGN_PAGES);
                        break;
                    case 'back':
                        hideMenu = false;
                        setMode(MODE_NORMAL);
                        break;
                    case 'inspect':
                        openInspectionForUser(subject.roomIndex);
                        break;
                }
            }
        }

        if (hideMenu) onClose();
    };

    const isShowDecorate = () =>
        hasClub && (subject.amIOwner || subject.amIAnyRoomController || subject.roomControllerLevel > RoomControllerLevel.GUEST);
    const canUsePremiumExpression = !hasActiveEffect && !isSwimming;

    const item = (id: string, icon: BezelItem['icon'], label: string, extra: Partial<BezelItem> = {}): BezelItem => ({
        id,
        icon,
        label,
        onClick: () => processAction(id),
        ...extra
    });
    const compact = (entries: unknown[]) => entries.filter(Boolean) as BezelItem[];
    const back = item('back', 'chevron-left', LocalizeText('generic.back'), { variant: 'back' });
    const premium = (id: string, icon: BezelItem['icon'], label: string) =>
        item(id, icon, label, { disabled: hasVip && !canUsePremiumExpression, locked: !hasVip });

    /* Dropping the hand item lives in the hand-items window, name change is
       not offered on this hotel: neither earns a slice here. With every entry
       showing the ring is as full as a page of signs: back plus seven. */
    const moreItems = (): BezelItem[] =>
        compact([
            item('customize_nick', 'pencil', localizeWithFallback('widget.memenu.customize_nick', 'Custom nickname')),
            item('badge_leaderboard', 'trophy', localizeWithFallback('badge_leaderboard.title.total_badges', 'Badge leaderboard')),
            item('badge_creator', 'shield', localizeWithFallback('toolbar.icon.label.badge_creator', 'Badge creator')),
            item('group_forums', 'whisper', localizeWithFallback('toolbar.icon.label.forums', 'Forums')),
            guideToolEnabled && item('guide_tool', 'bell', LocalizeText('guide.help.guide.tool.title')),
            isShowDecorate() && item('decorate', 'armchair', LocalizeText('widget.avatar.decorate')),
            showInspectButton && item('inspect', 'search', LocalizeText('infostand.button.wired_inspect'))
        ]);

    const signItems = (): BezelItem[] => {
        const signs = allSigns ? AIR_SIGNS : AIR_SIGNS.slice(signsPage * SIGNS_PER_PAGE, (signsPage + 1) * SIGNS_PER_PAGE);
        const entries = signs.map((sign) => item(`sign_${sign.id}`, sign.icon, sign.label));

        if (allSigns) return entries;

        return [...entries, item('signs_next', 'chevron-right', `${localizeWithFallback('widget.memenu.signs_next', 'Altri segnali')} ${signsPage + 1}/${SIGN_PAGES}`)];
    };

    const buildItems = (): BezelItem[] => {
        switch (mode) {
            case MODE_MORE:
                return [back, ...moreItems()];
            case MODE_EXPRESSIONS:
                return compact([
                    back,
                    sittingEnabled &&
                        !isSwimming &&
                        !isRidingHorse &&
                        ownPosture === AvatarAction.POSTURE_STAND &&
                        item('sit', 'chair', LocalizeText('widget.memenu.sit')),
                    sittingEnabled && !isSwimming && !isRidingHorse && GetCanStandUp() && item('stand', 'stand', LocalizeText('widget.memenu.stand')),
                    item('wave', 'hand', LocalizeText('widget.memenu.wave'), { disabled: isSwimming }),
                    premium('blow', 'heart', LocalizeText('widget.memenu.blow')),
                    expression67Enabled && premium('expression_67', 'sparkles', LocalizeText('widget.memenu.expression_67')),
                    premium('laugh', 'smile', LocalizeText('widget.memenu.laugh')),
                    item('idle', 'zzz', LocalizeText('widget.memenu.idle'))
                ]);
            case MODE_CLUB_DANCES:
                return [
                    back,
                    item('dance_stop', 'bolt', LocalizeText('widget.memenu.dance.stop'), { disabled: !isDancing }),
                    item('dance_1', 'dance-1', LocalizeText('widget.memenu.dance1')),
                    item('dance_2', 'dance-2', LocalizeText('widget.memenu.dance2')),
                    item('dance_3', 'dance-3', LocalizeText('widget.memenu.dance3')),
                    item('dance_4', 'dance-4', LocalizeText('widget.memenu.dance4'))
                ];
            case MODE_SIGNS:
                return [back, ...signItems()];
            /* Seven slices with the look in the middle: actions, dance, signs on the
               left, effects, hand items, more on the right. */
            default:
                return compact([
                    expressionsMenuEnabled
                        ? item('expressions', 'hand', LocalizeText('infostand.link.expressions'), { hasSub: true })
                        : item('wave', 'hand', LocalizeText('widget.memenu.wave')),
                    hasClub && !isRidingHorse && item('dance_menu', 'music', LocalizeText('widget.memenu.dance'), { disabled: hasActiveEffect, hasSub: true }),
                    !hasClub &&
                        !isRidingHorse &&
                        (isDancing
                            ? item('dance_stop', 'bolt', LocalizeText('widget.memenu.dance.stop'))
                            : item('dance', 'music', LocalizeText('widget.memenu.dance'), { disabled: hasActiveEffect })),
                    signsEnabled && item('signs', 'sign-card', LocalizeText('infostand.show.signs'), { hasSub: true }),
                    item('change_looks', 'tshirt', LocalizeText('widget.memenu.myclothes')),
                    effectsEnabled && !isRidingHorse && item('avatar_effect', 'sparkles', LocalizeText('widget.memenu.effects')),
                    !isRidingHorse && item('hand_items', 'mug', localizeWithFallback('widget.memenu.hand_items', 'Handitem')),
                    ...(inlineMore ? moreItems() : [item('more', 'dots', localizeWithFallback('widget.memenu.more', 'Altro'), { hasSub: true })])
                ]);
        }
    };

    const titleFor = (): string => {
        switch (mode) {
            case MODE_MORE:
                return localizeWithFallback('widget.memenu.more', 'Altro');
            case MODE_EXPRESSIONS:
                return LocalizeText('infostand.link.expressions');
            case MODE_CLUB_DANCES:
                return LocalizeText('widget.memenu.dance');
            case MODE_SIGNS:
                return LocalizeText('infostand.show.signs');
            default:
                return subject.name;
        }
    };

    const isSubMenu = mode !== MODE_NORMAL;

    return {
        mode,
        items: buildItems(),
        title: titleFor(),
        isSubMenu,
        back: () => processAction('back'),
        openProfile: () => GetUserProfile(subject.webID)
    };
};
