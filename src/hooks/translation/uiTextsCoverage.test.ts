import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The bundled UITexts packs are the English (and Italian) face of every
 * Olympus-specific key: with `base.locale` = en and no hotel pack, they are
 * what the player reads. A key used in the code with a literal fallback must
 * therefore exist in both packs, and the two packs must cover the same keys.
 *
 * Standard Habbo keys (served by ExternalTexts.json and its text_translate
 * siblings) are listed below and stay out of the packs on purpose.
 */
const STANDARD_EXTERNAL_TEXT_KEYS = new Set([
    'achievements.title',
    'avatareditor.wardrobe.save',
    'avatareditor.wardrobe.store',
    'avatareditor.wardrobe.wear',
    'badge_leaderboard.title.total_badges',
    'extended.profile.change.badges',
    'extendedprofile.block_player.title',
    'extendedprofile.blocked',
    'extendedprofile.unblock_player.title',
    'friend.bar.find.title',
    'friendlist.friends',
    'friendlist.friends.offlinecaption',
    'friendlist.invite.send',
    'friendlist.request_accept',
    'friendlist.request_decline',
    'friendlist.tab.friendrequests',
    'friendlist.tip.addfriend',
    'friendlist.tip.follow',
    'friendlist.tip.invite',
    'friendlist.tip.remove',
    'gamecenter.leaderboard_empty',
    'gamecenter.leaderboard_link',
    'generic.back',
    'generic.cancel',
    'generic.delete',
    'generic.large',
    'generic.loading',
    'generic.no',
    'generic.remove',
    'generic.search',
    'generic.yes',
    'habbicon.favourite.add',
    'habbicon.favourite.remove',
    'habbicon.recently.used',
    'habbicon.search.results',
    'habbicon_book.sets_completed',
    'habbicon_book.subtitle',
    'habbicon_book.tab.all_sets',
    'habbicon_book.tab.favourited',
    'habbicon_book.tab.owned',
    'habbicon_book.title',
    'habbicons.favourites.title',
    'habbicons.hud.get_more',
    'habbicons.hud.title',
    'habbicons.no_habbicons',
    'habbicons.owned.description',
    'infostand.motto.change',
    'inventory.trading.accept',
    'inventory.trading.countdown',
    'memenu.settings.chat.prefer.old.chat',
    'memenu.settings.other.disable.room.camera.follow',
    'memenu.settings.other.friend.online.notification.0',
    'memenu.settings.other.friend.online.notification.1',
    'memenu.settings.other.friend.online.notification.2',
    'memenu.settings.other.friend.online.notification.title',
    'memenu.settings.other.ignore.room.invites',
    'memenu.settings.wired_whisper_read_disable',
    'navigator.createroom.create',
    'navigator.filter.input.placeholder',
    'navigator.roomsettings.chat.bubbles.width.normal',
    'navigator.roomsettings.chat.bubbles.width.thin',
    'navigator.roomsettings.chat.bubbles.width.wide',
    'navigator.roomsettings.chat.mode.free.flow',
    'navigator.roomsettings.chat.mode.line.by.line',
    'navigator.roomsettings.chat.speed.fast',
    'navigator.roomsettings.chat.speed.normal',
    'navigator.roomsettings.chat.speed.slow',
    'navigator.roomsettings.roomfilter.addword',
    'navigator.roomsettings.roomfilter.removeword',
    'navigator.show.more',
    'navigator.title',
    'product.type.effect',
    'profile.full_profile_hidden',
    'settings.privacy.everyone',
    'settings.privacy.follow_description',
    'settings.privacy.noone',
    'settings.privacy.online_status_description',
    'settings.privacy.profile_page_description',
    'shop.marketplace.recall.all.button',
    'shop.marketplace.recall.all.items',
    'shop.marketplace.recall.failed',
    'snowwar.leaderboard.all',
    'snowwar.leaderboard.all_time',
    'snowwar.leaderboard.friends',
    'snowwar.leaderboard.this_week',
    'snowwar.leaderboard.weekly_reset',
    'toolbar.chat.settings.bubble_width',
    'toolbar.chat.settings.info',
    'toolbar.chat.settings.mode',
    'toolbar.chat.settings.scroll_speed',
    'toolbar.chat.settings.title',
    'widget.memenu.settings.title',
    'widget.memenu.settings.volume',
    'widget.memenu.settings.volume.furni',
    'widget.memenu.settings.volume.trax',
    'widget.memenu.settings.volume.ui',
    'widgets.chatinput.default',
    'widgets.chatinput.say',
    'wiredfurni.params.action_selection',
    'wiredfurni.params.amount_to_give',
    'wiredfurni.params.bot.name',
    'wiredfurni.params.cancel_transaction.usage_info',
    'wiredfurni.params.choose_type',
    'wiredfurni.params.freeze.effect_selection',
    'wiredfurni.params.levelup.mode.1',
    'wiredfurni.params.levelup.mode.2',
    'wiredfurni.params.place_furni.offsets.x',
    'wiredfurni.params.place_furni.offsets.y',
    'wiredfurni.params.place_furni.target_location.0',
    'wiredfurni.params.place_furni.target_location.1',
    'wiredfurni.params.show_message.visibility_selection.0',
    'wiredfurni.params.show_message.visibility_selection.1',
    'wiredfurni.params.sources.context',
    'wiredfurni.params.sources.furni.title.chests',
    'wiredfurni.params.sources.furni.title.item_types',
    'wiredfurni.params.sources.furni.title.signal_antenna',
    'wiredfurni.params.sources.merged.title.variables',
    'wiredfurni.params.sources.merged.title.variables_destination',
    'wiredfurni.params.variables.availability.1',
    'wiredfurni.params.variables.duration',
    'word_filter.settings.title'
]);

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');

