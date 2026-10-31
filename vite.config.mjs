import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { defineConfig } from 'vite';
import sirv from 'sirv';
import { isValidJsonMode } from './scripts/json-mode.mjs';
import { creditsDigest } from './scripts/credits-digest.mjs';

const legacyRendererRoot = resolve(import.meta.dirname, '..', 'renderer');
const currentRendererRoot = resolve(import.meta.dirname, '..', 'Olympus-renderer');
// Checkouts cloned before the repository was renamed still use the lowercase
// folder, which tsconfig.json also points at. Linux is case sensitive, so the
// previous name has to stay in the lookup chain or those checkouts resolve to
// the legacy path and the config throws.
const previousRendererRoot = resolve(import.meta.dirname, '..', 'olympus-renderer');
const rendererRoot = [currentRendererRoot, previousRendererRoot, legacyRendererRoot].find(existsSync) ?? legacyRendererRoot;

// Game assets live outside the repo, in a sibling directory next to Olympus-UI.
// They are NOT placed under public/ on purpose: with ~177k files a symlink
// under public/ makes chokidar try to install a watcher on each one and the
// dev server takes minutes to start on Windows. Serving them with a
// dedicated sirv middleware (below) bypasses chokidar entirely.
const nitroFilesRoot = resolve(import.meta.dirname, '..', 'Nitro-Files');
const nitroAssetsRoot = resolve(nitroFilesRoot, 'nitro-assets');
const swfRoot = resolve(nitroFilesRoot, 'swf');

const nitroAssetsServer = () => ({
    name: 'nitro-assets-serve',
    configureServer(server)
    {
        if(existsSync(nitroAssetsRoot))
        {
            server.middlewares.use('/nitro-assets', sirv(nitroAssetsRoot, { dev: true, etag: true, maxAge: 0 }));
        }
        else
        {
            server.config.logger.warn(`[nitro-assets-serve] ${ nitroAssetsRoot } not found — /nitro-assets/* requests will 404.`);
        }

        if(existsSync(swfRoot))
        {
            server.middlewares.use('/swf', sirv(swfRoot, { dev: true, etag: true, maxAge: 0 }));
        }
        else
        {
            server.config.logger.warn(`[nitro-assets-serve] ${ swfRoot } not found — /swf/* requests will 404.`);
        }
    },
    configurePreviewServer(server)
    {
        if(existsSync(nitroAssetsRoot))
        {
            server.middlewares.use('/nitro-assets', sirv(nitroAssetsRoot, { dev: false, etag: true }));
        }
        if(existsSync(swfRoot))
        {
            server.middlewares.use('/swf', sirv(swfRoot, { dev: false, etag: true }));
        }
    }
});

if(!existsSync(rendererRoot))
{
    // Fail fast with a useful message instead of waiting for Rolldown to
    // report "Failed to resolve import @olympus/renderer" deep
    // inside the bundle pass.
    throw new Error(
        '\n  Olympus Renderer SDK not found.\n\n' +
        '  vite.config.mjs expects one of these directories to exist as a sibling of this repo:\n' +
        `    - ${ currentRendererRoot } (preferred)\n` +
        `    - ${ previousRendererRoot } (previous name)\n` +
        `    - ${ legacyRendererRoot } (legacy)\n\n` +
        '  Clone Olympus Renderer next to Olympus-UI and rerun:\n' +
        '    git clone <renderer-repo> ../olympus-renderer\n' +
        '    cd ../olympus-renderer && yarn install\n'
    );
}

const ReactCompilerConfig = {
    target: '19'
};

const resolveJsonMode = () =>
{
    const envOverride = process.env.NITRO_JSON_MODE;
    if(isValidJsonMode(envOverride)) return envOverride;

    const configFile = resolve(import.meta.dirname, '.nitro-build.json');
    if(existsSync(configFile))
    {
        try
        {
            const parsed = JSON.parse(readFileSync(configFile, 'utf8'));
            if(isValidJsonMode(parsed?.jsonMode)) return parsed.jsonMode;
        }
        catch {}
    }

    return 'auto';
};

const nitroJsonMode = resolveJsonMode();
const nitroSingleBundle = process.env.NITRO_SINGLE_BUNDLE === '1';
process.stdout.write(`[vite] __NITRO_JSON_MODE__ = ${ nitroJsonMode }\n`);
process.stdout.write(`[vite] NITRO_SINGLE_BUNDLE = ${ nitroSingleBundle ? '1' : '0' }\n`);

