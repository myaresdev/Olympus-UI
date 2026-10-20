import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('ModToolsUserView action buttons', () => {
    it('uses the active blue treatment for regular actions', () => {
        const source = readFileSync(join(process.cwd(), 'src/components/mod-tools/views/user/ModToolsUserView.tsx'), 'utf8');
        const actionBar = source.slice(source.indexOf('{/* Action bar */}'));

        expect(actionBar.match(/nitro-mod-tools__pill--primary/g)).toHaveLength(3);
        expect(actionBar.match(/nitro-mod-tools__pill--danger/g)).toHaveLength(1);
        expect(actionBar).not.toContain('variant=');
    });
});
