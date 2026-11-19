import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveAirFriendTabCapacity, resolveBottomDockLayout } from './bottomDockLayout';

describe('AIR bottom dock layout', () => {
    it('keeps the responsive dock math in a dedicated module', () => {
        const modulePath = resolve(process.cwd(), 'src/components/toolbar/bottomDockLayout.ts');

        expect(existsSync(modulePath)).toBe(true);

        const source = readFileSync(modulePath, 'utf8');

        expect(source).toContain('resolveBottomDockLayout');
        expect(source).toContain('resolveAirFriendTabCapacity');
    });

    it('keeps the chat centered in the bar when both AIR side areas leave enough room', () => {
        expect(
            resolveBottomDockLayout({
                viewportWidth: 1860,
                leftEdge: 500,
                rightEdge: 1360
            })
        ).toEqual({
            chatRaised: false,
            chatBottom: 49
        });
    });

    it('centers against rails grown to their max-w-[calc(50vw-329px)] clamp', () => {
        expect(
            resolveBottomDockLayout({
                viewportWidth: 1366,
                leftEdge: 354,
                rightEdge: 1012
            })
        ).toEqual({
            chatRaised: false,
            chatBottom: 49
        });
    });

    it('raises the chat instead of shifting it sideways when centering would hit a rail', () => {
        expect(
            resolveBottomDockLayout({
                viewportWidth: 1366,
                leftEdge: 470,
                rightEdge: 1346
            })
        ).toEqual({
            chatRaised: true,
            chatBottom: 110
        });
    });

    it('raises the chat just above the toolbar when the rails leave no bottom room', () => {
        expect(
            resolveBottomDockLayout({
                viewportWidth: 1180,
                leftEdge: 470,
                rightEdge: 730
            })
        ).toEqual({
            chatRaised: true,
            chatBottom: 110
        });
    });

    it('lifts the chat by the same --tb-dock-lift the flat dock uses', () => {
        const cssPath = resolve(process.cwd(), 'src/css/theme/FlatChrome.css');
        const css = readFileSync(cssPath, 'utf8').replace(/\r\n/g, '\n');
        const lift = css.match(/--tb-dock-lift:\s*(\d+)px/);

        expect(lift).not.toBeNull();

        const modulePath = resolve(process.cwd(), 'src/components/toolbar/bottomDockLayout.ts');
        const source = readFileSync(modulePath, 'utf8');

        expect(source).toContain(`const AIR_DOCK_LIFT = ${lift?.[1]};`);
        expect(css).toContain('.tb-nav-clip {\n    bottom: var(--tb-dock-lift);');
    });

    it('keeps the infostand above the lifted bar and the chat log clear of the dock', () => {
        const css = readFileSync(resolve(process.cwd(), 'src/css/theme/FlatChrome.css'), 'utf8').replace(/\r\n/g, '\n');
        const widget = readFileSync(resolve(process.cwd(), 'src/components/room/widgets/avatar-info/AvatarInfoWidgetView.tsx'), 'utf8');

        expect(widget).toContain('nitro-infostand-dock');
        expect(css).toContain('--friends-dock-sphere-size: calc(92px * var(--tb-dock-scale));');
        expect(css).toContain('.nitro-infostand-dock {\n    bottom: calc(var(--tb-dock-lift) + 23px + var(--friends-dock-sphere-size) / 2 + 6px);\n}');
        expect(css).toMatch(/\.nitro-chat-history \{[^}]*\n    bottom: var\(--dock-clear-bottom\);\n    z-index: 200;/);
    });

    it('derives friend tab capacity from AIR tab geometry instead of a hard cap', () => {
        expect(resolveAirFriendTabCapacity(730, 150, 1)).toBe(4);
        expect(resolveAirFriendTabCapacity(220, 150, 1)).toBe(1);
    });
});
