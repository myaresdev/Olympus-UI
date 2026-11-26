import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (relative: string) => readFileSync(resolve(__dirname, relative), 'utf8');
const selector = read('./useChatCommandSelector.ts');
const actions = read('./useChatInputActions.ts');
const picker = read('../../../components/room/widgets/chat-input/ChatInputEmojiSelectorView.tsx');

const clientKeys = [ ...selector.matchAll(/\{ key: '([a-z]+)', descriptionKey: '([a-z.]+)' \}/g) ].map((m) => ({ key: m[1], descriptionKey: m[2] }));
const interceptedKeys = new Set([ ...actions.matchAll(/case ':([a-z]+)':/g) ].map((m) => m[1]));

describe('CLIENT_COMMANDS', () => {
    it('lists only commands the chat input really intercepts', () => {
        expect(clientKeys.length).toBeGreaterThan(0);

        for (const { key } of clientKeys) expect(interceptedKeys, `:${ key } is advertised but never handled`).toContain(key);
    });

    it('covers every intercepted command the server never sees', () => {
        const advertised = new Set(clientKeys.map((c) => c.key));

        // :about and :info are Arcturus commands too (cmd_about), the server list carries them.
        for (const key of interceptedKeys) {
            if (key === 'about' || key === 'info') continue;

            expect(advertised, `:${ key } is handled but missing from the popover`).toContain(key);
        }
    });

    it('offers and runs :emustats only with the permission the plugin asks for', () => {
        const staff = selector.slice(selector.indexOf('const STAFF_CLIENT_COMMANDS'), selector.indexOf('interface ChatCommandStore'));

        expect(staff).toContain("{ key: 'emustats', descriptionKey: 'chatcmd.client.emustats' }");
        expect(selector).toContain("const canSeeEmuStats = useHasPermission('acc_modtool_room_info');");
        expect(selector).toContain('canSeeEmuStats ? [...CLIENT_COMMANDS, ...STAFF_CLIENT_COMMANDS] : CLIENT_COMMANDS');
        expect(selector).toContain('[serverCommands, canSeeEmuStats, canManageBadges]');
        expect(actions).toContain("const canSeeEmuStats = useHasPermission('acc_modtool_room_info');");
        expect(actions).toMatch(/case ':emustats':\s+if \(canSeeEmuStats\) CreateLinkEvent\('emustats\/toggle'\);/);
    });

    it('offers and runs :badgeslist only with the permission the plugin asks for', () => {
        const admin = selector.slice(selector.indexOf('const BADGE_ADMIN_CLIENT_COMMANDS'), selector.indexOf('interface ChatCommandStore'));

        expect(admin).toContain("{ key: 'badgeslist', descriptionKey: 'chatcmd.client.badges' }");
        expect(selector).toContain("const canManageBadges = useHasPermission('acc_badges_manage');");
        expect(selector).toContain('canManageBadges ? [...clientCommands, ...BADGE_ADMIN_CLIENT_COMMANDS] : clientCommands');
        expect(actions).toContain("const canManageBadges = useHasPermission('acc_badges_manage');");
        expect(actions).toMatch(/case ':badgeslist':\s+if \(canManageBadges\) CreateLinkEvent\('badge-admin\/toggle'\);/);
    });

    it('runs and lists the Habbicon command under the hotel name', () => {
        expect(actions).toContain("const command = typed === `:${HotelIconsCommand()}` ? ':habbicon' : typed;");
        expect(actions).toContain('switch (command) {');
        expect(selector).toContain('const key = clientCmd.key === DEFAULT_ICONS_COMMAND ? HotelIconsCommand() : clientCmd.key;');
    });

    it('opens the picker when the Habbicon command has no id the sheet knows', () => {
        // Typed bare, as the popover offers it, the command sent nothing and showed nothing; an id the
        // sheet lacks was relayed by the server and drawn by nobody. The lookup waits for the sheet, or an
        // id typed right after entering the room would open the picker although the sheet has it.
        expect(actions).toMatch(
            /case ':habbicon': \{[\s\S]*?void habbicons\.preload\(\)\.then\(\(\) => \{\s+if \(habbicons\.getRuntimeAsset\(habbiconId\)\) SendMessageComposer\(new UseHabbiconComposer\(habbiconId\)\);\s+else CreateLinkEvent\('habbicons\/show'\);/
        );
        expect(picker).toContain("eventUrlPrefix: 'habbicons/'");
        expect(picker).toContain("if (url.split('/')[1] !== 'show') return;");
    });

    it('has an Italian label for every description key', () => {
        const texts = JSON.parse(readFileSync(resolve(__dirname, '../../../../../atomcms/public/nitro-assets/gamedata/UITexts.json'), 'utf8'));

        for (const { descriptionKey } of clientKeys) expect(texts[descriptionKey], descriptionKey).toBeTruthy();
    });
});
