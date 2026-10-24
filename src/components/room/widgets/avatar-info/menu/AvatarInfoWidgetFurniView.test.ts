import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const view = readFileSync(join(process.cwd(), 'src/components/room/widgets/avatar-info/menu/AvatarInfoWidgetFurniView.tsx'), 'utf8');

describe('furniture context menu', () => {
    it('offers the Builders Tool next to move, rotate and pick up, behind the same switch as the toolbar button', () => {
        expect(view).toContain("GetConfigurationValue<boolean>('buildersclub.enabled', GetConfigurationValue<boolean>('toolbar.buildersclub.enabled', true))");
        expect(view).toContain('{buildersToolEnabled && (');
        expect(view).toContain('<FaTools className="center fa-icon" />');
        // show, not toggle: the menu opens the tool, it never closes it.
        expect(view).toContain("CreateLinkEvent('builders-tool/show')");
        expect(view).not.toContain("'builders-tool/toggle'");
    });
});
