import { LocalizeText, NotificationAlertItem } from '../../../../api';

export const COMMAND_LINE_PATTERN = /^\s*:[\w.-]+(?:\s.*)?$/;
export const COMMAND_HEADING_PATTERN = /^Your Commands\s*\(\d+\)\s*:?$/i;

export interface CommandEntry {
    command: string;
    args: string;
    description: string;
    raw: string;
    category: CommandCategoryId;
}

export interface CommandListing {
    intro: string[];
    commands: CommandEntry[];
}

export type CommandCategoryId = 'all' | 'me' | 'social' | 'room' | 'economy' | 'rewards' | 'announce' | 'moderation' | 'system' | 'other';

export interface CommandCategory {
    id: CommandCategoryId;
    key: string;
    fallback: string;
}

export const COMMAND_CATEGORIES: CommandCategory[] = [
    { id: 'all', key: 'commands.category.all', fallback: 'Tutti i comandi' },
    { id: 'me', key: 'commands.category.me', fallback: 'Il mio avatar' },
    { id: 'social', key: 'commands.category.social', fallback: 'Social e divertimento' },
    { id: 'room', key: 'commands.category.room', fallback: 'Stanza e arredi' },
    { id: 'economy', key: 'commands.category.economy', fallback: 'Banca e giochi' },
    { id: 'rewards', key: 'commands.category.rewards', fallback: 'Premi e valute' },
    { id: 'announce', key: 'commands.category.announce', fallback: 'Annunci' },
    { id: 'moderation', key: 'commands.category.moderation', fallback: 'Moderazione' },
    { id: 'system', key: 'commands.category.system', fallback: 'Sistema' },
    { id: 'other', key: 'commands.category.other', fallback: 'Altro' }
];

/* Arcturus ships the listing as flat text, so the grouping lives here, keyed by
   the command name as typed (aliases included). The split follows who runs the
   command and whom it acts on: own avatar, other users for fun, the room and its
   furni, money, staff hand-outs, broadcasts, enforcement, server maintenance.
   Unknown names fall back to "other". */
const CATEGORY_BY_COMMAND: Record<string, CommandCategoryId> = {};

const register = (category: CommandCategoryId, names: string) => {
    for (const name of names.split(/\s+/).filter(Boolean)) CATEGORY_BY_COMMAND[name] = category;
};

register('me', `
    afk absent away brb sit sitdown lay moonwalk fastwalk faceless hoverboard look looks savelook deletelook chat
    namecolor prefix prefixcolor textcolor enable effect disableffects handitem item hand mimic copy multi sex dance
    blockalert blockfollow blockfriendrequests blocktrade disablementions disablemassmentions mutebots ignorebots
    mutepets ignorepets empty pl in off exit invisible togglelevel changename flagme discord about info help explain
    commands commandsc commandsa addwhisper delwhisper coords position
`);

register('social', `
    hug kiss slime tea shoot push pull spull superpull danceall roomdance rps rig eggify transform becomepet
    transformuser invite groupwhisper rr
`);

register('room', `
    closeroom openroom roomeffect ejectall ejectfurni emptybots emptypets setmax setspeed buildheight maxfloor
    autofill autofloor diagonal hidewired noflooritem copystack movestack placestack pickupstack savestack selectstack
    showstacks undostack unsavestack pickall pickup trash undo rolldice rollalldice closedice closealldice setpublic
    roomitem roombadge roomgift roomcredits roompixels roompoints buyroom sellroom copiarsala cogersala
    setroom_template reload_room teleport tele warpdoor freezebots freezebot bots roomforward roomforwardforce rot
    rotation ss set furnifix searchfurni itemcount add_youtube catapage connectcamera snowwarsave bundle roombundle
    petinfo pet welcome event roomevent
`);

register('economy', `
    bankbalance bankdeposit bankwithdraw deposit depositall withdraw withdrawall convert pay bet blackjack buylotto
    lotto redeem exchange redeemitems wealth casino happyhour
`);

register('rewards', `
    credits duckets points points1 currency1 currency2 masscredits massduckets masspoints badge massbadge takebadge
    gift massgift givepack giveinventory win prize premio premiar rw calendar subscription sub promoteoffer
`);

register('announce', `
    ha hotelalert hal halink eha eventalert sA sa staffalert roomalert room_alert ra bubblealert bubbleall say makesay
    sayall makeshout shoutall talk
`);

register('moderation', `
    alert warning ban ipban machineban superban unban shadowban unshadowban ipshadowban mute shutup unmute roommute
    room_mute roomrestriction kickall room_kick roomkick kick_all kkick softkick freeze disconnect dc kill nuke stalk
    follow userinfo privatelogs filter summon summonrank tptome control forcename staffonline tradelock blocktrading
    disabletrade giveprefix removeprefix listprefixes giverank setrank giverole setpoll wordquiz quiz
`);

register('system', `
    plugins shutdown unload furnidata test update_achievements update_bots update_calendar update_catalog
    update_categories update_chat_bubbles update_commands update_config update_emoji update_guild_parts
    update_hotel_view update_items update_limit update_name_colors update_prefixes update_rewards update_navigator
    update_packs update_permissions update_petdata update_plugins update_polls update_prize
    update_room_restriction_commands update_texts update_word_filter update_words update_youtube
`);

export const categorizeCommand = (command: string): CommandCategoryId => {
    const name = command.replace(/^:/, '');

    return CATEGORY_BY_COMMAND[name] ?? CATEGORY_BY_COMMAND[name.toLowerCase()] ?? 'other';
};

export const categoryLabel = (category: CommandCategory): string => {
    const text = LocalizeText(category.key);

    return text && text !== category.key ? text : category.fallback;
};

export const splitAlertLines = (item: NotificationAlertItem): string[] => {
    if (!item || !item.messages || !item.messages.length) return [];

    return item.messages.flatMap((message) => message.split(/\r\n|\r|\n/g));
};

export const isCommandListAlert = (item: NotificationAlertItem): boolean => {
    const lines = splitAlertLines(item);
    const commandLines = lines.filter((line) => COMMAND_LINE_PATTERN.test(line));

    return commandLines.length >= 4 || lines.some((line) => COMMAND_HEADING_PATTERN.test(line.trim()));
};

export const parseCommandListing = (lines: string[]): CommandListing => {
    const intro: string[] = [];
    const commands: CommandEntry[] = [];

    for (const rawLine of lines) {
        const text = rawLine.trim();

        if (!text.length) continue;

        if (COMMAND_LINE_PATTERN.test(text)) {
            const separatorIndex = text.search(/\s/);
            const command = separatorIndex === -1 ? text : text.substring(0, separatorIndex);

            commands.push({
                command,
                args: separatorIndex === -1 ? '' : text.substring(separatorIndex + 1).trim(),
                description: '',
                raw: text,
                category: categorizeCommand(command)
            });
            continue;
        }

        if (commands.length) {
            const lastCommand = commands[commands.length - 1];

            lastCommand.description = lastCommand.description ? `${lastCommand.description} ${text}` : text;
            continue;
        }

        intro.push(text);
    }

    return { intro, commands };
};

export const filterCommands = (commands: CommandEntry[], category: CommandCategoryId, query: string): CommandEntry[] => {
    const needle = query.trim().toLowerCase();

    return commands.filter((entry) => {
        if (category !== 'all' && entry.category !== category) return false;

        if (!needle.length) return true;

        return entry.command.toLowerCase().includes(needle) || entry.args.toLowerCase().includes(needle) || entry.description.toLowerCase().includes(needle);
    });
};
