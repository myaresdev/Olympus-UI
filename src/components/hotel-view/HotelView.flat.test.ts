import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The hotel view widgets are drawn over sky artwork, so they follow the flat UI
 * vocabulary (glass cards, pill buttons, --ui-* tokens) instead of the bevelled
 * Habbo Air look: no grey gradients on buttons, no text shadows on copy, and the
 * staff handles (edit, drag, Hall of Fame) share one pill style.
 */
describe('hotel view flat containers', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/hotelview/HotelView.css');
    const view = read('src/components/hotel-view/HotelView.tsx');
    const rule = (selector: string) => css.match(new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('keeps each slot transparent over the artwork while using the ui tokens', () => {
        const slot = rule('.hotelview-slot');

        expect(slot).toContain('border-radius: var(--hv-radius)');
        expect(slot).not.toContain('background');
        expect(slot).not.toContain('backdrop-filter');
        expect(rule('.hotelview-hall-of-fame header')).not.toContain('background');
        expect(rule('.nitro-hotel-view')).toContain('--hv-radius: var(--ui-radius-card');
        expect(rule('.nitro-hotel-view')).toContain('--hv-font: var(--ui-font');
    });

    it('turns slot and vote buttons into pills without the classic gradient', () => {
        expect(css).not.toContain('linear-gradient(#fff, #d5d5d5)');
        expect(css).not.toContain('linear-gradient(#fff, #d9d9d9)');
        expect(rule('.hotelview-slot-copy > button,\n.hotelview-vote-options button')).toContain('border-radius: var(--hv-radius-pill)');
        expect(rule('.hotelview-slot-copy > button:first-of-type')).toContain('background: var(--hv-accent)');
    });

    it('shares one pill style across every staff handle', () => {
        const handles = rule('.hotelview-scene-drag-handle,\n.hotelview-slot-drag-handle,\n.hotelview-slot-edit,\n.hotelview-scene-edit,\n.hotelview-goal-edit');

        expect(handles).toContain('border-radius: var(--hv-radius-pill)');
        expect(handles).toContain('pointer-events: auto');
        expect(css).not.toContain('border-radius: 50%;\n    background: rgb(233 247 250');
        expect(rule('.hotelview-hall-of-fame')).toContain('pointer-events: none');
    });

    it('keeps only the staff handles that do something: slots, goal, own avatar, ranks', () => {
        // The handles of the side images and of the drape sat under the stage, under the
        // client controls or off the screen, and the scene editor already sets those layers.
        // Moving the strip moved nothing once the ranks stood on the artwork.
        expect(view.match(/\{sceneDragHandle\(/g)).toHaveLength(1);
        expect(view).toContain("{sceneDragHandle('avatar', 'Drag your avatar')}");
        expect(view).toContain('className="hotelview-scene-drag-handle hotelview-hall-of-fame-user-drag-handle"');
        expect(view).toContain('className="hotelview-scene-edit hotelview-scene-edit-background"');
        expect(`${css}${view}`).not.toContain('hotelview-hall-of-fame-drag-handle');
        expect(view).not.toContain("'hallOfFame'");
        for (const layer of ['left', 'right', 'drape']) expect(`${css}${view}`).not.toContain(`hotelview-scene-edit-${layer}`);
    });

    it('lets the clicks through the empty stage to the handles under it', () => {
        // The stage lies over the scene: it swallowed the clicks on the own avatar's handle
        // wherever the two overlapped.
        expect(rule('.hotelview-stage')).toContain('pointer-events: none');
        expect(rule('.hotelview-slot')).toContain('pointer-events: auto');
    });

    it('renders the community goal from the server progress and opens its own editor', () => {
        expect(view).toContain('goalProgress?: number;');
        expect(view).toContain("case 'communitygoal': return { goal: { ...DEFAULT_GOAL } };");
        expect(view).toContain('className={`hotelview-progress hotelview-goal-progress');
        expect(view).toContain('className="hotelview-goal-edit"');
        expect(view).toContain('uniqueKey="hotel-view-goal-editor"');
        expect(view).toContain('new HotelViewLandingSaveComposer({ ...editingGoal');
        expect(view).not.toContain("voteOptions: [{ id: 1, label: 'Vote option 1' }, { id: 2, label: 'Vote option 2' }] };");
        for (const metric of ['respects', 'online_hours', 'achievement_score', 'members', 'votes', 'online_now']) expect(view).toContain(`value: '${metric}'`);
    });
});
