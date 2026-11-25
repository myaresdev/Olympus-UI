import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Phase 6a of the flat skin moves the catalog chrome to the shop layout: the
 * search field and the brand block sit in the header, the page banner is gone,
 * and the accent marks the selected category instead of the classic blue plate.
 * Every rule is scoped under .nitro-catalog-window, and the file has to load
 * after FlatInterior.css - that is where the catalog palette tokens are
 * remapped, and an equally specific rule loaded earlier would win nothing.
 */
describe('flat catalog chrome', () => {
    const css = readFileSync(join(process.cwd(), 'src/css/theme/FlatCatalog.css'), 'utf8');
    const tokens = readFileSync(join(process.cwd(), 'src/css/theme/FlatTheme.css'), 'utf8');
    const entry = readFileSync(join(process.cwd(), 'src/index.tsx'), 'utf8');
    const catalogView = readFileSync(join(process.cwd(), 'src/components/catalog/CatalogView.tsx'), 'utf8');
    const headerView = readFileSync(join(process.cwd(), 'src/common/card/NitroCardHeaderView.tsx'), 'utf8');
    const navigationItem = readFileSync(join(process.cwd(), 'src/components/catalog/views/navigation/CatalogNavigationItemView.tsx'), 'utf8');
    const layoutView = readFileSync(join(process.cwd(), 'src/components/catalog/views/page/layout/CatalogLayoutDefaultView.tsx'), 'utf8');
    const productDetails = readFileSync(join(process.cwd(), 'src/components/catalog/views/page/widgets/CatalogProductDetailsView.tsx'), 'utf8');
    const spinnerView = readFileSync(join(process.cwd(), 'src/components/catalog/views/page/widgets/CatalogSpinnerWidgetView.tsx'), 'utf8');
    const catalogViewCss = readFileSync(join(process.cwd(), 'src/css/catalog/CatalogView.css'), 'utf8');
    const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]+)\\}`))?.[1] ?? '';

    it('loads after the layer that remaps the catalog palette', () => {
        const stylesheetImports = [...entry.matchAll(/import '([^']+\.css)'/g)].map((match) => match[1]);
        const interior = stylesheetImports.indexOf('./css/theme/FlatInterior.css');
        const catalog = stylesheetImports.indexOf('./css/theme/FlatCatalog.css');

        expect(interior).toBeGreaterThan(-1);
        expect(catalog).toBe(interior + 1);
    });

    it('touches no window other than the catalog', () => {
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .flatMap((block) => block.split('{')[0].split(','))
            .map((selector) => selector.trim())
            .filter((selector) => selector.startsWith('.'));

        expect(selectors.filter((selector) => !selector.includes('nitro-catalog'))).toEqual([]);
    });

    it('declares the accent as a token instead of repeating the hex', () => {
        expect(tokens).toContain('--ui-accent: #ffc638');
        expect(tokens).toContain('--ui-accent-soft: #feedbc');
        expect(tokens).toContain('--ui-accent-light: #fee156');
        expect(tokens).toContain('--ui-accent-border: #e8ab13');
        expect(tokens).toContain('--ui-accent-text: #3d2c00');
        // Anything that is not the tinted glass shell itself has to reach the
        // accent through those tokens.
        const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '');
        const hexes = [...declarations.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((match) => match[0].toLowerCase());

        expect(hexes).toEqual([]);
    });

    it('keeps the window translucent, so the room stays visible through it', () => {
        const shell = rule('.nitro-card-shell.nitro-catalog-window');

        // The sheet is FlatSkin's shared window glass; restating any of it here
        // would fork the look, and a second backdrop-filter layer would stack two
        // translucent sheets into an opaque one.
        expect(shell).toContain('--catalog-radius: var(--ui-window-radius)');
        expect(shell).not.toContain('background');
        expect(shell).not.toContain('box-shadow');
        expect(shell).not.toContain('backdrop-filter');
        expect(shell).not.toContain('--ui-glass-blur');
        // The only panels allowed a filter of their own are the ones over the
        // room previewer: those blur the room inside the window, not behind it.
        const blurredSelectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .filter((block) => block.includes('backdrop-filter'))
            .map((block) => block.split('{')[0].trim());

        expect(blurredSelectors.filter((selector) => !/product-details-(copy|badges)|offer-price-chip/.test(selector))).toEqual([]);
        // Only the shell and the sidebar card are filled - the same pane the
        // navigator draws (FlatTheme tokens); everything else stays transparent or
        // the glass is lost.
        expect(tokens).toContain('--ui-pane: rgba(219, 229, 245, .88)');
        expect(tokens).toContain('--ui-pane-strong: rgba(238, 242, 250, .96)');
        expect(rule('.nitro-catalog-window .nitro-catalog-sidebar')).toContain('background: var(--ui-pane)');
        expect(rule('.nitro-catalog-window .nitro-catalog-sidebar')).toContain('box-shadow: var(--ui-pane-glow), var(--ui-pill-lift)');
        expect(rule('.nitro-catalog-sidebar-title')).toContain('background: none');
        expect(rule('.nitro-catalog-window .nitro-catalog-navigation-shell')).toContain('background: none');
        expect(rule('.nitro-catalog-window .nitro-catalog-stage')).toContain('background: none');
    });

    it('shows the busy indicator over the page only, and only once a load is slow', () => {
        const busy = rule('.nitro-catalog-window .nitro-catalog-loading-state');

        // CatalogExperience.css covers the whole window from the classic 31px
        // title bar with a near solid fill, which flashed on every switch.
        expect(busy).toContain('inset: calc(var(--catalog-header-h) + var(--catalog-tabs-h))');
        expect(busy).toContain('animation: nitro-catalog-busy-in 120ms linear 280ms forwards');
        expect(busy).toContain('opacity: 0');
        expect(css).toMatch(/@keyframes nitro-catalog-busy-in \{\s*to \{\s*opacity: 1;/);
        // A timeout is not a slow load: it has to be readable at once.
        expect(css).toMatch(/\.nitro-catalog-loading-state\.is-error \{\s*animation: none;\s*opacity: 1;/);
        // The header title flipping to "loading" on every switch reflowed the
        // brand block, which read as part of the same flicker.
        expect(catalogView).not.toMatch(/nitro-catalog-header-title">\{isBusy/);
    });

    it('draws the shop brand mark in the header, not the root node icon', () => {
        // `catalog.asset.icon.url` resolves the root node's iconId against sprites
        // the install does not ship at that id, so the header drew a broken image.
        expect(catalogView).toContain("import catalogLogo from '../../assets/images/catalog/catalog-logo.png'");
        expect(catalogView).toContain('className="nitro-catalog-header-logo"');
        expect(catalogView).toContain('src={catalogLogo}');
        expect(catalogView).not.toMatch(/nitro-catalog-header-icon">\s*<CatalogIconView/);
        // The mark is artwork, not a sprite: nearest-neighbour scaling has nothing
        // to preserve, and it carries its own outline, so the plate that a 32px
        // sprite needed only made it read smaller than the title beside it.
        const logo = rule('.nitro-catalog-header-icon img.nitro-catalog-header-logo');
        const plate = rule('.nitro-catalog-header-icon');

        expect(logo).toContain('image-rendering: auto');
        expect(logo).toContain('width: 56px');
        expect(plate).not.toContain('border');
        expect(plate).not.toContain('background');
        expect(plate).not.toContain('box-shadow');
    });

    it('draws the preview stage as one picture instead of a room', () => {
        // CatalogView.css fills the box with #000 and the previewer built walls and
        // a floor in it, re-rendered every frame for a stage that never changes.
        const preview = rule('.nitro-catalog-window .nitro-catalog-offer-preview');

        expect(preview).toContain('url("@/assets/images/catalog/preview-backdrop.webp")');
        expect(preview).toContain('center / cover no-repeat');
        // The picture's own backdrop, sampled from its corner, so the box matches it
        // wherever the crop cannot reach.
        expect(preview).toContain('rgb(27, 41, 67)');
    });

    it('centres the previewer canvas in a stage shorter than itself', () => {
        // The canvas is a fixed 348 tall and draws the item at its middle, so on a
        // 240 box - less as the window shrinks - the item fell out of the bottom.
        const canvas = rule('.nitro-catalog-window .nitro-catalog-offer-preview > .shadow-room-previewer');

        expect(canvas).toContain('position: absolute');
        expect(canvas).toContain('top: 50%');
        expect(canvas).toContain('transform: translateY(-50%)');
    });

    it('leaves the tab strip tall enough for the rail it contains', () => {
        // CatalogView.css sizes the strip to the classic 35px, which clipped the
        // top of the tabs. Rail = 32px tab + 2x4px padding, plus 14px under it.
        const shellRule = rule('.nitro-card-shell.nitro-catalog-window');
        const strip = rule('.nitro-catalog-window .nitro-catalog-tabs-shell');

        expect(shellRule).toContain('--catalog-tabs-h: 54px');
        expect(strip).toContain('flex: 0 0 var(--catalog-tabs-h)');
        expect(strip).toContain('align-items: center');
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-rail')).toContain('padding: 4px');
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item')).toContain('height: 32px !important');
    });

    it('draws the search field lighter than the body it sits on', () => {
        // --ui-surface-muted is ink at 5%, so the field came out darker than the
        // glass around it - the mockup states the opposite.
        const field = rule('.nitro-catalog-window .nitro-catalog-header-search .nitro-catalog-search-shell');

        // The navigator's field: a pill lit from its rim, no border.
        expect(field).toContain('height: 38px');
        expect(field).toContain('border: 0');
        expect(field).toContain('border-radius: var(--ui-radius-pill)');
        expect(field).toContain('background: var(--ui-pane-strong)');
        expect(field).toContain('box-shadow: var(--ui-pill-glow)');
        expect(rule('.nitro-catalog-window .nitro-catalog-header-search .nitro-catalog-search-shell input')).toContain('padding: 0 40px 0 38px !important');
        expect(rule('.nitro-catalog-window .nitro-catalog-header-search .nitro-catalog-search-shell svg:first-child')).toContain('left: 14px !important');
        // Concentric with the window corner: the same gap to the top and to the right
        // edge, equal to the corner radius minus the button's own.
        const close = rule('.nitro-catalog-window .nitro-card-header-shell .nitro-card-close-button');

        // Same button as every window (FlatSkin); only its seat in the 76px header is local.
        expect(close).toContain('top: 16px !important');
        expect(close).toContain('transform: none !important');
        expect(close).not.toContain('width');
        expect(close).not.toContain('background');
    });

    it('puts the brand block and the search field in the header', () => {
        expect(headerView).toContain('{children}');
        expect(catalogView).toContain('headerText=""');
        expect(catalogView).toContain('nitro-catalog-header-brand');
        expect(catalogView).toMatch(/nitro-catalog-header-search[\s\S]*nitro-catalog-search-shell[\s\S]*CatalogSearchView/);
        expect(rule('.nitro-catalog-window .nitro-card-header-shell > div')).toContain('display: flex');
        expect(rule('.nitro-catalog-window .nitro-card-header-shell .nitro-card-title:empty')).toContain('display: none');
        // The field is a drag target inside the drag handler: without this the
        // window follows the pointer instead of the caret reaching the input.
        expect(catalogView).toMatch(/nitro-catalog-header-search" onMouseDownCapture=\{\(event\) => event\.stopPropagation\(\)\}/);
        expect(rule('.nitro-catalog-header-search')).toContain('flex: 1 1 auto');
        expect(rule('.nitro-catalog-header-search')).not.toContain('max-width');
        // The sidebar may not keep a second copy of the same field.
        const sidebar = catalogView.slice(catalogView.indexOf('nitro-catalog-sidebar"'), catalogView.indexOf('nitro-catalog-layout-shell'));

        expect(sidebar).not.toContain('nitro-catalog-search-shell');
        expect(sidebar).toContain('nitro-catalog-sidebar-title');
        // The root node icon never resolved on the hotel: the heading is the title alone.
        expect(sidebar).not.toContain('nitro-catalog-sidebar-title-icon');
    });

    it('never shows a raw localization key when the hotel has no header copy', () => {
        expect(catalogView).toContain('const value = LocalizeText(key);');
        expect(catalogView).toContain('return value && value !== key ? value : null;');
        expect(catalogView).toContain("optionalText('catalog.header.subtitle')");
        expect(catalogView).not.toContain('catalog.header.promo');
        expect(css).not.toContain('nitro-catalog-header-promo');
    });

    it('draws the tabs as segments of one rail, from the shared tokens', () => {
        // Six lifted pills read as six unrelated buttons; the rail is the control and
        // a tab is plain text in it until hovered or selected.
        const tab = rule('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item');

        expect(tab).toContain('border: 0');
        expect(tab).toContain('background: transparent');
        expect(tab).toContain('box-shadow: none');
        // Muted grey on the glass was unreadable: full ink, on a lit rail.
        expect(tab).toContain('color: var(--ui-text)');
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item:hover')).toContain('background: var(--ui-surface-hover)');
    });

    it('marks the active tab and the active category with the accent', () => {
        // The accent is a thumb that glides under the clicked tab (CatalogView places it
        // from the tab's offset); the tab itself only changes its ink.
        const thumb = rule('.nitro-catalog-window .nitro-catalog-tabs-thumb');

        expect(thumb).toContain('position: absolute');
        // Box from the tab, not from CSS: a fixed 32px sat short inside the 40px touch tabs.
        expect(thumb).not.toContain('height:');
        expect(catalogView).toContain('top: tabThumb.top, width: tabThumb.width, height: tabThumb.height');
        expect(thumb).toContain('background: var(--ui-accent)');
        expect(thumb).toContain('background-image: var(--ui-pill-active-fill)');
        expect(thumb).toContain('box-shadow: var(--ui-pill-active-glow)');
        expect(thumb).toMatch(/transition: transform \.45s[^;]*, width \.45s/);
        // No ease-out overshoot and no weight change on selection: both made the glide shake.
        expect(thumb).not.toContain('cubic-bezier(.2, .8, .2, 1)');
        expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.nitro-catalog-window \.nitro-catalog-tabs-thumb \{\s*transition: none/);
        expect(catalogView).toContain('className="nitro-catalog-tabs-thumb"');
        expect(catalogView).toContain("rail.querySelector<HTMLElement>('.nitro-card-tab-item-active:not(.nitro-catalog-admin-tab)')");

        const activeTab =
            css.match(/\.nitro-catalog-window \.nitro-catalog-tabs-shell \.nitro-card-tab-item\.nitro-card-tab-item-active,[\s\S]*?\{([^}]+)\}/)?.[1] ?? '';

        expect(activeTab).toContain('background: transparent');
        expect(activeTab).toContain('color: var(--ui-accent-text)');
        expect(activeTab).toContain('font-weight: 600');

        const activeNode = rule('.nitro-catalog-window .nitro-catalog-navigation-item.is-active');

        // The same accent pill the navigator sidebar selects with.
        expect(activeNode).toContain('border-radius: var(--ui-radius-pill) !important');
        expect(activeNode).toContain('background-image: var(--ui-pill-active-fill)');
        expect(activeNode).toContain('box-shadow: var(--ui-pill-active-glow)');
        expect(activeNode).toContain('color: var(--ui-accent-text)');
        const row = rule('.nitro-catalog-window .nitro-catalog-navigation-item');

        expect(row).toContain('height: 32px');
        expect(row).toContain('font-size: 11.5px');
        expect(rule('.nitro-catalog-window .nitro-catalog-navigation-item:hover')).toContain('background: color-mix(in srgb, var(--ui-paper) 60%, transparent)');
        // The classic selection was a gradient plate drawn under the row.
        expect(rule('.nitro-catalog-window .nitro-catalog-navigation-item::before')).toContain('display: none !important');
    });

    it('reads the number Arcturus appends to a caption without showing it as a count', () => {
        expect(navigationItem).toContain("import { parseCatalogTabLabel } from '../../useCatalogWindowWidth';");
        expect(navigationItem).toContain('const { name: navLabel, count: navCount } = parseCatalogTabLabel(swfLabel);');
        expect(navigationItem).toContain('className="nitro-catalog-navigation-count"');
        // CatalogPagesListComposer appends the page id for staff: a hint for editing, not a count.
        expect(catalogView).not.toContain('nitro-catalog-tab-count');
        expect(catalogView).toContain('{adminMode && pageId !== null && <span className="nitro-catalog-tab-id">#{pageId}</span>}');
    });

    it('draws the categories as one segmented rail with an icon well per tab', () => {
        expect(catalogView).toContain('<div ref={tabsRailRef} className="nitro-catalog-tabs-rail">');
        expect(catalogView).toContain('<span className="nitro-catalog-tab-icon-well">');
        const rail = rule('.nitro-catalog-window .nitro-catalog-tabs-rail');

        expect(rail).toContain('background: var(--ui-pane-strong)');
        expect(rail).toContain('box-shadow: var(--ui-pill-glow)');
        expect(rail).toContain('border-radius: var(--ui-radius-pill)');
        const tab = rule('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item');

        // Loose pills with their own lift read as six unrelated buttons.
        expect(tab).toContain('background: transparent');
        expect(tab).toContain('box-shadow: none');
        expect(rule('.nitro-catalog-window .nitro-catalog-tab-icon-well')).toContain('width: 22px');
    });

    it('states the offer copy and its capabilities as two glass cards over the room', () => {
        expect(productDetails).toMatch(/nitro-catalog-product-details-copy">\s*<strong/);

        const cards =
            css.match(
                /\.nitro-catalog-window \.nitro-catalog-product-details-copy,\s*\.nitro-catalog-window \.nitro-catalog-product-details-badges \{([^}]+)\}/
            )?.[1] ?? '';

        // Neutral grey glass: the backdrop is whatever room the offer previews
        // in, so the tint darkens it a little and the white text keeps its
        // contrast - a navy tint that dark read as a black box.
        expect(cards).toContain('background: rgba(132, 138, 152, .42)');
        expect(cards).toContain('backdrop-filter: var(--ui-glass-blur-soft)');
        expect(rule('.nitro-catalog-window .nitro-catalog-product-details-name')).toContain('text-shadow: 0 1px 2px rgba(16, 22, 38, .35)');
        // CatalogExperience.css clips this slot to 64px, which would cut the
        // second card off.
        expect(rule('.nitro-catalog-window .nitro-catalog-preview-details')).toContain('height: auto');
    });

    it('shows the offer price over the preview instead of as a caption under it', () => {
        // .nitro-catalog-preview-price is taken - the badge and guild-furni
        // layouts use it for their own outlined price plate - so this chip
        // carries a name of its own.
        expect(catalogViewCss).not.toContain('nitro-catalog-offer-price-chip');
        expect(layoutView).toMatch(/nitro-catalog-offer-price-chip">\s*<CatalogTotalPriceWidget classNames=\{\['nitro-catalog-offer-price-chip-value'\]\}/);
        // The bundle price row it replaces is gone, spinner and all.
        expect(layoutView).not.toContain('nitro-catalog-price-row');
        expect(layoutView).not.toContain('nitro-catalog-total-price-slot');

        const chip = rule('.nitro-catalog-window .nitro-catalog-offer-price-chip');

        expect(chip).toContain('background: color-mix(in srgb, var(--ui-paper) 55%, transparent)');
        expect(chip).toContain('border-radius: var(--ui-radius-pill)');
        // The widget writes the amount before the icon; the mockup leads with the coin.
        expect(rule('.nitro-catalog-window .nitro-catalog-offer-price-chip .nitro-catalog-standard-price-pill')).toContain('flex-direction: row-reverse');
    });

    it('gives every tile a card of its own with the price on a line under the item', () => {
        // Important declarations inside a cascade layer beat important
        // declarations outside every layer, and CatalogView.css styles the tiles
        // inside @layer utilities - so the card has to be written there too.
        expect(css).toMatch(/@layer utilities \{/);

        const tile =
            css.match(
                /\.nitro-catalog-window \[class\*='nitro-catalog-grid-density-'\] \.layout-grid-item:not\(\.has-highlight\),\s*\.nitro-catalog-window \[class\*='nitro-catalog-grid-density-'\] \.layout-grid-item\.is-active \{([^}]+)\}/
            )?.[1] ?? '';

        expect(tile).toContain('border-radius: var(--catalog-tile-radius) !important');
        expect(tile).toContain('background-color: color-mix(in srgb, var(--ui-paper) 50%, transparent) !important');
        // The shell scrolls, so a ring drawn outside the tile is cut at its edge
        // on the first visible row.
        expect(css).toMatch(
            /\.layout-grid-item\.is-active \{\s*background-color: color-mix\(in srgb, var\(--ui-paper\) 82%, transparent\) !important;\s*box-shadow: inset 0 0 0 2px var\(--ui-accent-strong\)/
        );

        const grid = rule(".nitro-catalog-window .nitro-catalog-grid[class*='nitro-catalog-grid-density-']");

        // The classic strip packs 53px columns to the left; at 830 the row is
        // shared out, which is what leaves the tile room for the price line.
        // The count is the shell's to decide: pages that ship
        // --nitro-air-column-count: 11 squeezed the tile to 52px and cut both
        // the sprite and the price.
        expect(grid).toContain('--catalog-tile-min-width: 76px');
        expect(grid).toContain('grid-template-columns: repeat(auto-fill, minmax(var(--catalog-tile-min-width), 1fr)) !important');
        expect(grid).not.toContain('--nitro-air-column-count');

        const band =
            css.match(
                /\.nitro-catalog-window \[class\*='nitro-catalog-grid-density-'\] \.layout-grid-item:not\(\.unique-item\) \.nitro-catalog-grid-price,[\s\S]*?\{([^}]+)\}/
            )?.[1] ?? '';

        // It was a 54x19 plate hung at top: 36 / left: -3 of a 53px tile.
        expect(band).toContain('position: absolute');
        expect(band).toContain('bottom: 0');
        expect(band).toContain('left: 0');
        expect(band).toContain('background: color-mix(in srgb, var(--ui-paper) 72%, transparent)');
        expect(rule(".nitro-catalog-window [class*='nitro-catalog-grid-density-'] .layout-grid-item.is-active::before")).toContain('display: none');
    });

    it('keeps the same card at the three sizes the settings offer', () => {
        // The settings let the shopper pick compact / standard / large; the
        // classic sheet only ever dressed the standard grid, so the other two
        // fell back to the grey 53px tile without the price band.
        expect(css).not.toContain('.nitro-catalog-grid-density-standard');

        const compact = rule('.nitro-catalog-window .nitro-catalog-grid.nitro-catalog-grid-density-compact');
        const large = rule('.nitro-catalog-window .nitro-catalog-grid.nitro-catalog-grid-density-large');

        expect(compact).toContain('--catalog-tile-min-width: 62px');
        expect(compact).toContain('--catalog-tile-height: 64px');
        expect(compact).toContain('--catalog-tile-band-height: 22px');
        expect(large).toContain('--catalog-tile-min-width: 92px');
        expect(large).toContain('--catalog-tile-height: 96px');
        expect(large).toContain('--catalog-tile-band-height: 30px');
    });

    it('lays the purchase row out as gift, quantity and buy', () => {
        // The spinner used to sit in a row of its own above the buttons.
        expect(layoutView).toMatch(/nitro-catalog-purchase-row[\s\S]*nitro-catalog-spinner-slot/);
        // The widget returns both buttons in a fragment, so the wrapper has to
        // leave the box tree for the row to order the three controls.
        // CatalogView.css declares the wrapper `display: flex !important` at 350x24,
        // so without `!important` the 38px pills hung 14px past a 24px box and the
        // layout's overflow cut them - the bug the screenshots kept showing.
        expect(rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-offer-actions')).toContain('display: contents !important');

        const gift = rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-gift-button');
        const buy = rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-buy-button');

        const slot = rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-spinner-slot');

        expect(gift).toContain('order: 1');
        expect(slot).toContain('order: 2');
        expect(buy).toContain('order: 3');
        // CatalogView.css pins the slot `position: absolute; left: 0; top: 0`, so it
        // resolved against the layout instead of the row and dropped the stepper on
        // the preview's name card - and left `order` nothing to order.
        expect(slot).toContain('position: static !important');
        expect(slot).toContain('margin-inline: auto');
        // Both were border-image sprites pinned to 170x24.
        expect(rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-button')).toContain('border-image: none !important');
        expect(gift).toContain('background: color-mix(in srgb, var(--ui-paper) 88%, transparent) !important');
        expect(buy).toContain('background: linear-gradient(100deg, var(--ui-accent-strong) 0%, var(--ui-accent-light) 100%) !important');
    });

    it('rebuilds the quantity stepper as a pill instead of pinned sprites', () => {
        // Grouping the three controls is what lets the label sit outside the pill.
        expect(spinnerView).toContain('className="nitro-catalog-standard-spinner-controls"');
        expect(rule('.nitro-catalog-window .nitro-catalog-standard-spinner')).toContain('display: flex');

        const buttons = css.match(/\.nitro-catalog-window button\.nitro-catalog-standard-spinner-button,[\s\S]*?\{([^}]+)\}/)?.[1] ?? '';

        // Each arrow was a 22px sprite placed at a fixed left offset.
        expect(buttons).toContain('position: static');
        expect(buttons).toContain('background-image: none !important');
        expect(css).toMatch(/spinner-button-less::before \{\s*content: "\\2212";/);
        expect(css).toMatch(/spinner-button-more::before \{\s*content: "\+";/);
        expect(rule('.nitro-catalog-window .nitro-catalog-standard-spinner-input-frame')).toContain('position: static');
    });

    it('gives the height freed by the hidden banner to the grid', () => {
        expect(rule('.nitro-catalog-window .nitro-catalog-standard-header')).toContain('display: none !important');

        const layout = rule('.nitro-catalog-window .nitro-catalog-default-layout');

        // CatalogView.css pins the layout to the original client's 460px; left
        // alone that becomes an empty band under the purchase row.
        // Rows, not a flex column: the body's height is shared out by arithmetic
        // instead of by shrinking the grid from its content height, which is
        // what left the buttons hanging past the bottom of the window.
        expect(layout).toContain('display: grid !important');
        // Track order is priority order: the buttons take their own height, the tiles
        // keep a floor of two whole 78px rows plus their gap and padding, and the
        // preview is what gives way on a window as short as a laptop allows.
        expect(layout).toContain('grid-template-rows: minmax(0, 240px) minmax(170px, 1fr) auto');
        // No column track = `auto`: the column grew to the purchase row's 527px once an offer was picked.
        expect(layout).toContain('grid-template-columns: minmax(0, 1fr)');
        expect(layout).toContain('height: 100% !important');
        expect(layout).toContain('max-height: none !important');
        // The classic layout takes both boxes out of flow - the grid a 155px
        // window at top: 245, the buttons a 30px slot at top: 430 with overflow
        // hidden - so no flex rule on the layout could reach them.
        // :is() so neither name appears in a group - the rules below are read
        // by exact selector.
        const positioned = rule('.nitro-catalog-window .nitro-catalog-default-layout > :is(.nitro-catalog-grid-shell, .nitro-catalog-purchase-row)');

        expect(positioned).toContain('position: static !important');
        expect(positioned).toContain('height: auto !important');

        const shell = rule('.nitro-catalog-window .nitro-catalog-default-layout > .nitro-catalog-grid-shell');

        // The tiles are what scrolls: past two rows the middle track stops growing.
        expect(shell).toContain('grid-row: 2');
        expect(shell).toContain('overflow-y: auto');
        // A 30px box with overflow hidden is what cut the pills in half.
        expect(rule('.nitro-catalog-window .nitro-catalog-default-layout > .nitro-catalog-purchase-row')).toContain('overflow: visible !important');

        const preview = rule('.nitro-catalog-window .nitro-catalog-default-layout > .nitro-catalog-product-view');

        // CatalogView.css pins the preview to 240px, which no track can shrink.
        expect(preview).toContain('height: 100% !important');
        expect(preview).toContain('min-height: 0 !important');
    });

    it('keeps the header row clear of the close button on a phone', () => {
        // NitroCardView.css re-pads `.nitro-card-shell:not(.nitro-wired)` headers under 992px
        // with three classes; two here lost, and the search field slid under the close button.
        expect(rule('.nitro-card-shell.nitro-catalog-window .nitro-card-header-shell')).toContain('padding: 0 60px 0 16px');
        expect(css).not.toMatch(/\n\.nitro-catalog-window \.nitro-card-header-shell \{/);
    });

    it('lets the phone tabs share the strip at a tappable size', () => {
        const start = css.indexOf('@media (max-width: 640px), (orientation: landscape) and (max-height: 520px) {');
        const phone = css.slice(start, css.indexOf('\n}', start));

        expect(phone).toMatch(/\.nitro-card-shell\.nitro-catalog-window \{[^}]*--catalog-tabs-h: 60px/);
        // The rail spans the screen and the tabs share it; with more tabs than room it is as wide as they are.
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-rail \{[^}]*width: max-content;[^}]*min-width: 100%;[^}]*max-width: none/);
        // Four classes: NitroCardView.css sets the phone tab type with four.
        expect(phone).toMatch(/\.nitro-card-shell\.nitro-catalog-window \.nitro-catalog-tabs-shell \.nitro-card-tab-item \{[^}]*flex: 1 0 auto/);
        // Equal segments with the icon and label centred in each, under the thumb.
        expect(phone).toMatch(/\.nitro-card-tab-item \{[^}]*justify-content: center !important/);
        expect(phone).toMatch(/\.nitro-card-tab-item \{[^}]*height: 40px !important/);
        expect(phone).toMatch(/\.nitro-card-tab-item \{[^}]*font-size: 13\.5px/);
    });

    it('scrolls the phone tabs it cannot fit instead of cutting them', () => {
        const start = css.indexOf('@media (max-width: 640px), (orientation: landscape) and (max-height: 520px) {');
        const phone = css.slice(start, css.indexOf('\n}', start));
        const catalogStart = catalogViewCss.indexOf('@media (max-width: 640px), (orientation: landscape) and (max-height: 520px) {');
        const catalogPhone = catalogViewCss.slice(catalogStart, catalogViewCss.indexOf('\n}', catalogStart));

        // Five tabs sharing a 364px rail came out 68px each, narrower than "Front Page" by 32px:
        // centred in a box that clips, the icon went on one side and the label on the other.
        expect(phone).not.toContain('flex: 1 1 0px');
        expect(catalogPhone).toMatch(/\.nitro-catalog-tabs-shell \{[^}]*overflow-x: auto/);
        // The desktop strip is anchored to the right: overflowing, it would spill where no scroll reaches.
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-shell \{[^}]*justify-content: flex-start/);
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-shell \{[^}]*scrollbar-width: none/);
        // useCatalogWindowWidth marks a strip wider than its shell: on a phone that must not shrink the tabs back.
        expect(phone).toContain('.nitro-card-shell.nitro-catalog-window .nitro-catalog-tabs-shell.is-condensed .nitro-card-tab-item,');
        expect(phone).toContain('.nitro-catalog-window .nitro-catalog-tabs-shell.is-condensed .nitro-catalog-tabs-rail,');
        // A category chosen while half off the screen comes back into view.
        expect(catalogView).toContain("shell.scrollWidth > shell.clientWidth) chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' });");
    });

    it('marks a phone strip that scrolls with an arrow on each side that has more', () => {
        const start = css.indexOf('@media (max-width: 640px), (orientation: landscape) and (max-height: 520px) {');
        const phone = css.slice(start, css.indexOf('\n}', start));

        expect(catalogView).toContain('<CatalogTabsScroller shellRef={tabsShellRef}>');
        // The desktop strip never scrolls: there the wrapper must not become a row of the card, nor the arrows show.
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-scroller')).toContain('display: contents');
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-arrow')).toContain('display: none');
        expect(css.indexOf('.nitro-catalog-window .nitro-catalog-tabs-arrow {')).toBeLessThan(start);
        // On a phone it is the box the arrows are placed in, and takes the strip's row.
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-scroller \{[^}]*display: block;[^}]*position: relative;[^}]*flex: 0 0 auto/);
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-arrow \{[^}]*position: absolute;[^}]*display: flex/);
        // A finger needs more than the 22px of an icon well.
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-arrow \{[^}]*width: 32px;[^}]*height: 32px/);
        // The strip fades out under an arrow, and a category brought into view stops short of it.
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-scroller\.has-right \{[^}]*--catalog-tabs-fade-r: 52px/);
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-tabs-shell \{[^}]*scroll-padding-inline: 44px;[^}]*mask-image: linear-gradient/);
    });

    it('gives a landscape phone the preview first and one tile row', () => {
        const start = css.indexOf('@media (orientation: landscape) and (max-height: 520px) and (min-width: 641px) {');
        const phone = css.slice(start, css.indexOf('\n}', start));

        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-default-layout \{[^}]*grid-template-rows: minmax\(0, 1fr\) 84px auto/);
        expect(phone).toMatch(/\.nitro-catalog-window \.nitro-catalog-trophy-layout \{[^}]*grid-template-rows: minmax\(0, 1fr\) auto 84px auto/);
    });

    it('wraps the purchase row on a portrait phone', () => {
        const start = css.lastIndexOf('@media (max-width: 640px) {');
        const portrait = css.slice(start, css.indexOf('\n}', start));

        expect(portrait).toMatch(/\.nitro-catalog-window \.nitro-catalog-purchase-row \{[^}]*flex-wrap: wrap/);
        expect(portrait).toMatch(/\.nitro-catalog-spinner-slot \{[^}]*order: 1;[^}]*flex: 1 0 100%/);
        expect(portrait).toMatch(/\.nitro-catalog-standard-gift-button \{[^}]*order: 2/);
        expect(portrait).toMatch(/\.nitro-catalog-standard-buy-button \{[^}]*order: 3;[^}]*min-width: 0 !important/);
    });

    it('sizes the pills and their glass panel to the mockup', () => {
        const button = rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-button');
        const row = rule('.nitro-catalog-window .nitro-catalog-purchase-row');

        // The mockup's pill is 48px tall, measured off its 1.3785x crop.
        expect(button).toContain('height: 48px !important');
        expect(button).toContain('font-size: 15px !important');
        expect(button).toContain('padding: 0 22px !important');
        // The row is the panel behind the three controls: a 48px pill with 13px of
        // padding either side is the mockup's 74px bar. That padding is also what
        // saves the buy button's white ring, a box-shadow drawn outside the button
        // where the layout container clips at the row's own bottom edge.
        expect(row).toContain('padding: 13px 8px');
        expect(row).toContain('background: color-mix(in srgb, var(--ui-paper) 35%, transparent)');
        expect(row).toContain('box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-paper) 55%, transparent)');
        // The classic pair were 170px sprites. The gift pill is as wide as its
        // label and no wider; the buy pill keeps the mockup's own width.
        expect(rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-gift-button')).toContain('min-width: 0 !important');
        expect(rule('.nitro-catalog-window .nitro-catalog-purchase-row .nitro-catalog-standard-buy-button')).toContain('min-width: 190px !important');
    });

    it('lays two currencies side by side in the price band instead of stacking them', () => {
        // The classic plate pins the entries at 32px/top: 0 over 43px/top: 15,
        // which is 34px of content in a 26px band.
        const entries = css.match(/\.nitro-catalog-grid-price\.is-multi-price \.nitro-catalog-grid-price-entry,[\s\S]*?\{([^}]+)\}/)?.[1] ?? '';

        expect(entries).toContain('position: static !important');
        expect(entries).toContain('width: auto !important');
        expect(css).toMatch(/is-multi-price \.nitro-catalog-grid-price-plus \{\s*display: none;/);
    });

    it('aligns the tab strip on the content column, as the mockup does', () => {
        // The mockup starts its four tabs at x=236, where the sidebar ends. Ours
        // are six or seven, and indenting them by a fixed 224px would push the
        // strip past the 1040 ceiling and condense the labels. Anchored to the
        // right edge instead they indent by whatever is left over: 224px on a
        // four-tab hotel, less as categories are added. Growing them to fill the
        // strip is not an option - useCatalogWindowWidth sizes the window from
        // their offsetWidth, so it would feed back into itself.
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-shell')).toContain('justify-content: flex-end');
        expect(rule('.nitro-catalog-window .nitro-catalog-tabs-shell .nitro-card-tab-item')).not.toContain('flex-grow');
    });
});
