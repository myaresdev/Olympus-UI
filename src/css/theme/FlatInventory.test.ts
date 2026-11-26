import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The inventory gets the layout the catalog already has: a brand block in the
 * header, pill tabs with an icon each, a pill search field and the preview as a
 * card. Every rule is scoped under .nitro-inventory-window, and the file has to
 * load after InventoryView.css - that is where the classic beige palette is
 * declared, and an equally specific rule loaded earlier would win nothing.
 */
describe('flat inventory chrome', () => {
    const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
    const css = read('src/css/theme/FlatInventory.css');
    const entry = read('src/index.tsx');
    const view = read('src/components/inventory/InventoryView.tsx');
    const filterView = read('src/components/inventory/views/InventoryCategoryFilterView.tsx');
    const furnitureView = read('src/components/inventory/views/furniture/InventoryFurnitureView.tsx');
    const furnitureItemView = read('src/components/inventory/views/furniture/InventoryFurnitureItemView.tsx');
    const petView = read('src/components/inventory/views/pet/InventoryPetView.tsx');
    const botView = read('src/components/inventory/views/bot/InventoryBotView.tsx');
    const badgeView = read('src/components/inventory/views/badge/InventoryBadgeView.tsx');
    const prefixView = read('src/components/inventory/views/prefix/InventoryPrefixView.tsx');
    const uiConfig = read('public/configuration/ui-config.json');
    const EMPTY_SLOT = '.nitro-inventory-window .nitro-inventory-badge-slot.is-empty,\n.nitro-inventory-window .nitro-inventory-prefix-stage.is-empty';
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the layer that declares the inventory palette', () => {
        const stylesheets = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);

        expect(stylesheets.indexOf('./css/inventory/InventoryView.css')).toBeGreaterThan(-1);
        expect(stylesheets.indexOf('./css/theme/FlatInventory.css')).toBeGreaterThan(stylesheets.indexOf('./css/inventory/InventoryView.css'));
    });

    it('touches no window other than the inventory', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.includes('nitro-inventory'))).toEqual([]);
    });

    it('keeps the window a milky glass, the same over any room', () => {
        const shell = rule('.nitro-card-shell.nitro-inventory-window');

        // InventoryView.css fills the window with the classic beige and carries
        // !important, so the glass has to be restated at a higher specificity.
        // Hue sampled off the mockup, alpha borrowed from the catalog: glass, not a
        // panel, and not the grey a clearer sheet turned into over a dark room.
        expect(shell).toContain('background: var(--ui-window-fill) !important');
        expect(shell).toContain('--inventory-radius: var(--ui-window-radius)');
        expect(shell).not.toContain('--inventory-glass');
        expect(shell).not.toContain('backdrop-filter');
        expect(shell).not.toContain('--ui-glass-blur');
        expect(rule('.nitro-inventory-window .nitro-inventory-body')).toContain('background: none');
    });

    it('lets the unseen count sit on the tab and leaves the close button without a ring', () => {
        expect(rule('.nitro-inventory-window .nitro-inventory-tabs-shell .nitro-card-tab-item')).toContain('overflow: visible');
        expect(rule('.nitro-inventory-window .nitro-inventory-tabs-shell .nitro-card-tab-item > .layout-item-count')).toContain('top: -6px !important');

        const close = rule('.nitro-inventory-window .nitro-card-header-shell .nitro-card-close-button');

        // The button is FlatSkin's; only its seat in the tall header is stated here.
        expect(close).toContain('top: 16px !important');
        expect(close).not.toContain('background');
        expect(close).not.toContain('box-shadow');
    });

    it('keeps both cards inside the body instead of letting the row grow past it', () => {
        // The row is implicit and sizes to its tallest column, so the preview card came
        // out taller than the body and the body's clip took its bottom ring and corners.
        expect(rule('.nitro-inventory-window .nitro-inventory-stage')).toContain('grid-template-rows: minmax(0, 1fr)');
        expect(rule('.nitro-inventory-window .nitro-inventory-grid-pane')).toContain('min-height: 0');

        const previewPane = rule('.nitro-inventory-window .nitro-inventory-preview-pane');

        expect(previewPane).toContain('min-height: 0');
        // Whatever is still too tall is cut inside the card, where the ring survives.
        expect(previewPane).toContain('overflow: hidden');
    });

    it('states the header as a brand block with the app mark beside the title', () => {
        expect(view).toContain('nitro-inventory-header-brand');
        expect(view).toContain('nitro-inventory-header-logo');
        expect(view).toContain("LocalizeText('inventory.title')");
        // The hotel echoes an unset key back, so a hotel without the text gets
        // no subtitle rather than a raw key.
        expect(view).toContain("headerSubtitle !== 'inventory.header.subtitle'");
        // The catalog's title is 22px: the two windows sit side by side and read as one app.
        expect(rule('.nitro-inventory-header-title')).toContain('font-size: 22px');
        expect(read('src/css/theme/FlatCatalog.css')).toMatch(/\.nitro-catalog-header-title \{[^}]*font-size: 22px/);
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-header-h: 76px');
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-tab-h: 34px');
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-control-h: 38px');
    });

    it('gives every tab an icon and lets the five pills share the row', () => {
        expect(view).toContain('const TAB_ICONS: Record<string, IconType>');
        expect(view).toContain('nitro-inventory-tab-icon');

        const tab = rule('.nitro-inventory-window .nitro-inventory-tabs-shell .nitro-card-tab-item');

        expect(tab).toContain('flex: 1 1 0');
        expect(tab).toContain('border-radius: var(--ui-radius-pill)');
        // The pill and its accent are the shared tokens, the same the catalog draws.
        expect(tab).toContain('background: var(--inventory-control)');
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-control: var(--ui-pill-fill)');
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-glow-control: var(--ui-pill-glow)');
        expect(rule('.nitro-inventory-window .nitro-inventory-tabs-shell .nitro-card-tab-item.nitro-card-tab-item-active,\n.nitro-inventory-window .nitro-inventory-tabs-shell .nitro-card-tab-item.active')).toContain('background-image: var(--ui-pill-active-fill)');
    });

    it('turns the search box and the filter into pills with their own glyph', () => {
        expect(filterView).toContain('nitro-inventory-search-icon');
        expect(filterView).toContain('nitro-inventory-filter-select-icon');
        expect(rule('.nitro-inventory-window .nitro-inventory-search input')).toContain('border-radius: var(--ui-radius-pill) !important');
        // The native arrow would sit beside the drawn chevron.
        expect(rule('.nitro-inventory-window .nitro-inventory-filter-select select')).toContain('appearance: none');
    });

    it('makes the tiles square cards and the preview a card of its own', () => {
        expect(furnitureItemView).toContain('nitro-inventory-tile');
        expect(furnitureView).toContain('columnCount={GRID_COLUMNS}');
        expect(furnitureView).toContain('height={220}');
        expect(furnitureView).toContain('col-span-6');

        const tile = rule('.nitro-inventory-window .nitro-inventory-tile');

        expect(tile).toContain('aspect-ratio: 1 / 1');
        expect(tile).toContain('border-radius: var(--inventory-radius-tile) !important');
        expect(rule('.nitro-inventory-window .nitro-inventory-tile.border-card-grid-item-active')).toContain('box-shadow: var(--inventory-tile-selected)');
        expect(rule('.nitro-inventory-window .nitro-inventory-preview-pane')).toContain('border-radius: var(--inventory-radius-card)');
        // Both halves of the stage are cards, as in the mockup.
        expect(rule('.nitro-inventory-window .nitro-inventory-grid-pane')).toContain('background: var(--inventory-pane)');
        // "Place in room" is the one action, so it is the one filled button.
        expect(rule('.nitro-inventory-window .nitro-inventory-btn-place')).toContain('linear-gradient(180deg, #5fd35f 0%, #2fa62f 100%)');
        expect(furnitureView).toContain('nitro-inventory-btn-place-icon');
        expect(rule('.nitro-inventory-window .nitro-inventory-btn-place-icon')).toContain('margin-inline-end: 8px');
    });

    it('lights the containers from their edge and draws the item over the light stage picture', () => {
        // The mockup's cards and tiles are a white rim fading inwards over a near-clear
        // fill; the fill alone would be a grey panel again.
        const shell = rule('.nitro-card-shell.nitro-inventory-window');

        expect(shell).toContain('--inventory-glow: inset 0 0 0 1.5px var(--inventory-ring), inset 0 0 28px color-mix(in srgb, var(--ui-paper) 80%, transparent)');
        expect(rule('.nitro-inventory-window .nitro-inventory-grid-pane')).toContain('box-shadow: var(--inventory-glow), var(--inventory-lift)');
        expect(rule('.nitro-inventory-window .nitro-inventory-preview-pane')).toContain('box-shadow: var(--inventory-glow), var(--inventory-lift)');
        expect(shell).toContain('--inventory-tile-fill: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0) 40%');
        expect(rule('.nitro-inventory-window .nitro-inventory-tile')).toContain('background-image: var(--inventory-tile-fill)');
        // Only the furniture there is: a cell exists because something sits in it.
        expect(furnitureView).toContain('items={filteredGroupItems}');
        expect(furnitureView).not.toContain('Ghost');

        // Same treatment as the catalog: the room is hidden and the item is pinned to the
        // stage picture's bright tile, so the preview is light whatever the user's room is.
        for (const view of [furnitureView, petView, botView]) {
            expect(view).toContain('PREVIEW_FLOOR_ANCHOR');
            expect(view).toContain('updateRoomWallsAndFloorVisibility(false, false)');
        }
        // Floors, wallpapers and landscapes are the room, so they still draw it.
        expect(furnitureView).toContain('roomPreviewer.previewAnchor = null;');

        // A background colour would lay an opaque sprite under the room, so the stage
        // could only ever be black; the picture goes in the canvas, as in the catalog.
        // The stage is narrower than the catalog's, so the room is drawn at 2x - by the
        // engine, which leaves the stage picture at its own resolution. Furniture only:
        // pets and bots are full-height figures.
        expect(furnitureView).toContain('roomPreviewer.previewCanvasScale = 2;');
        // At 2x the item is what is looked at, so it is centred in the stage rather than
        // left standing on the anchored tile; pets and bots keep the tile.
        expect(furnitureView).toContain('roomPreviewer.centerPreviewObject = true;');
        expect(furnitureView).toContain('roomPreviewer.centerPreviewObject = false;');
        expect(petView).toContain('roomPreviewer.centerPreviewObject = false;');
        expect(botView).toContain('roomPreviewer.centerPreviewObject = false;');
        expect(petView).toContain('roomPreviewer.previewCanvasScale = 1;');
        expect(botView).toContain('roomPreviewer.previewCanvasScale = 1;');
        expect(css).not.toContain('transform: scale(2)');
        expect(view).toContain('previewer.backgroundColor = null;');
        expect(view).toContain('previewer.backgroundImageUrl = previewBackdrop;');
        expect(rule('.nitro-inventory-window .nitro-inventory-preview-stage .shadow-room-previewer')).toContain('preview-backdrop.webp');
        // The canvas is drawn for the whole box: a border would take its width out of the
        // box and have the browser squeeze the canvas into the rest, dropping pixel rows.
        expect(rule('.nitro-inventory-window .nitro-inventory-preview-stage .shadow-room-previewer')).toContain('border: 0;');
        expect(rule('.nitro-inventory-window .nitro-inventory-preview-stage .shadow-room-previewer')).toContain('outline: 1.5px solid var(--inventory-ring);');
    });

    it('deletes inside the preview card instead of opening a second window', () => {
        const deletePanel = read('src/components/inventory/views/furniture/InventoryFurnitureDeletePanel.tsx');
        // A rule of its own, not the tail of the shared pill group above it.
        const own = (selector: string) => css.match(new RegExp(`\\n\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

        // The bin swaps the name and the Place/Sell buttons for the amount picker; the
        // DeleteItemMessageComposer goes out from there, with no confirm popup on top.
        expect(furnitureView).toContain('onClick={() => setIsDeleting(true)}');
        expect(furnitureView).toContain('<InventoryFurnitureDeletePanel groupItem={selectedItem} onDone={() => setIsDeleting(false)} />');
        expect(furnitureView).not.toContain('DeleteItemConfirmEvent');
        expect(view).not.toContain('InventoryFurnitureDeleteView');
        expect(deletePanel).toContain('SendMessageComposer(new DeleteItemMessageComposer(item.id, clamp(amount, max)))');
        expect(deletePanel).not.toContain('showConfirm');
        expect(deletePanel).not.toContain('NitroCardView');

        // Same pills as the Sell button, and the confirm the same red as the bin.
        expect(rule('.nitro-inventory-window .nitro-inventory-delete-step,\n.nitro-inventory-window .nitro-inventory-delete-all,\n.nitro-inventory-window .nitro-inventory-delete-cancel,\n.nitro-inventory-window .nitro-inventory-delete-confirm')).toContain('box-shadow: inset 0 0 0 1.5px var(--inventory-ring)');
        expect(own('.nitro-inventory-window .nitro-inventory-delete-confirm')).toContain('background: linear-gradient(180deg, #ff5a4f 0%, var(--ui-danger) 100%)');
        expect(own('.nitro-inventory-window .nitro-inventory-delete-all.is-active')).toContain('background: var(--ui-pill-active-fill)');
        expect(own('.nitro-inventory-window .nitro-inventory-delete-name')).toContain('background: var(--inventory-pane-strong)');
    });

    it('draws the badge tab as the furniture tab, with the slots where the previewer is', () => {
        // Same two cards, same tile grid.
        expect(badgeView).toContain('nitro-inventory-stage grid h-full grid-cols-12 gap-2');
        expect(badgeView).toContain('nitro-inventory-grid-pane');
        expect(badgeView).toContain('nitro-inventory-preview-pane');
        expect(badgeView).toContain('columnCount={4}');
        expect(badgeView).toContain('columnGap={12}');
        expect(badgeView).toContain('rowGap={12}');
        expect(badgeView).toContain('estimateSize={112}');
        // The filter is a pill row; the classic tailwind plate is gone.
        expect(badgeView).toContain('nitro-inventory-chip');
        expect(badgeView).not.toContain('bg-card-grid-item');
        expect(rule('.nitro-inventory-window .nitro-inventory-chip.is-active')).toContain('background-image: var(--ui-pill-active-fill)');
        // A worn badge sits on the same tile it was dragged from; an empty slot is a dashed outline.
        expect(badgeView).toContain('nitro-inventory-badge-slot');
        expect(rule('.nitro-inventory-window .nitro-inventory-badge-slots')).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))');
        // Eight wearable badges: the count is config, the same key the server reads.
        expect(uiConfig).toContain('"user.badges.max.slots": 8');
        expect(badgeView).toContain("GetConfigurationValue<number>('user.badges.max.slots', 5)");
        expect(rule('.nitro-inventory-window .nitro-inventory-badge-slot')).toContain('background-image: var(--inventory-tile-fill)');
        expect(rule('.nitro-card-shell.nitro-inventory-window')).toContain('--inventory-tile-selected: inset 0 0 0 3px var(--ui-accent-strong)');
        expect(rule('.nitro-inventory-window .nitro-inventory-badge-slot.is-selected')).toContain('box-shadow: var(--inventory-tile-selected)');
        expect(rule(EMPTY_SLOT)).toContain('outline: 1.5px dashed');
        // Wear is the one action, so it is the green button; the name is the same chip.
        expect(badgeView).toContain("'nitro-inventory-btn-sell' : 'nitro-inventory-btn-place'");
        expect(badgeView).toContain('nitro-inventory-item-name nitro-inventory-badge-selected');
        expect(rule('.nitro-inventory-window .nitro-inventory-badge-action')).toContain('height: 42px');
    });

    it('draws the prefix tab as the badge tab, with what is worn where the slots are', () => {
        // Same two cards and the same chips; the grey plate and its white buttons are gone.
        expect(prefixView).toContain('nitro-inventory-stage grid h-full grid-cols-12 gap-2');
        expect(prefixView).toContain('nitro-inventory-grid-pane');
        expect(prefixView).toContain('nitro-inventory-preview-pane');
        expect(prefixView).toContain("classNames('nitro-inventory-chip', activeTab === 'prefixes' && 'is-active')");
        expect(prefixView).not.toContain('bg-card-grid-item');
        expect(prefixView).not.toMatch(/bg-\[#|ring-green|border-green/);
        // No English left in the markup: every label goes through the nickicon texts.
        expect(prefixView).not.toMatch(/Active prefix|No active|Deactivate|Are you sure|No purchased|>\s*(Prefixes|Icons)\s*</);
        // The prefix is drawn by the same component the chat and the infostand use.
        expect(prefixView).toContain('<UserIdentityView');
        expect(prefixView).not.toContain('PrefixPreview');
        // The tile is the grid's own; a prefix is a word, so its tiles are wide and two a row.
        expect(prefixView).toContain("'nitro-inventory-tile nitro-inventory-prefix-tile'");
        expect(rule('.nitro-inventory-window .nitro-inventory-prefix-grid.is-wide')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
        expect(rule('.nitro-inventory-window .nitro-inventory-prefix-grid.is-wide .nitro-inventory-prefix-tile')).toContain('aspect-ratio: auto');
        expect(rule('.nitro-inventory-window .nitro-inventory-prefix-tile.is-selected')).toContain('box-shadow: var(--inventory-tile-selected)');
        expect(rule('.nitro-inventory-window .nitro-inventory-prefix-stage')).toContain('background-image: var(--inventory-tile-fill)');
        // The empty stage is the badge tab's empty slot: one rule draws both.
        expect(rule(EMPTY_SLOT)).toContain('outline: 1.5px dashed');
        // Activate is the one action, so it is the green button; the bin is the badge tab's.
        expect(prefixView).toContain("selectedPrefix.active ? 'nitro-inventory-btn-sell' : 'nitro-inventory-btn-place'");
        expect(prefixView).toContain('nitro-inventory-badge-action is-danger');
    });

    it('scales the whole card to the viewport rather than re-proportioning its pieces', () => {
        const view = read('src/components/inventory/InventoryView.tsx');

        // The window keeps the size it was drawn at and NitroCardView scales every card
        // to the viewport. Clamping it to the viewport instead only squeezed the stage,
        // and the height of each piece is stated once, here, at that one size.
        expect(view).toContain('w-[760px] h-[580px]');
        expect(view).not.toContain('calc(100vh-16px)');
        expect(read('src/common/card/NitroCardView.tsx')).toContain('useWindowFitZoom(elementRef)');

        // Chrome takes a number in zoom but not min() or calc(), so a CSS-only rule reads
        // as 1 and nothing happens; media queries would re-proportion the card instead.
        expect(css).not.toContain('zoom:');
        expect(css).not.toContain('@media (max-height');
        // A CSS height on the previewer canvas would only squash its 220px texture.
        expect(css).not.toMatch(/shadow-room-previewer[^{]*\{[^}]*height: \d+px !important/);
    });
});
