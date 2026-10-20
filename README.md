# Olympus-UI

Olympus-UI is a fork of [Nitro React](https://github.com/billsonnn/nitro-react) and its companion [Nitro Renderer](https://github.com/billsonnn/nitro-renderer) and is completely independently developed and has no further ties to Billsonnn / Nitro.

Repository: <https://github.com/myaresdev/Olympus-UI> · Renderer: [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer) · Lato server: [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) (Arcturus Morningstar 3.5.5)

---

## 🇮🇹 Panoramica

Olympus-UI è un client HTML5 per Habbo retro derivato da Nitro React (via Octane). Il rendering di stanze e avatar è delegato a [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer); la parte server è in [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) per Arcturus Morningstar 3.5.5. Questa sezione elenca le differenze rispetto a Nitro React; la documentazione di installazione ereditata da Nitro è in fondo al file.

### Rendering

- Risoluzione del canvas configurabile: `renderer.resolution` (`device` default, `ceil`, `floor`, numero fisso). `renderer.scaleMode` (`nearest` default, `linear`, `auto`) decide l'ingrandimento delle texture.
- Immagini generate dal renderer (teste, anteprime, spritesheet) a `ceil(dpr)`, risoluzione intera: il CSS le scala con `image-rendering: pixelated` senza interpolazione.
- Infostand, palco dell'editor look, dock, menu radiale, logo del catalogo e teste nel telefono disegnati a multipli interi di pixel.
- Anteprima furni nel catalogo al device pixel ratio reale.
- Motivazione: con zoom di sistema 125-150 % Nitro disegnava il canvas a 2× e lasciava al browser il downscale; le icone pixel-art venivano ingrandite con `pixelated` e poi ridotte con interpolazione.

### Prestazioni

- Profilato con `stack/tools/nitro-perf-hud.js`: collo di bottiglia sulla GPU, non sul JavaScript. Da qui la riscrittura di gran parte della pipeline di rendering e della gestione delle impostazioni in [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer): risoluzione, `scaleMode` e back buffer non sono più costanti compilate ma valori letti da `renderer-config.json` all'avvio e applicati a runtime.
- `renderer.resolution: device` (default): canvas 1:1 con lo schermo, un solo ricampionamento invece del blit nearest 2× che il browser riduceva.
- `renderer.scaleMode` applicato a ogni texture al momento del bind (`GlTextureSystem` patchato nel renderer); `auto` sceglie `nearest` a risoluzione intera e `linear` altrimenti. Al cambio di device pixel ratio il renderer ricalcola e forza un `resize`.
- `renderer.useBackBuffer` (default `true`) passato al renderer PixiJS; `ui.effects.blur: false` disattiva tutti i `backdrop-filter` del tema; `system.fps.max` (default 24) limita il ticker.
- Renderer WebGL creato con `roundPixels` e avviato in parallelo al caricamento della configurazione (warmup), prima della schermata di login.
- Immagini del catalogo servite da un asset server dedicato: caricamento pagina ~100 ms (prima 0,5-1 s).
- Nessun rebuild richiesto per nessuno di questi parametri.

### Tema

- Skin unica `ui-flat` basata su variabili CSS (`--ui-pane`, `--ui-pill-*`, `--ui-glass`, …), applicata a tutte le finestre: inventario, navigatore, catalogo, editor look, gruppi e forum, traguardi, impostazioni utente e stanza, mod tools, wired, effetti, oggetti in mano, hotel view, Battle Pass e finestre minori.
- `Button` comune come pill piatta, varianti `accent` e `danger`. Rimosse le skin lucide di wired, slider, selettore colore e alert.
- Tema Chiaro / Scuro / Personalizzato selezionabile dalla chat bar, transizione animata. Scelta persistita in `localStorage`.

### Touch e mobile

- Finestre ridimensionate per entrare nella viewport, misurate alla dimensione dichiarata dal CSS e non a quella di apertura. Finestre a dimensione viewport in fullscreen con controlli a misura di dito.
- Chat bar sopra la tastiera virtuale: `--keyboard-inset` dalla VirtualKeyboard API, con correzione di 49 px per Android Chrome in fullscreen.
- `touchend` → `mouseup` + `click` (prima solo `click`): la camera della stanza resta dove finisce il drag.
- `touchstart` → `mousemove` + `mousedown`: il cursore della casella si posiziona sulla tile toccata. Durante «Sposta» o il piazzamento dall'inventario il primo tap mostra l'anteprima, il secondo sulla stessa casella conferma; il drag sposta il fantasma senza confermare.
- Rimosso dal renderer `TileCursorLogic.isMobileTouchDevice()` (upstream), che nascondeva il cursore su ogni dispositivo touch.
- Fullscreen richiesto al primo tocco utile; telefono trascinabile.
- Menu a scorrimento dal basso al posto della barra Nitro: tab Navigatore, Social, Menzioni, Gestione avatar e card profilo. Chiusura solo con drag verticale; layout a due colonne in landscape.
- Tap su un avatar: scheda contatto con azioni principali a disco e secondarie in lista; Modera a disco, Muto e Ban in rosso.
- Profilo, traguardi e finestre simili a tutto schermo su touch; infostand sopra la chat.

### Correzioni

- Inventario aperto solo all'avvio effettivo dello scambio; «Annulla» interrompe lo scambio senza chiudere la finestra.
- Notifica «amico online»: Arcturus invia due aggiornamenti a pochi ms di distanza, il secondo veniva scartato.
- Logout dal purse → schermata «sessione scaduta» senza reload.
- Catalogo: «Acquista» bloccato su «Acquistato» per 1,5 s (anti doppio acquisto), conferma sempre sopra la finestra, alert valuta senza `%currencyname%`, acquisto funzionante anche senza il campo `haveOffer` di Polaris.
- Catalogo: chiavi React duplicate sulle pagine disabilitate mescolavano le sezioni tra le tab.
- Avatar degli amici offline (bug emulatore, corretto nel plugin).
- «Impostazioni stanza» non collassa a 200 px sugli schermi bassi; purse non esce dallo schermo a destra.
- URL della scena hotel view con `&amp;` decodificati.
- Editor look: layer elencati nell'ordine dello stack, frecce coerenti.
- Wall item invisibili con Arcturus: il parser leggeva sette interi extra inviati solo da Polaris (corretto nel renderer).
- Finestra del telefono responsive anche se aperta da un amico o dal launcher.
- Menu avatar e bolla del nome ancorati alla testa; hover non resta attivo.

### Avvio

- Pagina di caricamento prerenderizzata in `#root` a build time: primo paint prima del download del bundle.
- Corretti gli `href` di preload nel prerender; scambio `sso-token` saltato con endpoint vuoto; annunci caricati lazy.
- `system.log.console` (default `false`) controlla tutta la diagnostica in console.
- React 19.3; alias `@olympus/*` sui sorgenti del renderer; mock del renderer per Vitest; tipi condivisi con il renderer.

### Funzionalità aggiunte

**Profilo e identità**
- Infostand utente come scheda profilo: palco con faro, nome e punteggio, motto, otto distintivi (4×2), gruppi con badge del gruppo preferito aggiornato in tempo reale.
- Decorazione dell'infostand (sfondo, pedana, overlay, card, bordo) salvata sul server, pacchetto 1031.
- Nick icon: acquisto, attivazione, ordinamento; ritrasmesse dal server con la stanza.
- Blocco utenti con overlay sull'avatar, profilo nascosto, stato online e livello dal server, quarta opzione di privacy, preferenze chat e indicatore online salvati sul server.
- Filtro parole personale con mascheramento dei messaggi in arrivo.
- Collegamento Discord via OAuth2: popup, ritorno su `discord-callback.html`, codice inviato all'emulatore via pacchetto. Server dell'hotel in `ui-config.json` (`discord.servers`).
- Impostazioni utente in una finestra unica aperta dall'ingranaggio del purse.

**Social**
- Cassetto amici: sfera con contatori (verde online, rosso richieste/non letti), tab In stanza (nome stanza da pacchetto 4910), In giro, Online, Tutti (ricerca hotel), Richieste. Azioni per riga: messaggio, segui, invita.
- Menzioni `@nome`: notifica, elenco, segna come letto, elimina, preferenze.
- Telefono unico con launcher, Habbzapp (chat privata con spunte di lettura, «sta scrivendo», ricerca, drag) e camera con rullino. Foto e miniature salvate su file dal plugin (Arcturus 3.5.5 le inoltra a un camera server esterno non più esistente).
- Bolla «amico online» e card evento stanza nel nuovo stile.

**Chat**
- Chat bar: modalità Parla / Sussurra / Grida come pill (il sussurro mostra la testa del destinatario), selettore stile bolla con sprite originali, tasto tema, popover Comandi (dal plugin) e Menzioni.
- Tasto «+»: messaggi vocali e GIF (Klipy), gestiti dal plugin con whitelist host.
- Sotto 640 px: modalità a icone, campo di testo a tutta larghezza.
- Schermata con il motivo della disconnessione (ban, kick, doppia sessione, …).

**Stanza**
- Menu ad arco intorno all'avatar (azioni in corona, descrizione sotto); stesso schema per altri avatar e pet (sella, monta, grattino, addestramento, prendi).
- Pannello strumenti stanza (zoom, impostazioni, cronologia, link) a scomparsa, ancorato a metà altezza.
- Info stanza, foto stanza e impostazioni stanza in flat; impostazioni e lista bannati accessibili ai rank abilitati.
- Builders Tool a sette tab: Sposta (posizione/rotazione con pad), Altezza, Opacità, Misura (25-300 %), Casella (offset), Colore (tinta), Avatar (altezza di cammino). Stili salvati per item dal plugin e ritrasmessi; ambito «Tutta la stanza».
- Wired Tools (impostazioni wired, monitor runtime, variabili utente, inspect, move) riservati al rank `olympus.wired.rank_name` (default `Founder`).
- Mod Tools flat e responsive (undici finestre); tasti staff funzionanti anche senza la mappa permessi, che Arcturus 3.5.5 non invia.
- Coda stanza con stato, stanze ufficiali nel navigatore, rimuovi sfondo / pittura, underpass, floorplan 2D/3D, velocità camera, elimina furni dall'inventario (il pacchetto del cestino non aveva handler su Arcturus).
- Navigatore: sidebar Esplora / Le mie / categorie / ricerche salvate, tab a pill, risultati a tile, creatore stanza flat con layout a dimensione nativa.

**Inventario, catalogo, marketplace**
- Inventario a due pannelli (griglia + anteprima 2×), tab distintivi, otto distintivi indossabili (`user.badges.max.slots`), filtri, guardaroba senza limite di slot (il plugin sostituisce il pacchetto 800).
- Catalogo: sidebar e ricerca nello stile del navigatore, tile uniformi nelle tre densità, ricerca senza prezzi, anteprima offerta nitida, header e tab tappabili, colonna singola in portrait.
- Hot look nel catalogo abbigliamento (tabella `olympus_hot_looks`).
- Marketplace: quantità nella vendita, Ritira tutto, Ritira scadute.
- Conferma estensione HC; regalo HC disattivabile (`hc.gifts.enabled`).

**Progressione e classifiche**
- Battle Pass al posto di «Guadagni»: stagioni, tier con premi, progresso, riscatto; traccia scorrevole su telefono.
- Traguardi in flat con immagini delle categorie, conteggi e barre.
- Classifica Distintivi: otto classifiche, rarità `common → unique` dal numero di possessori con soglie configurabili, posizione del giocatore evidenziata. Pacchetto 9370, nessuna API web.
- Badge display con proprietari e rarità; valori rari dal plugin.

**Hotel view**
- Landing modificabile dal client (rank Founder): scena di sfondo, cinque slot di contenuto, Hall of Fame spostabile, votazioni con reset, obiettivo di comunità (metrica, target, scadenza, premio) con progresso calcolato dal server.
- Nome hotel da `ui-config.json` (`hotel.name`); finestra `:olympus` / `:about` / `:info` con versione e crediti; pagina di caricamento con logo e sfondo configurabili.

**Controlli del client**
- Ricarica, fullscreen e utenti online come pill in alto a sinistra, disegnate dal client. Nessun markup richiesto al CMS intorno all'iframe.

### Architettura

- La UI comunica solo con l'emulatore e con l'asset server. Chiamate HTTP (`login.*`, `account.*`, emustats, `nitro-sec/bootstrap`) su `api.url` (plugin Arcturus); asset da `asset.url`; gioco su WebSocket `socket.url`. Nessuna API lato CMS.
- `housekeeping.externalUrl` è l'unico riferimento al CMS, un semplice link; se vuoto il bottone non compare.
- Ticket di accesso come in Nitro: `?sso=` nell'URL, `NitroConfig['sso.ticket']` o schermata di login integrata (`login.screen.enabled`). `dist/` è servibile da AtomCMS, da altri CMS o da un webserver statico.
- Funzioni server nel plugin per Arcturus Morningstar 3.5.5, WebSocket incluso (`NitroWebsockets` non necessario). Senza plugin il client si comporta come Nitro e le finestre aggiuntive restano vuote. Header dei pacchetti custom dichiarati in `OlympusMessages` (renderer) e nel plugin: vanno mantenuti allineati.
- `@olympus/renderer` risolto dagli alias Vite/Vitest/tsconfig sui sorgenti di `../olympus-renderer`; il renderer non viene pubblicato.
- Configurazione: `renderer-config.json` (URL, risoluzione, blur, log), `ui-config.json` (nome hotel, Discord, slot distintivi, regali HC), `client-mode.json`. JSON o JSONC.
- Rebrand Octane → Olympus-UI (banner, prefissi log, nomi chunk, CI); URL repo su `myaresdev`; stringhe italiane per le nuove finestre; `:nitro` e `:billsonnn` sostituiti da `:olympus`; `CHANGELOG.md` con la modernizzazione React 19 ereditata da Octane.

---

## 🇬🇧 Overview

Olympus-UI is an HTML5 client for Habbo retros derived from Nitro React (via Octane). Room and avatar rendering is delegated to [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer); the server side is [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) for Arcturus Morningstar 3.5.5. This section lists the differences from Nitro React; the installation docs inherited from Nitro are at the bottom of the file.

### Rendering

- Configurable canvas resolution: `renderer.resolution` (`device` default, `ceil`, `floor`, fixed number). `renderer.scaleMode` (`nearest` default, `linear`, `auto`) sets texture upscaling.
- Renderer-generated images (heads, previews, spritesheets) at `ceil(dpr)`, integer resolution: CSS scales them with `image-rendering: pixelated`, no interpolation.
- Infostand, look editor stage, dock, radial menu, catalog logo and phone heads drawn at integer pixel multiples.
- Catalog furni preview at the real device pixel ratio.
- Rationale: at 125-150 % system zoom Nitro drew the canvas at 2× and left the downscale to the browser; pixel-art icons were upscaled with `pixelated` then downscaled with interpolation.

### Performance

- Profiled with `stack/tools/nitro-perf-hud.js`: GPU-bound, not JavaScript-bound. Hence the rewrite of most of the rendering pipeline and of settings handling in [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer): resolution, `scaleMode` and back buffer are no longer compiled-in constants but values read from `renderer-config.json` at startup and applied at runtime.
- `renderer.resolution: device` (default): canvas 1:1 with the screen, a single resample instead of a nearest 2× blit the browser then shrank.
- `renderer.scaleMode` applied to every texture at bind time (patched `GlTextureSystem` in the renderer); `auto` picks `nearest` at integer resolution and `linear` otherwise. On device pixel ratio changes the renderer recomputes and forces a `resize`.
- `renderer.useBackBuffer` (default `true`) passed to the PixiJS renderer; `ui.effects.blur: false` disables every `backdrop-filter` in the theme; `system.fps.max` (default 24) caps the ticker.
- WebGL renderer created with `roundPixels` and started in parallel with configuration loading (warmup), before the login screen.
- Catalog images served by a dedicated asset server: page load ~100 ms (was 0.5-1 s).
- None of these settings requires a rebuild.

### Theme

- Single `ui-flat` skin based on CSS variables (`--ui-pane`, `--ui-pill-*`, `--ui-glass`, …), applied to every window: inventory, navigator, catalog, look editor, groups and forum, achievements, user and room settings, mod tools, wired, effects, hand items, hotel view, Battle Pass and minor windows.
- Shared `Button` as a flat pill, `accent` and `danger` variants. Glossy skins on wired, sliders, colour picker and alerts removed.
- Light / Dark / Custom theme selectable from the chat bar, animated transition. Choice persisted in `localStorage`.

### Touch and mobile

- Windows resized to fit the viewport, measured at their CSS-declared size rather than their opening size. Viewport-sized windows go fullscreen with finger-sized controls.
- Chat bar above the virtual keyboard: `--keyboard-inset` from the VirtualKeyboard API, with a 49 px correction for Android Chrome in fullscreen.
- `touchend` → `mouseup` + `click` (was `click` only): the room camera stays where the drag ends.
- `touchstart` → `mousemove` + `mousedown`: the tile cursor lands on the tapped tile. While moving or placing from the inventory, the first tap shows the preview and a second tap on the same tile confirms; dragging moves the ghost without confirming.
- Removed `TileCursorLogic.isMobileTouchDevice()` (upstream) from the renderer, which hid the cursor on every touch device.
- Fullscreen requested on the first useful tap; draggable phone.
- Bottom sheet menu replacing the Nitro bar: Navigator, Social, Mentions, Avatar tabs plus a profile card. Closes only on a vertical drag; two-column layout in landscape.
- Tap on an avatar: contact card with main actions as discs and secondary ones in a list; Moderate as a disc, Mute and Ban in red.
- Profile, achievements and similar windows fullscreen on touch; infostand above the chat.

### Fixes

- Inventory opened only when a trade actually starts; "Cancel" aborts the trade without closing the window.
- "Friend online" notification: Arcturus sends two updates a few ms apart, the second one was dropped.
- Purse logout → "session expired" screen without reload.
- Catalog: "Buy" locked on "Bought" for 1.5 s (double-purchase guard), confirmation always above the window, currency alert without `%currencyname%`, purchase working without Polaris' `haveOffer` field.
- Catalog: duplicate React keys on disabled pages mixed sections across tabs.
- Offline friends' avatars (emulator bug, fixed in the plugin).
- "Room settings" no longer collapses to 200 px on short screens; purse stays inside the viewport.
- Hotel view scene URLs with `&amp;` decoded.
- Look editor: layers listed in stack order, arrows consistent.
- Wall items invisible with Arcturus: the parser read seven extra ints sent only by Polaris (fixed in the renderer).
- Phone window responsive when opened from a friend or the launcher.
- Avatar menu and name bubble anchored to the head; hover state no longer sticks.

### Startup

- Loading page prerendered into `#root` at build time: first paint before the bundle download.
- Fixed preload `href`s in the prerender; `sso-token` exchange skipped with an empty endpoint; lazy-loaded announcements.
- `system.log.console` (default `false`) gates all console diagnostics.
- React 19.3; `@olympus/*` aliases on the renderer sources; renderer mock for Vitest; types shared with the renderer.

### Added features

**Profile and identity**
- User infostand as a profile card: stage with spotlight, name and score, motto, eight badges (4×2), groups with the favourite group badge updated live.
- Infostand decoration (background, platform, overlay, card, border) saved server-side, packet 1031.
- Nick icons: purchase, enable, ordering; rebroadcast by the server with the room.
- User blocking with avatar overlay, hidden profile, online status and level from the server, fourth privacy option, chat preferences and online indicator stored server-side.
- Personal word filter masking incoming messages.
- Discord linking via OAuth2: popup, return on `discord-callback.html`, code sent to the emulator in a packet. Hotel servers in `ui-config.json` (`discord.servers`).
- User settings in a single window opened from the purse gear.

**Social**
- Friends drawer: sphere with counters (green online, red requests/unread), tabs In room (room name from packet 4910), Around, Online, All (hotel search), Requests. Row actions: message, follow, invite.
- `@name` mentions: notification, list, mark read, delete, preferences.
- Single phone with launcher, Habbzapp (private chat with read ticks, "typing", search, drag) and camera with roll. Photos and thumbnails saved to disk by the plugin (Arcturus 3.5.5 forwards them to a defunct external camera server).
- "Friend online" bubble and room event card in the new style.

**Chat**
- Chat bar: Talk / Whisper / Shout modes as pills (whisper shows the recipient's head), bubble style picker with original sprites, theme button, Commands popover (from the plugin) and Mentions.
- "+" button: voice messages and GIFs (Klipy), handled by the plugin with a host whitelist.
- Under 640 px: icon modes, full-width text field.
- Disconnect reason screen (ban, kick, double session, …).

**Room**
- Arc menu around the avatar (actions in a crown, description below); same layout for other avatars and pets (saddle, ride, scratch, train, pick up).
- Collapsible room tools panel (zoom, settings, history, link) anchored at mid-height.
- Room info, room photo and room settings in flat; settings and ban list reachable by enabled ranks.
- Builders Tool with seven tabs: Move (position/rotation with d-pad), Height, Opacity, Size (25-300 %), Tile (offset), Colour (tint), Avatar (walking height). Styles saved per item by the plugin and rebroadcast; "Whole room" scope.
- Wired Tools (wired settings, runtime monitor, user variables, inspect, move) restricted to the `olympus.wired.rank_name` rank (default `Founder`).
- Flat, responsive Mod Tools (eleven windows); staff buttons working without the permission map, which Arcturus 3.5.5 does not send.
- Room queue with status, official rooms in the navigator, remove background / paint, underpass, 2D/3D floorplan, camera speed, delete furni from inventory (the bin packet had no handler on Arcturus).
- Navigator: Explore / Mine / categories / saved searches sidebar, pill tabs, tiled results, flat room creator with native-size layouts.

**Inventory, catalog, marketplace**
- Two-pane inventory (grid + 2× preview), badge tab, eight wearable badges (`user.badges.max.slots`), filters, unlimited wardrobe slots (the plugin replaces packet 800).
- Catalog: navigator-style sidebar and search, uniform tiles across the three densities, price-less search, sharp offer preview, tappable header and tabs, single column in portrait.
- Hot looks in the clothing catalog (`olympus_hot_looks` table).
- Marketplace: quantity on sale, Withdraw all, Withdraw expired.
- HC extension confirmation; HC gift can be disabled (`hc.gifts.enabled`).

**Progression and leaderboards**
- Battle Pass replacing "Earnings": seasons, tiers with rewards, progress, claim; scrollable track on phones.
- Flat achievements with category images, counts and bars.
- Badge Leaderboard: eight boards, `common → unique` rarity from owner count with configurable thresholds, player position highlighted. Packet 9370, no web API.
- Badge display with owners and rarity; rare values from the plugin.

**Hotel view**
- Landing editable from the client (Founder rank): background scene, five content slots, movable Hall of Fame, polls with reset, community goal (metric, target, deadline, reward) with server-computed progress.
- Hotel name from `ui-config.json` (`hotel.name`); `:olympus` / `:about` / `:info` window with version and credits; loading page with configurable logo and background.

**Client controls**
- Reload, fullscreen and users online as top-left pills drawn by the client. No CMS markup required around the iframe.

### Architecture

- The UI talks only to the emulator and the asset server. HTTP calls (`login.*`, `account.*`, emustats, `nitro-sec/bootstrap`) go to `api.url` (Arcturus plugin); assets from `asset.url`; game over the `socket.url` WebSocket. No CMS-side API.
- `housekeeping.externalUrl` is the only CMS reference, a plain link; empty = button hidden.
- Login ticket as in Nitro: `?sso=` in the URL, `NitroConfig['sso.ticket']` or the built-in login screen (`login.screen.enabled`). `dist/` can be served by AtomCMS, any other CMS or a static webserver.
- Server features in the plugin for Arcturus Morningstar 3.5.5, WebSocket included (`NitroWebsockets` not required). Without the plugin the client behaves like Nitro and the extra windows stay empty. Custom packet headers declared in `OlympusMessages` (renderer) and in the plugin: keep them in sync.
- `@olympus/renderer` resolved by the Vite/Vitest/tsconfig aliases to the `../olympus-renderer` sources; the renderer is not published.
- Configuration: `renderer-config.json` (URLs, resolution, blur, logging), `ui-config.json` (hotel name, Discord, badge slots, HC gifts), `client-mode.json`. JSON or JSONC.
- Octane → Olympus-UI rebrand (banner, log prefixes, chunk names, CI); repo URLs on `myaresdev`; Italian strings for the new windows; `:nitro` and `:billsonnn` replaced by `:olympus`; `CHANGELOG.md` covering the React 19 modernisation inherited from Octane.

---

## Prerequisites

-   [Git](https://git-scm.com/)
-   [NodeJS](https://nodejs.org/) >= 18
    - If using NodeJS < 18 remove `--openssl-legacy-provider` from the package.json scripts
-   [Yarn](https://yarnpkg.com/) `npm i yarn -g`

## Quick install (recommended)

The repository ships a cross-platform installer that performs the full setup
in one go: prerequisites check, renderer clone & link, dependency install,
config copy, JSON parsing mode selection, URL prompt with validation, and the
production build.

After cloning Olympus-UI, from its root run:

```
# Windows
install.bat

# Linux / macOS
./install.sh
```

Both wrappers just exec `node install.mjs`, so you can also invoke it directly:

```
node install.mjs
```

The installer walks through these steps:

```
[1/9] Check prerequisites (node >= 18, yarn, git)
[2/9] Clone olympus-renderer
[3/9] Setup renderer (yarn install + yarn link)
[4/9] Setup client (yarn install + yarn link "@olympus/renderer")
[5/9] Copy public/configuration/*.example -> *.json
[6/9] Choose JSON parsing mode (jsonc recommended) -> writes .nitro-build.json
[7/9] Configure URLs (interactive, validated)
[8/9] Build (yarn build)
[9/9] Summary
```

### Headless / CI runs

Every step can be driven from flags so the installer can be used in pipelines:

```
node install.mjs --non-interactive \
    --json-mode=jsonc \
    --socket-url=wss://example.com/ws \
    --api-url=https://example.com \
    --asset-url=https://example.com/nitro-assets/ \
    --image-library-url=https://example.com/c_images \
    --hof-furni-url=https://example.com/hof_furni \
    --camera-url=https://example.com/camera \
    --thumbnails-url=https://example.com/thumbnails \
    --habbopages-url=/habbopages \
    --api-base-url=https://example.com \
    --plain-config-base-url=https://example.com/configuration \
    --plain-gamedata-base-url=https://example.com/gamedata \
    --skip-link
```

Useful workflow flags:

-   `--non-interactive` / `--skip-prompts` — keep example defaults unless a URL override is passed
-   `--json-mode=<jsonc\|legacy\|auto>` — pick the parser without the JSON mode prompt
-   `--skip-build`, `--skip-clone`, `--skip-link` — re-runs without redoing those steps
-   `--help` — full flag reference and per-key URL flags

`install.mjs` is idempotent: re-running it keeps any `*.json` config files
that already exist and only patches the URL keys you pass on the CLI.

## Splitting gamedata

The renderer can load gamedata files (FigureData, FurnitureData, FigureMap,
EffectMap, ProductData, HabboAvatarActions, ExternalTexts, UITexts) either as
a single legacy JSON/JSONC file or as a **directory of small files** organised
in three tiers: `core/` (vendor baseline), `custom/` (your additions / overrides),
`seasonal/` (date-bound content such as Christmas or Easter).

The split layout is much easier to maintain — you edit a small focused file
instead of a 43 MB FurnitureData.json — and lets you keep vendor and operator
content cleanly separated.

### Directory layout

```
nitro-assets/gamedata/furnidata/
  manifest.jsonc           # { "tiers": ["core", "custom", "seasonal"] }
  core/
    manifest.jsonc         # { "files": ["floor-001.jsonc", ..., "wall-001.jsonc"] }
    floor-001.jsonc
    floor-002.jsonc
    wall-001.jsonc
  custom/                  # OPTIONAL — created by you
    manifest.jsonc         # { "files": ["my-rares.jsonc"] }
    my-rares.jsonc
  seasonal/                # OPTIONAL — created by you
    manifest.jsonc
    xmas-2026.jsonc
```

Each tier is loaded in order. Within a tier, files load in the order listed in
its `manifest.jsonc`. Items in later layers override items in earlier layers
when they share the same identifier (`id`, `classname`, `name`, or the
top-level key for flat dictionaries).

### Generating the `core/` tier from a legacy file

Use the bundled CLI splitter:

```
node scripts/split-gamedata.mjs \
    --input ~/legacy-gamedata/FurnitureData.json \
    --output ~/nitro-assets/gamedata/furnidata
```

It auto-detects the gamedata type from the file's top-level keys and applies
the strategy that makes the most sense:

| Type                 | Split strategy                              |
|----------------------|---------------------------------------------|
| EffectMap            | one file per effect `type` (dance, fx, ...) |
| FigureData           | one `palettes.jsonc` + one file per setType |
| FigureMap            | chunks of `libraries` (default 500/file)    |
| FurnitureData        | floor / wall, chunks of `furnitype` (300)   |
| HabboAvatarActions   | grouped by `state` (or single file if ≤1)   |
| ProductData          | chunks of products (default 500)            |
| ExternalTexts/UITexts| grouped by key prefix (e.g. `gamecenter.*`) |

Useful flags: `--type=<name>` to force the type, `--chunk-size=N` to override
the default chunk size, `--json` to emit standard JSON instead of JSONC,
`--force` to overwrite an existing output directory. Full reference:

```
node scripts/split-gamedata.mjs --help
```

We only ship the `core/` tier with vendor baselines — `custom/` and `seasonal/`
are operator-owned: create their manifests when you need them and the loader
picks them up automatically.

### Pointing the renderer at a directory

In `public/configuration/renderer-config.json`, replace the legacy file URL
with the directory URL (note the trailing slash — that's how the loader
detects split mode):

```jsonc
{
  // single file (legacy, still supported):
  "furnidata.url": "https://example.com/nitro-assets/gamedata/FurnitureData.json",

  // directory (split mode):
  "furnidata.url": "https://example.com/nitro-assets/gamedata/furnidata/",
}
```

Both styles work; you can migrate one gamedata file at a time.

## Installation (manual)

-   First you should open terminal and navigate to the folder where you want to clone Olympus-UI and Olympus Renderer
-   Clone Olympus-UI (Expl. C:\Github\)
  -   `git clone https://github.com/myaresdev/Olympus-UI.git` <== For now switch to Dev-RendererV2
	-   `git clone https://github.com/myaresdev/Olympus-renderer.git`
	-   Install the dependencies for the renderer : cd C:\Github\olympus-renderer
    	-   `yarn install`
	-	Now we will create a Link for the Olympus Renderer : `yarn link` This will give you a link address `yarn link "@olympus/renderer"`
    -   Install the dependencies for Cool UI : cd C:\Github\olympus-ui
	-   `yarn install`
 -  -   Rename a few files
    -   Copy `public/configuration/renderer-config.example` to `public/configuration/renderer-config.json`
    -   Copy `public/configuration/ui-config.example` to `public/configuration/ui-config.json`
    -   Copy `public/configuration/client-mode.example` to `public/configuration/client-mode.json`
    -   Set your links
    -   Open `public/configuration/renderer-config.json`
        -   Update `socket.url, asset.url, image.library.url, & hof.furni.url`
    -   Open `public/configuration/ui-config.json`
        -   Update `camera.url, thumbnails.url, url.prefix, habbopages.url`
	-   `yarn build` <== the final step to build the DIST folder this is where your browser needs to point / or upload this to your /client if you do the compile on a other machine (preferd)
    -   You can override any variable by passing it to `NitroConfig` in the index.html

## JSON / JSONC configuration mode

Starting with this version of Olympus-UI, you can choose how the client parses the
configuration files (`renderer-config.json`, `ui-config.json`, `client-mode.json`,
and the gamedata JSONs served by the renderer):

-   **JSONC** (recommended) — accepts comments and trailing commas while still
    requiring double-quoted keys and strings. It is easier to maintain in `ui-config.json`
    where you may want inline notes.
-   **JSON (legacy strict)** — only valid standard JSON is accepted. Any comment
    or trailing comma will fail the load with a clear error.

### Picking a mode

The first time you run `yarn start` or `yarn build`, an interactive prompt asks
which mode to use:

```
════════════════════════════════════════════════════════════
  Olympus-UI — JSON mode configuration
════════════════════════════════════════════════════════════

  1) JSONC  (recommended)
  2) JSON   (legacy strict)
  auto      Try strict JSON first, then JSONC

Choice [1=JSONC]:
```

Your choice is stored in `.nitro-build.json` at the project root (gitignored, so
each deployment keeps its own setting). Subsequent builds reuse it silently.

### Changing the mode later

Run the prompt again at any time:

```
yarn configure
```

You can also set the mode without interaction (useful in CI / scripts):

```
# one-shot override for a single build
NITRO_JSON_MODE=legacy yarn build
NITRO_JSON_MODE=jsonc  yarn build

# write the choice persistently
echo '{"jsonMode":"legacy"}' > .nitro-build.json
```

The recognized values are `legacy`, `jsonc`, and `auto` (auto = try strict JSON
first, fall back to JSONC — equivalent to the original Render V3 behaviour).

### How it propagates

The chosen mode is injected at build time as the compile-time constant
`__NITRO_JSON_MODE__`. It is honoured by:

-   `src/bootstrap.ts` when loading `client-mode.json`
-   `@olympus/utils` → `JsonParser.ts` in Render V3, used for every config file
    and every gamedata JSON loaded by the renderer

In `legacy` mode, an invalid file produces a clear error that suggests switching
to JSONC; nothing is silently coerced.

## Usage

-   To use Olympus-UI you need `.nitro` assets generated, see [nitro-converter](https://git.krews.org/nitro/nitro-converter) for instructions
-   See [Morningstar Websockets](https://git.krews.org/nitro/ms-websockets) for instructions on configuring websockets on your server

### Development

Run Olympus-UI in development mode when you are editing the files, this way you can see the changes in your browser instantly

```
yarn start
```

### Production

To build a production version of Olympus-UI just run the following command

```
yarn build:prod
```

-   A `dist` folder will be generated, these are the files that must be uploaded to your webserver
-   Consult your CMS documentation for compatibility with Olympus-UI and how to add the production files
