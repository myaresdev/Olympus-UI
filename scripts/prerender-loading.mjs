import { readFileSync } from 'fs';
import { posix } from 'path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Renders the static loading scene (src/components/loading/LoadingScene.tsx)
// to HTML for the shipped index.html, so the page shows the finished screen
// from its first paint instead of a bare gradient while the bundle downloads.
// The scene is loaded through Vite itself: same JSX pipeline as the client,
// asset imports come back as /src/assets/... dev URLs and the manifest turns
// them into the hashed files the client build emitted.

const sceneModule = '/src/components/loading/LoadingScene.tsx';
const loadingCss = 'src/css/theme/FlatLoading.css';
const themeCss = 'src/css/theme/FlatTheme.css';
const revealCapMs = 2000;

const resolveAsset = (manifest, key) =>
{
    const file = manifest[key]?.file;

    if(!file) throw new Error(`prerender: ${ key } is not in the Vite manifest (inlined? see assetsInlineLimit in vite.config.mjs)`);

    return file;
};

const compactCss = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();

export const renderLoadingFirstPaint = async manifest =>
{
    const server = await createServer({
        configFile: 'vite.config.mjs',
        appType: 'custom',
        logLevel: 'error',
        server: { middlewareMode: true, hmr: false, watch: null }
    });

    try
    {
        const { LoadingScene, LoadingLogo } = await server.ssrLoadModule(sceneModule);
        const markup = renderToStaticMarkup(createElement('div', { className: 'nitro-loading' }, createElement(LoadingScene), createElement(LoadingLogo)))
            // React 19 hoists a <link rel="preload" href> per <img>; rewrite both or the hints 404.
            .replace(/ (src|href)="\/(src\/assets\/[^"]+)"/g, (_, attr, key) => ` ${ attr }="${ resolveAsset(manifest, key) }"`);

        if(/ (src|href)="(\/|data:)/.test(markup)) throw new Error('prerender: an asset URL was not resolved through the manifest');

        // The client CSS ships encrypted, so the rules the scene needs go in clear:
        // the theme tokens the bar and logo read, then the loading sheet with its
        // url() rewritten to the hashed file.
        const tokens = readFileSync(themeCss, 'utf8').match(/(^|\n):root\s*\{[^}]*\}/)?.[0];

        if(!tokens) throw new Error(`prerender: ${ themeCss } has no :root block`);

        const cssImages = [];
        const sheet = readFileSync(loadingCss, 'utf8').replace(/url\("([^"]+)"\)/g, (_, relative) =>
        {
            const file = resolveAsset(manifest, posix.normalize(posix.join(posix.dirname(loadingCss), relative)));
            cssImages.push(file);

            return `url("${ file }")`;
        });

        // The images still arrive one by one, and a scene that fills in layer by
        // layer reads as a page loading. Keep every layer invisible until they have
        // all decoded (the <img> tags plus the CSS backgrounds), then show them
        // together; the cap covers a slow first visit.
        const reveal = compactCss(`
            html:not(.loading-ready) #root .nitro-loading > * { opacity: 0; }
            #root .nitro-loading > * { transition: opacity .18s; }
        `);
        const script = `(function(){var html=document.documentElement,shown=false,show=function(){if(!shown){shown=true;html.classList.add('loading-ready')}},images=[].slice.call(document.querySelectorAll('#root img'));${ JSON.stringify(cssImages) }.forEach(function(src){var img=new Image();img.src=src;images.push(img)});Promise.all(images.map(function(img){return img.decode().catch(function(){})})).then(show);setTimeout(show,${ revealCapMs })})()`;

        return { style: compactCss(tokens + '\n' + sheet) + reveal, markup, script };
    }
    finally
    {
        await server.close();
    }
};
