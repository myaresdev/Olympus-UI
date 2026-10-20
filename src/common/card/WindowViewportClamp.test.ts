import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

// NitroCardView scales the whole window with `zoom` from its natural size. A viewport
// clamp (calc(100vh - N), min(Npx, calc(100vw - N))) hides that size from the
// measurement, so the body gets squashed instead of shrinking in proportion.
const ROOT = join(__dirname, '..', '..');
const CLAMP = /calc\(100d?v[wh]/;

const ALLOWED = new Set([
    'css/index.css',
    'css/login/LoginView.css',
    'css/notification/HotelAlertToast.css',
    'css/WiredView.css',
    'css/chat/ChatHistoryView.css',
    'css/room/RoomWidgets.css',
    'css/catalog/CatalogView.css',
    'css/achievements/AchievementsView.css',
    'components/chat-history/ChatHistoryView.tsx',
    'components/right-side/RightSideView.tsx',
    'components/catalog/views/admin/CatalogAdminModalView.tsx',
    'components/friends/views/friends-list/FriendsListView.css',
    // The friends drawer is fixed to the viewport edge, not a NitroCardView window.
    'css/theme/FlatFriendsDock.css',
]);

const walk = (dir: string, out: string[] = []): string[] => {
    for (const name of readdirSync(dir)) {
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full, out);
        else if (/\.(tsx|css)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
    }
    return out;
};

describe('window viewport clamp', () => {
    it('no NitroCardView window is clamped to the viewport', () => {
        const offenders = walk(join(ROOT, 'components'))
            .concat(walk(join(ROOT, 'css')))
            .map((f) => relative(ROOT, f).replace(/\\/g, '/'))
            .filter((rel) => !ALLOWED.has(rel))
            .filter((rel) => CLAMP.test(readFileSync(join(ROOT, rel), 'utf8')));
        expect(offenders).toEqual([]);
    });

    it('catalog and inventory keep a fixed natural height', () => {
        const catalog = readFileSync(join(ROOT, 'css/catalog/CatalogView.css'), 'utf8');
        // Not !important: the corner handle sets the dragged size inline and has to win.
        expect(catalog).toMatch(/\.nitro-catalog-window \{[^}]*height: var\(--nitro-catalog-window-height, 635px\);/);
        expect(catalog).not.toMatch(/height: min\(var\(--nitro-catalog-window-height/);
        const inventory = readFileSync(join(ROOT, 'components/inventory/InventoryView.tsx'), 'utf8');
        expect(inventory).toContain('w-[760px] h-[580px]');
        expect(inventory).not.toContain('calc(100vh');
    });

    it('a zoomed window resamples its pixel art bilinearly', () => {
        const view = readFileSync(join(ROOT, 'common/card/NitroCardView.tsx'), 'utf8');
        expect(view).toContain("if (zoom !== 1) newClassNames.push('nitro-card-zoomed');");
        expect(view).toContain('[classNames, frameStyle, isResizable, zoom]');
        const css = readFileSync(join(ROOT, 'css/nitrocard/NitroCardView.css'), 'utf8');
        expect(css).toMatch(/\.nitro-card-shell\.nitro-card-zoomed \*::after \{\s*image-rendering: auto !important;/);
    });
});
