import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');

const rule = (css: string, selector: string): string => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
    return match ? match[2] : '';
};

describe('LoadingView branding', () => {
    const source = read('src/components/loading/LoadingView.tsx');
    const scene = read('src/components/loading/LoadingScene.tsx');
    const css = read('src/css/theme/FlatLoading.css');

    it('shows the hotel logo, a decorative image with no brand text, and not the Octane or Nitro marks', () => {
        expect(scene).toContain('src = olympusLogo');
        expect(scene).toContain('<img src={src} alt="" draggable={false} />');
        expect(source).toContain("import { LoadingLogo, LoadingScene } from './LoadingScene';");
        expect(source).toContain('<LoadingLogo src={customLogoUrl || undefined} message={message} />');
        for (const text of [source, scene]) {
            expect(text).not.toContain('octane-logo.png');
            expect(text).not.toContain('nitro_v3.png');
            expect(text).not.toContain('loading.gif');
            expect(text).not.toContain('alt="Nitro V3"');
        }
    });

    it('loops the left-centre-right sequence an odd number of times, centre panel on the page axis', () => {
        const left = scene.indexOf('nitro-loading__city-side--left');
        const center = scene.indexOf('nitro-loading__city-center');
        const right = scene.indexOf('nitro-loading__city-side--right');
        expect(left).toBeGreaterThan(0);
        expect(center).toBeGreaterThan(left);
        expect(right).toBeGreaterThan(center);
        const loops = Number(scene.match(/const CITY_LOOPS = (\d+);/)?.[1]);
        expect(loops % 2).toBe(1);
        expect(loops).toBeGreaterThanOrEqual(3);
        expect(scene).toContain('Array.from({ length: CITY_LOOPS }');
        expect(rule(css, '.nitro-loading__city')).toContain('align-items: flex-end');
        expect(rule(css, '.nitro-loading__city')).toContain('bottom: 0');
        expect(rule(css, '.nitro-loading__city')).toContain('left: 50%');
        expect(rule(css, '.nitro-loading__city')).toContain('width: max-content');
        expect(rule(css, '.nitro-loading__city')).toContain('transform: translateX(-50%)');
        expect(rule(css, '.nitro-loading__city img')).toContain('height: 100%');
        expect(rule(css, '.nitro-loading__city img + img')).toContain('margin-left: calc(var(--loading-city-overlap) * -1)');
        expect(rule(css, '.nitro-loading__city-side')).toContain('z-index: 1');
        expect(rule(css, '.nitro-loading__city-side--right')).toContain('z-index: 2');
        expect(rule(css, '.nitro-loading__city-center')).toContain('z-index: 3');
    });

    it('draws a full tower over the left|centre seam of every loop', () => {
        expect(scene).toContain("@/assets/images/loading/city-tower.webp");
        expect(scene).toContain("'--tower-seam': loop * CITY_PANELS.length + 1");
        const loopBody = scene.slice(scene.indexOf('Array.from({ length: CITY_LOOPS }'), scene.indexOf('nitro-loading__vignette"'));
        expect(loopBody.indexOf('className="nitro-loading__city-tower"')).toBeGreaterThan(loopBody.indexOf('className={panel.className}'));
        expect(rule(css, '.nitro-loading')).toContain('--loading-city-panel-w: calc(var(--loading-city-h) * 1.5)');
        const tower = rule(css, '.nitro-loading .nitro-loading__city-tower');
        expect(tower).toContain('position: absolute');
        expect(tower).toContain('left: calc((var(--loading-city-panel-w) - var(--loading-city-overlap)) * var(--tower-seam))');
        expect(tower).toContain('bottom: 0');
        expect(tower).toContain('height: 100%');
        expect(tower).toContain('z-index: 3');
        expect(tower).toContain('margin-left: 0');
        expect(tower).toContain('transform: translateX(-50%)');
    });

    it('places twelve pixel-art sprites on a sky layer behind the city, positions in one constant', () => {
        const sky = scene.indexOf('className="nitro-loading__sky"');
        const city = scene.indexOf('className="nitro-loading__city"');
        expect(sky).toBeGreaterThan(0);
        expect(city).toBeGreaterThan(sky);
        const table = scene.slice(scene.indexOf('const SKY_SPRITES'), scene.indexOf('];', scene.indexOf('const SKY_SPRITES')));
        const rows: string[] = table.match(/\{ src: sky\w+, x: \d+, y: [\d.]+, h: [\d.]+/g) ?? [];
        expect(rows).toHaveLength(12);
        expect(rows[0]).toContain('src: skyMoon');
        expect(rows[4]).toContain('src: skyCloudS');
        expect(rows[11]).toContain('src: skyBalloonBlue');
        expect(rows.filter((row) => row.includes('src: skyCloudL'))).toHaveLength(2);
        expect(rows.filter((row) => row.includes('src: skyCloudS'))).toHaveLength(2);
        expect((table.match(/hideNarrow: true/g) ?? []).length).toBe(4);
        expect(table.match(/glow: true/g)).toHaveLength(1);
        expect(table.match(/\{ src: skyMoon[^}]*\}/)?.[0]).toContain('glow: true');
        expect(scene).toContain("'--sx': `${sprite.x}%`");
        expect(scene).toContain("'--sy': `calc((100vh - var(--loading-city-h)) * ${sprite.y})`");
        expect(scene).toContain("'--sh': `calc(var(--loading-city-h) * ${sprite.h})`");
        for (const name of ['moon', 'cloud-xl', 'cloud-l', 'cloud-m', 'cloud-s', 'blimp', 'plane', 'balloon-blue', 'balloon-coral', 'balloon-yellow']) {
            expect(scene).toContain(`@/assets/images/loading/sky/${name}.webp`);
        }
        expect(rule(css, '.nitro-loading__sky')).toContain('z-index: 0');
        expect(rule(css, '.nitro-loading__sky')).toContain('pointer-events: none');
        expect(rule(css, '.nitro-loading__sky')).toContain('overflow: hidden');
        const sprite = rule(css, '.nitro-loading__sprite');
        expect(sprite).toContain('left: var(--sx)');
        expect(sprite).toContain('top: var(--sy)');
        expect(sprite).toContain('height: var(--sh)');
        expect(sprite).toContain('transform: translate(-50%, -50%)');
        expect(sprite).toContain('image-rendering: pixelated');
        expect(sprite).not.toMatch(/animation|filter|box-shadow|opacity|transition/);
        expect(rule(css, '.nitro-loading__sprite--glow')).toMatch(/^\s*filter: drop-shadow\(0 0 calc\(var\(--sh\) \* [\d.]+\)/);
        expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.nitro-loading \.nitro-loading__sprite--hide-narrow \{\s*display: none;/);
    });

    it('tiles a distant skyline between the sky sprites and the city, rooftops only above the panels', () => {
        const sky = scene.indexOf('className="nitro-loading__sky"');
        const skyline = scene.indexOf('<div className="nitro-loading__skyline" aria-hidden="true" />');
        const city = scene.indexOf('className="nitro-loading__city"');
        expect(skyline).toBeGreaterThan(sky);
        expect(city).toBeGreaterThan(skyline);
        const layer = rule(css, '.nitro-loading__skyline');
        expect(layer).toContain('position: absolute');
        expect(layer).toContain('left: 0');
        expect(layer).toContain('right: 0');
        expect(layer).toContain('bottom: calc(var(--loading-city-h) * .50)');
        expect(layer).toContain('height: calc(var(--loading-city-h) * .92)');
        expect(layer).toContain('background: url("../../assets/images/loading/skyline.webp") repeat-x bottom center / auto 100%');
        expect(layer).toContain('image-rendering: auto');
        expect(layer).toContain('pointer-events: none');
        expect(layer).toContain('z-index: 0');
        expect(rule(css, '.nitro-loading__sky')).toContain('z-index: 0');
        expect(rule(css, '.nitro-loading__city-side')).toContain('z-index: 1');
        expect(css).toMatch(/@media \(max-width: 1099px\) \{\s*\.nitro-loading \.nitro-loading__skyline \{\s*bottom: calc\(var\(--loading-city-h\) \* \.44\);/);
        expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.nitro-loading \.nitro-loading__skyline \{\s*display: none;/);
    });

    it('frames the bottom corners with two foreground blocks, in front of the city and under the street haze', () => {
        const city = scene.indexOf('className="nitro-loading__city"');
        const vignette = scene.indexOf('className="nitro-loading__vignette"');
        const ground = scene.indexOf('className="nitro-loading__ground"');
        expect(vignette).toBeGreaterThan(city);
        expect(ground).toBeGreaterThan(vignette);
        expect(scene).toContain('className="nitro-loading__vignette-img nitro-loading__vignette-img--left"');
        expect(scene).toContain('className="nitro-loading__vignette-img nitro-loading__vignette-img--right"');
        expect(scene).toContain("@/assets/images/loading/vignette-left.webp");
        expect(scene).toContain("@/assets/images/loading/vignette-right.webp");
        expect(rule(css, '.nitro-loading')).toContain('--loading-vignette-h: calc(var(--loading-city-h) * .75)');
        const layer = rule(css, '.nitro-loading__vignette');
        expect(layer).toContain('z-index: 3');
        expect(rule(css, '.nitro-loading__ground')).toContain('z-index: 3');
        expect(layer).toContain('pointer-events: none');
        expect(layer).toContain('overflow: hidden');
        const img = rule(css, '.nitro-loading__vignette-img');
        expect(img).toContain('bottom: 0');
        expect(img).toContain('height: var(--loading-vignette-h)');
        expect(img).toContain('width: auto');
        expect(img).toContain('image-rendering: auto');
        expect(img).not.toMatch(/animation|filter|box-shadow|opacity|transition/);
        expect(rule(css, '.nitro-loading__vignette-img--left')).toContain('left: 0');
        expect(rule(css, '.nitro-loading__vignette-img--right')).toContain('right: 0');
        expect(css).toMatch(/@media \(max-width: 1099px\) \{\s*\.nitro-loading \{\s*--loading-vignette-h: calc\(var\(--loading-city-h\) \* \.55\);/);
        expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.nitro-loading \.nitro-loading__vignette \{\s*display: none;/);
    });

    it('dresses the progress bar in the toolbar pill tokens, dark label on the amber fill', () => {
        const bar = rule(css, '.nitro-loading__bar');
        expect(bar).toContain('background: var(--ui-pill-fill)');
        expect(bar).toContain('box-shadow: var(--ui-pill-glow), var(--ui-pill-lift)');
        expect(bar).toContain('backdrop-filter: var(--ui-glass-blur-soft)');
        const fill = rule(css, '.nitro-loading__bar-fill');
        expect(fill).toContain('background: var(--ui-pill-active-fill)');
        expect(fill).toContain('box-shadow: var(--ui-pill-active-glow)');
        expect(rule(css, '.nitro-loading__bar-label')).toContain('color: var(--ui-accent-text)');
        expect(rule(css, '.nitro-loading__bar-label')).not.toContain('text-shadow');
    });

    it('paints a dusk sky in CSS, royal blue at the top and peach on the skyline', () => {
        const sky = rule(css, '.nitro-loading');
        expect(sky).toContain('--loading-horizon: calc(100% - var(--loading-city-h) * .75)');
        expect(sky).toMatch(/--loading-sky: linear-gradient\(\s*180deg,\s*#0e2971 0,/);
        expect(sky).toContain('#fdad7d var(--loading-horizon)');
        expect(sky).toMatch(/#f6a487 100%\s*\)/);
        expect(sky).not.toContain('--loading-sun');
        expect(sky).toContain('background: var(--loading-sky);');
        expect(rule(css, '.nitro-loading--custom')).toContain('background: none');
        expect(source).toContain("nitro-loading--custom' : ''");
    });

    it('paints the same sky on the empty root in index.html, so nothing else shows before the bundle', () => {
        const html = read('index.html');
        const gradient = (text: string): string => {
            const start = text.indexOf('linear-gradient(');
            return text.slice(start, text.indexOf(');', start)).replace(/\s+/g, ' ');
        };
        const first = rule(html, '        #root:empty');
        expect(first).toContain('position: fixed');
        expect(first).toContain('inset: 0');
        expect(first).toContain('--loading-city-h: clamp(300px, 62vh, 760px)');
        expect(first).toContain('--loading-horizon: calc(100% - var(--loading-city-h) * .75)');
        expect(first).toContain('background: #0e2971 linear-gradient(');
        expect(gradient(first)).toBe(gradient(rule(css, '.nitro-loading')));
        // The shipped index.html is rewritten by the dist script: it must carry the
        // same <style>, and the asset loader must not paint its own placeholder.
        const dist = read('scripts/minify-dist.mjs');
        expect(dist).toContain("readFileSync('index.html', 'utf8').match(/<style>[\\s\\S]*?<\\/style>/)");
        expect(dist).toContain('${ firstPaintStyle }<style>${ firstPaint.style }</style></head>');
        expect(read('public/configuration/asset-loader.js')).not.toMatch(/renderShell|radial-gradient/);
    });

    it('ships the whole scene prerendered inside #root, images resolved through the Vite manifest', () => {
        const dist = read('scripts/minify-dist.mjs');
        expect(dist).toContain("import { renderLoadingFirstPaint } from './prerender-loading.mjs';");
        expect(dist).toContain('const firstPaint = await renderLoadingFirstPaint(manifest);');
        expect(dist).toContain('<div id="root">${ firstPaint.markup }</div>');
        const prerender = read('scripts/prerender-loading.mjs');
        expect(prerender).toContain("const sceneModule = '/src/components/loading/LoadingScene.tsx';");
        expect(prerender).toContain('await server.ssrLoadModule(sceneModule)');
        expect(prerender).toContain("createElement('div', { className: 'nitro-loading' }, createElement(LoadingScene), createElement(LoadingLogo))");
        expect(prerender).toContain('resolveAsset(manifest, key)');
        expect(prerender).toContain("throw new Error('prerender: an asset URL was not resolved through the manifest')");
        expect(prerender).toContain("const loadingCss = 'src/css/theme/FlatLoading.css';");
        expect(prerender).toContain("const themeCss = 'src/css/theme/FlatTheme.css';");
        expect(prerender).toContain("readFileSync(themeCss, 'utf8').match(/(^|\\n):root\\s*\\{[^}]*\\}/)");
        expect(prerender).toContain("readFileSync(loadingCss, 'utf8')");
        expect(prerender).toContain('url\\("([^"]+)"\\)');
        expect(prerender).toContain('await server.close()');
        // All layers appear together once every image has decoded, capped for slow visits.
        expect(prerender).toContain('html:not(.loading-ready) #root .nitro-loading > * { opacity: 0; }');
        expect(prerender).toContain('#root .nitro-loading > * { transition: opacity .18s; }');
        expect(prerender).toContain("html.classList.add('loading-ready')");
        expect(prerender).toContain("images=[].slice.call(document.querySelectorAll('#root img'));${ JSON.stringify(cssImages) }.forEach(");
        expect(prerender).toContain('Promise.all(images.map(function(img){return img.decode().catch(function(){})})).then(show)');
        expect(prerender).toContain('setTimeout(show,${ revealCapMs })');
        expect(prerender).toContain('const revealCapMs = 2000;');
        expect(dist).toContain('</div><script>${ firstPaint.script }</script><script src="configuration/bootstrap.js');
        // The scene must not pull runtime-only modules, or the Node render breaks.
        expect(scene).not.toMatch(/@nitrots|window\.|document\.|GetConfiguration/);
        // Inlined data URLs would be missing from the manifest and duplicated in the page.
        expect(read('vite.config.mjs')).toContain('assetsInlineLimit: (file) => (/[\\\\/]images[\\\\/]loading[\\\\/]/.test(file) ? false : undefined)');
    });

    it('is styled by FlatLoading.css only, without the Base/Column/Text helpers or Tailwind classes', () => {
        expect(read('src/index.tsx')).toContain("import './css/theme/FlatLoading.css';");
        for (const text of [source, scene]) {
            expect(text).not.toMatch(/import \{[^}]*\b(Base|Column|Text)\b[^}]*\} from '\.\.\/\.\.\/common'/);
            expect(text).not.toMatch(/className="[^"]*\b(fixed|absolute|bg-\[|z-\[)/);
        }
        const selectors = css
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .split('}')
            .map((block) => block.split('{')[0].trim())
            .filter((selector) => selector && !selector.startsWith('@'))
            .flatMap((selector) => selector.split(',').map((part) => part.trim()));
        for (const selector of selectors) expect(selector, selector).toMatch(/^\.nitro-loading/);
    });
});
