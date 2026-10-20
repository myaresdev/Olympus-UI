import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The group forum takes the group manager window: brand header with the forum
 * name under the title, a toolbar of pills, a pane for the forum head, rounded
 * cards for forums, threads and messages, glass fields and the red delete pill.
 * No Bootstrap form or button classes are left in the five sub views.
 */
describe('flat group forum', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatGroupForum.css');
    const entry = read('src/index.tsx');
    const forumsDir = 'src/components/groups/views/forums';
    const views = Object.fromEntries(readdirSync(join(process.cwd(), forumsDir)).filter((file) => file.endsWith('.tsx')).map((file) => [file, read(`${forumsDir}/${file}`)]));
    const texts = JSON.parse(readFileSync(join(process.cwd(), '../atomcms/public/nitro-assets/gamedata/UITexts.json'), 'utf8')) as Record<string, string>;
    const rule = (selector: string) => css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the group manager theme', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/theme/FlatGroupForum.css')).toBeGreaterThan(stylesheets.indexOf('./css/theme/FlatGroupManager.css'));
    });

    it('touches nothing outside the group forum', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/:where\((?:[^()]|\([^()]*\))*\)/g, ':where()')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector && !selector.startsWith('@'));

        expect(selectors.length).toBeGreaterThan(40);
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-(card-shell\.nitro-)?group-forum(\s|__|$)/);
    });

    it('opens as a fixed 600px window with the brand header and a single scroll box per view', () => {
        const main = views['GroupForumView.tsx'];

        expect(main).toContain('className="nitro-group-forum min-w-0 w-[600px]" isResizable={false}');
        expect(main).toContain('<NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>');
        expect(main).toContain('className="nitro-group-forum__brand-subtitle" title={getSubtitle()}>{getSubtitle()}');
        expect(main).toContain('className="nitro-group-forum__content"');
        expect(rule('.nitro-card-shell.nitro-group-forum')).toContain('height: 520px');
        expect(rule('.nitro-group-forum .nitro-group-forum__content')).toContain('overflow: hidden !important');
        expect(rule('.nitro-group-forum .nitro-group-forum__list')).toContain('overflow: auto !important');
        for (const [file, source] of Object.entries(views)) {
            if (file === 'GroupForumView.tsx') continue;
            expect(source, file).toContain('<Column className="nitro-group-forum__view" gap={0}>');
            expect(source, file).toContain('className="nitro-group-forum__toolbar"');
        }
    });

    it('draws every control as a pill, glass field or pane card, with no Bootstrap classes left', () => {
        for (const [file, source] of Object.entries(views)) {
            expect(source, file).not.toMatch(/<Button\b/);
            expect(source, file).not.toMatch(/form-(control|select)|btn-sm|bg-muted|bg-light|border-[bt]\b/);
        }
        expect(views['GroupForumThreadListView.tsx']).toContain('className="nitro-group-forum__pill nitro-group-forum__pill--accent" type="button" onClick={onNewThread}');
        expect(views['GroupForumThreadView.tsx']).toContain('className="nitro-group-forum__pill nitro-group-forum__pill--danger" type="button" onClick={deleteThread}');
        expect(views['GroupForumThreadView.tsx']).toContain('className="nitro-group-forum__reply"');
        expect(views['GroupForumThreadView.tsx']).toContain('nitro-group-forum__banner nitro-group-forum__banner--warn');
        expect(views['GroupForumNewThreadView.tsx']).toContain('nitro-group-forum__field nitro-group-forum__field--grow');
        expect(views['GroupForumSettingsView.tsx'].match(/nitro-group-forum__label/g)).toHaveLength(4);
        expect(rule('.nitro-group-forum .nitro-group-forum__pill')).toContain('border-radius: var(--ui-radius-pill) !important');
        expect(rule('.nitro-group-forum .nitro-group-forum__pill.nitro-group-forum__pill--accent')).toContain('background-image: var(--ui-pill-active-fill) !important');
        expect(rule('.nitro-group-forum .nitro-group-forum__pill.nitro-group-forum__pill--danger')).toContain('background-image: var(--group-forum-danger-fill) !important');
        expect(rule('.nitro-group-forum .nitro-group-forum__card')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-group-forum .nitro-group-forum__card.nitro-group-forum__card--pinned')).toContain('var(--ui-accent-strong)');
        expect(css).toContain('.nitro-group-forum :where(input:not([type="checkbox"]):not([type="radio"]), select, textarea) {');
        expect(rule('.nitro-group-forum select')).toContain('appearance: none');
        expect(rule('.nitro-group-forum .nitro-group-forum__field.nitro-group-forum__field--grow textarea')).toContain('flex: 1 1 auto');
    });

    it('speaks Italian in every forum label', () => {
        const keys = Object.values(views).flatMap((source) => [...source.matchAll(/LocalizeText\('((?:messageboard|groupforum)\.[a-z_.]+)'\)/g)].map((match) => match[1]));

        expect(keys.length).toBeGreaterThan(20);
        for (const key of ['messageboard.new.thread.button', 'messageboard.reply.button', 'messageboard.all.threads.header', 'groupforum.list.load_more', 'groupforum.thread.load_more', 'groupforum.thread.locked', 'groupforum.message.restore']) {
            expect(keys, key).toContain(key);
        }
        expect(texts['messageboard.new.thread.button']).toBe('Nuovo argomento');
        expect(texts['groupforum.view.threads']).toBe('argomenti');
        expect(texts['messageboard.messages']).toBe('messaggi');
        for (const key of ['messageboard.reply.button', 'messageboard.started.by', 'messageboard.last.message', 'messageboard.unread', 'messageboard.time.ago', 'messageboard.message.thread.subject', 'messageboard.forum.compose.message.header', 'groupforum.list.load_more', 'groupforum.thread.load_more', 'groupforum.thread.locked', 'groupforum.message.restore', 'groupforum.thread.unpin']) {
            expect(texts[key], key).toBeTruthy();
            expect(texts[key], key).not.toMatch(/^(new thread|messages|Reply|Started by|last message|unread|ago|Subject|Compose message|All threads|Sblocca argomento)$/);
        }
    });
});