export const parseJsonc = (text: string): Record<string, string> => {
    let out = '';
    let inString = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (inString) {
            out += char;
            if (char === '\\') out += text[++i];
            else if (char === '"') inString = false;
            continue;
        }

        if (char === '"') { inString = true; out += char; continue; }
        if (text.startsWith('//', i)) { i = text.indexOf('\n', i); if (i < 0) break; continue; }
        if (text.startsWith('/*', i)) { i = text.indexOf('*/', i + 2) + 1; continue; }

        out += char;
    }

    return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
};

const listSources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (statSync(path).isDirectory()) return listSources(path);
        if (!/\.tsx?$/.test(name) || /\.test\.tsx?$/.test(name) || name.endsWith('.d.ts')) return [];

        return [path];
    });

const STRING = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;
const HELPERS = [
    'localizeWithFallback',
    't',
    'bt',
    'ni',
    'mobileSheetText',
    'dockText',
    'AvatarEditorText',
    'floorplanText',
    'profileText',
    'badgeText',
    'infostandText',
    'localizeOr',
    'localizeOrDefault',
    'localizeOrFallback',
    'localizedOrFallback',
    'text'
];
const CALL = new RegExp(`\\b(${HELPERS.join('|')})\\(\\s*${STRING}\\s*,\\s*${STRING}`, 'g');
const PREFIXES: Record<string, string> = { bt: 'builders.tool.', ni: 'nickicon.', floorplanText: 'floor.plan.editor.' };
// `import { floorplanText as text }` and `const text = mobileSheetText;`: the short name stands for the helper in that file only.
const ALIAS = new RegExp(`\\b(${HELPERS.join('|')}) as (\\w+)|\\bconst (\\w+) = (${HELPERS.join('|')});`, 'g');
// Tables of `{ key: '…', fallback: '…' }` rows, localized later through a variable.
const ROW = new RegExp(`\\bkey:\\s*${STRING}\\s*,\\s*fallback:\\s*${STRING}`, 'g');

export const collectFallbackKeys = (root: string): Map<string, string> => {
    const keys = new Map<string, string>();

    for (const file of listSources(root)) {
        const source = readFileSync(file, 'utf8');

        const aliases = new Map<string, string>();

        for (const match of source.matchAll(ALIAS)) aliases.set(match[2] ?? match[3], match[1] ?? match[4]);

        for (const match of source.matchAll(CALL)) {
            const key = (PREFIXES[aliases.get(match[1]) ?? match[1]] ?? '') + (match[2] ?? match[3]);

            if (!keys.has(key)) keys.set(key, file);
        }

        for (const match of source.matchAll(ROW)) {
            const key = match[1] ?? match[2];

            if (!keys.has(key)) keys.set(key, file);
        }
    }

    return keys;
};

describe('UITexts coverage', () => {
    const en = parseJsonc(read('public/configuration/UITexts_en.jsonc.example'));
    const itPack = parseJsonc(read('public/configuration/UITexts_it.jsonc.example'));
    const used = collectFallbackKeys(join(process.cwd(), 'src'));

    it('finds the keys the UI localizes with a fallback', () => {
        expect(used.size).toBeGreaterThan(500);
        expect(used.has('builders.tool.scope.room')).toBe(true);
        expect(used.has('nickicon.title')).toBe(true);
        expect(used.has('emustats.panoramica')).toBe(true);
        expect(used.has('avatareditor.random')).toBe(true);
        expect(used.has('floor.plan.editor.ambient')).toBe(true);
        expect(used.has('ambient')).toBe(false);
        expect(used.has('commands.category.all')).toBe(true);
    });

    it('has every Olympus key in the English pack', () => {
        const missing = [...used.keys()].filter((key) => !(key in en) && !STANDARD_EXTERNAL_TEXT_KEYS.has(key));

        expect(missing, `add to UITexts_en.jsonc.example: ${missing.join(', ')}`).toEqual([]);
    });

    it('has every Olympus key in the Italian pack', () => {
        const missing = [...used.keys()].filter((key) => !(key in itPack) && !STANDARD_EXTERNAL_TEXT_KEYS.has(key));

        expect(missing, `add to UITexts_it.jsonc.example: ${missing.join(', ')}`).toEqual([]);
    });

    it('keeps the English and Italian packs on the same key set', () => {
        const onlyEn = Object.keys(en).filter((key) => !(key in itPack));
        const onlyIt = Object.keys(itPack).filter((key) => !(key in en));

        expect(onlyEn, 'keys only in en').toEqual([]);
        expect(onlyIt, 'keys only in it').toEqual([]);
    });

    it('keeps the same %placeholders% in both languages', () => {
        const placeholders = (value: string) => (value.match(/%[A-Za-z0-9_]+%/g) ?? []).sort().join(' ');
        const drift = Object.keys(en).filter((key) => placeholders(en[key]) !== placeholders(itPack[key]));

        expect(drift).toEqual([]);
    });

    it('has a title and an explanation for every disconnect reason', () => {
        // ReconnectView builds these keys from the reason, so the scan above cannot see them.
        const reasons = [...read('src/components/reconnect/ReconnectView.tsx').matchAll(/^\s+(\w+): \{ title: /gm)].map((match) => match[1]);
        const missing = reasons
            .flatMap((reason) => [`disconnected.${reason}`, `disconnected.info.${reason}`])
            .filter((key) => !(key in en) || !(key in itPack));

        expect(reasons).toContain('generic');
        expect(missing).toEqual([]);
    });

    it('has no empty values', () => {
        const empty = [...Object.entries(en), ...Object.entries(itPack)].filter(([, value]) => typeof value !== 'string' || !value.trim()).map(([key]) => key);

        expect(empty).toEqual([]);
    });
});