export default defineConfig({
    base: process.env.VITE_BASE || './',
    plugins: [
        react({
            babel: {
                plugins: [
                    [ 'babel-plugin-react-compiler', ReactCompilerConfig ]
                ]
            }
        }),
        nitroAssetsServer()
    ],
    define: {
        __NITRO_JSON_MODE__: JSON.stringify(nitroJsonMode),
        __OLYMPUS_CREDITS_DIGEST__: JSON.stringify(creditsDigest())
    },
    server: {
        fs: {
            allow: [
                resolve(import.meta.dirname),
                rendererRoot,
            ]
        },
        proxy: {
            '/api': {
                target: process.env.AUTH_PROXY_TARGET || 'http://localhost:2096',
                changeOrigin: true,
            }
        }
    },
    resolve: {
        tsconfigPaths: true,
        alias: {
            '@': resolve(import.meta.dirname, 'src'),
            '~': resolve(import.meta.dirname, 'node_modules'),
            // Force the umbrella to the source index.ts. Without this,
            // node-module resolution (via the symlink at
            // node_modules/@olympus/renderer -> ../olympus-renderer)
            // can land on the stale `dist/index.js` when one exists in
            // the renderer working tree — leaving the bundle with
            // pre-snapshot-pattern stubs and producing runtime errors
            // like "TypeError: (intermediate value)() is undefined"
            // when newer code calls getUserDataSnapshot() / .subscribe()
            // / NitroEventType.SESSION_DATA_UPDATED etc.
            '@olympus/renderer': resolve(rendererRoot, 'index.ts'),
            '@olympus/api': resolve(rendererRoot, 'packages/api/src/index.ts'),
            '@olympus/assets': resolve(rendererRoot, 'packages/assets/src/index.ts'),
            '@olympus/avatar': resolve(rendererRoot, 'packages/avatar/src/index.ts'),
            '@olympus/camera': resolve(rendererRoot, 'packages/camera/src/index.ts'),
            '@olympus/communication': resolve(rendererRoot, 'packages/communication/src/index.ts'),
            '@olympus/configuration': resolve(rendererRoot, 'packages/configuration/src/index.ts'),
            '@olympus/events': resolve(rendererRoot, 'packages/events/src/index.ts'),
            '@olympus/localization': resolve(rendererRoot, 'packages/localization/src/index.ts'),
            '@olympus/room': resolve(rendererRoot, 'packages/room/src/index.ts'),
            '@olympus/session': resolve(rendererRoot, 'packages/session/src/index.ts'),
            '@olympus/sound': resolve(rendererRoot, 'packages/sound/src/index.ts'),
            '@olympus/utils/src': resolve(rendererRoot, 'packages/utils/src'),
            '@olympus/utils': resolve(rendererRoot, 'packages/utils/src/index.ts'),
            // Keep Pixi's exported registration entry ahead of the broad
            // package-directory alias, which would otherwise swallow this
            // subpath and resolve it to a directory that does not exist.
            'pixi.js/advanced-blend-modes': resolve(rendererRoot, 'node_modules/pixi.js/lib/advanced-blend-modes/init.mjs'),
            'pixi.js': resolve(rendererRoot, 'node_modules/pixi.js'),
            'pixi-filters': resolve(rendererRoot, 'node_modules/pixi-filters'),
            'howler': resolve(rendererRoot, 'node_modules/howler'),
        }
    },
    build: {
        // The loading scene is also prerendered into index.html
        // (scripts/prerender-loading.mjs) from the manifest, so its images must
        // exist as files whatever their size: an inlined data URL would be
        // duplicated in the page and missing from the manifest.
        assetsInlineLimit: (file) => (/[\\/]images[\\/]loading[\\/]/.test(file) ? false : undefined),
        chunkSizeWarningLimit: 200000,
        manifest: true,
        rollupOptions: {
            checks: {
                pluginTimings: false
            },
            output: nitroSingleBundle ? {
                assetFileNames: 'src/assets/[name]-[hash].[ext]',
                entryFileNames: 'assets/app.js',
                inlineDynamicImports: true
            } : {
                assetFileNames: 'src/assets/[name]-[hash].[ext]',
                // Granular chunking: split the monolithic vendor / nitro-renderer
                // bundles into smaller chunks so the browser can fetch them in
                // parallel and CF can cache each independently. Splits chosen
                // by size impact (pixi ~600KB, react ~150KB, framer-motion ~100KB,
                // jodit ~250KB lazy-loaded only by admin news, etc.).
                manualChunks: id =>
                {
                    // Vendor checks first — pixi.js/howler are aliased to
                    // ../olympus-renderer/node_modules so they match
                    // `olympus-renderer` too. Without this priority, they end
                    // up bundled into nitro-renderer instead of getting their
                    // own chunks (pixi alone is ~600KB). Use `/pixi.js/` to
                    // avoid matching path fragments like `assets/pixi.js/`.
                    const norm = id.replace(/\\/g, '/');
                    if(norm.includes('pixi.js') || norm.includes('pixi-filters')) return 'vendor-pixi';
                    if(norm.includes('howler')) return 'vendor-audio';
                    if(norm.includes('@emoji-mart')) return 'vendor-emoji';
                    if(norm.includes('jodit') || norm.includes('@react-page')) return 'vendor-editor';

                    if(id.includes('Olympus-renderer') || id.includes(`${ rendererRoot }`))
                    {
                        // Heaviest renderer packages get their own chunks so
                        // pages that don't touch them (login flow, very early
                        // boot) don't have to pay for them upfront.
                        if(id.includes('/packages/avatar/')) return 'olympus-renderer-avatar';
                        if(id.includes('/packages/communication/')) return 'olympus-renderer-comm';
                        if(id.includes('/packages/room/')) return 'olympus-renderer-room';
                        if(id.includes('/packages/assets/')) return 'olympus-renderer-assets';
                        return 'olympus-renderer';
                    }

                    if(id.includes('node_modules'))
                    {
                        if(id.includes('@olympus/renderer') || id.includes('renderer3')) return 'olympus-renderer';
                        if(id.match(/\/react(-dom)?\/|\/scheduler\//) || id.includes('react-error-boundary')) return 'vendor-react';
                        if(id.includes('framer-motion')) return 'vendor-motion';
                        if(id.includes('@tanstack')) return 'vendor-query';
                        if(id.includes('zustand')) return 'vendor-state';
                        if(id.includes('react-icons')) return 'vendor-icons';
                        if(id.includes('strip-json-comments')) return 'vendor-jsonc';
                        return 'vendor';
                    }
                }
            }
        }
    }
});
