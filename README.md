<p align="center">
  <a href="https://discord.gg/KfvrjXYbah"><img src="https://img.shields.io/badge/Discord-OION%20Labs-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Discord: OION Labs" height="56"></a>
  <br>
  <b><a href="https://discord.gg/KfvrjXYbah">discord.gg/KfvrjXYbah</a></b>
  <br>
  support, install guide, announcements · supporto, guida d'installazione, annunci
</p>

# Olympus-UI

Olympus-UI started as a fork of [Nitro React](https://github.com/billsonnn/nitro-react) and its companion [Nitro Renderer](https://github.com/billsonnn/nitro-renderer), by way of [Octane](https://github.com/duckietm/Octane) by DuckieTM. It has since been largely rewritten and is a separate product: this version is developed independently by MyAres / OION Labs and is not produced, maintained or endorsed by Billsonnn / Nitro or by DuckieTM / Octane. Credit for the original code bases goes to their authors.

Repository: <https://github.com/myaresdev/Olympus-UI> · Renderer: [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer) · Server side: [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) (Arcturus Morningstar 3.5.5)

---

## 🇬🇧 Overview

Olympus-UI is an HTML5 client for Habbo retros derived from Nitro React (via Octane). Room and avatar rendering is delegated to [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer); the server side is [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) for Arcturus Morningstar 3.5.5. This section lists the differences from Nitro React; the installation docs inherited from Nitro are at the bottom of the file.

### Rendering

- Configurable canvas resolution: `renderer.resolution` (`ceil`, `device`, `floor`, fixed number; `ceil` in the example configuration, `device` when the key is missing). `renderer.scaleMode` (`nearest` default, `linear`, `auto`) sets texture upscaling.
- Renderer-generated images (heads, previews, spritesheets) at `ceil(dpr)`, integer resolution: CSS scales them with `image-rendering: pixelated`, no interpolation.
- Infostand, look editor stage, dock, radial menu, catalog logo and phone heads drawn at integer pixel multiples.
- Catalog furni preview at the real device pixel ratio.
- Rationale: at 125-150 % system zoom Nitro drew the canvas at 2× and left the downscale to the browser; pixel-art icons were upscaled with `pixelated` then downscaled with interpolation.

### Performance

- Profiled with `stack/tools/nitro-perf-hud.js`: GPU-bound, not JavaScript-bound. Hence the rewrite of most of the rendering pipeline and of settings handling in [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer): resolution, `scaleMode` and back buffer are no longer compiled-in constants but values read from `renderer-config.json` at startup and applied at runtime.
- `renderer.resolution: device`: canvas 1:1 with the screen, a single resample instead of a nearest 2× blit the browser then shrank. The example configuration ships `ceil` (integer ratio: sharper pixel art, more pixels to fill at 125-150 % system zoom).
- `renderer.scaleMode` applied to every texture at bind time (patched `GlTextureSystem` in the renderer); `auto` picks `nearest` at integer resolution and `linear` otherwise. On device pixel ratio changes the renderer recomputes and forces a `resize`.
- `renderer.useBackBuffer` (default `true`) passed to the PixiJS renderer; `ui.effects.blur: false` disables every `backdrop-filter` in the theme; `system.fps.max` (60 in the example configuration, 24 when the key is missing) caps the ticker.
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
- Catalog tabs on phones: the strip scrolls instead of being cut, with an arrow on each side that has more tabs; a tap on the arrow pages the strip.
- Battle Pass on phones drawn at zoom 1 instead of scaled down.
- Hotel view on narrow screens: scene at full height, cropped at the sides; with spare height the scene rests on the bottom edge.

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
- A view that throws while rendering no longer replaces the whole client: every view mounted by `MainView` sits in its own `WidgetErrorBoundary`.
- HTML coming from the server always goes through `SanitizeHtml`; user names are rendered as text.
- Access token kept in memory and tied to its SSO ticket, cleared on logout; the remembered login stores no SSO ticket.
- External plugins loaded only from the same origin or from listed `https` hosts, with an optional integrity hash; the game frame accepts web URLs only and is sandboxed.
- No packet is sent from inside a React state updater (enforced by a test); event listeners register once per event type.
- Navigator and housekeeping searches: a reply is shown only for the query it answers.
- Catalog: a purchase refused for a short balance is closed; a targeted offer buys a valid quantity at the price shown; search prices requested in groups of 10 every 2 s; a catalog link opens the furni selected and in view.
- Trade: items unlocked when the trade ends; clearing the amount no longer offers the whole stack.
- Chat bubbles keep the order the messages arrived in.
- Room background furni: "Save" no longer sends an `undefined` field (the packet was dropped).
- Infostand figure at 2 device pixels per sprite pixel on a 100 % screen too.
- Hotel view artwork oversampled 8× in 256 px tiles at any size: a fractional upscale no longer yields pixels of uneven width.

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
- Name prefixes: flat inventory tab, purchase from the catalog or custom prefix starting from a palette colour, refusal reason shown, prefix drawn in chat bubbles.
- Look editor: sub-category icons in the wide sidebar, three rows of swatches with the hue slider at the bottom.

**Social**
- Friends drawer: sphere with counters (green online, red requests/unread), tabs In room (room name from packet 4910), Around, Online, All (hotel search), Requests. Row actions: message, follow, invite.
- `@name` mentions: notification, list, mark read, delete, preferences.
- Single phone with launcher, messenger named after the hotel (`hotel.name` + `zapp`: private chat with read ticks, "typing", search, drag) and camera with roll. Photos and thumbnails saved to disk by the plugin (Arcturus 3.5.5 forwards them to a defunct external camera server).
- "Friend online" bubble and room event card in the new style.
- Messenger conversations stored by the plugin: delivery to offline friends, send acknowledgement, delete for everyone within 2 minutes, clear a conversation on one's own side, browser notifications.
- `<hotel>gram` phone app (`hotel.name` + `gram`): feed with one post per screen, search tab with users and popular posts, photo or text posts, likes, comments, profile with follow, stories for users who published a photo in the last 24 hours.
- The dock button with the phone icon opens the launcher.

**Chat**
- Chat bar: Talk / Whisper / Shout modes as pills (whisper shows the recipient's head), bubble style picker with original sprites, theme button, Commands popover (from the plugin) and Mentions.
- "+" button: voice messages and GIFs (Klipy), handled by the plugin with a host whitelist.
- Under 640 px: icon modes, full-width text field.
- Disconnect reason screen (ban, kick, double session, …).
- Emoji and Habbicons in one popover with two pills (`habbicons.enabled`); Habbicons take the hotel name (`<hotel>icons`, command `:<hotel>icon`) and have a flat collection window.
- Commands popover: a command is suggested by any of its aliases.

**Room**
- Arc menu around the avatar (actions in a crown, description below); same layout for other avatars and pets (saddle, ride, scratch, train, pick up).
- Collapsible room tools panel (zoom, settings, history, link) anchored at mid-height.
- Room info, room photo and room settings in flat; settings and ban list reachable by enabled ranks.
- Builders Tool with seven tabs: Move (position/rotation with d-pad), Height, Opacity, Size (25-300 %), Tile (offset), Colour (tint), Avatar (walking height). Styles saved per item by the plugin and rebroadcast; "Whole room" scope.
- Wired Tools (wired settings, runtime monitor, user variables, inspect, move) restricted to the ranks holding `acc_wired_tools`.
- Flat, responsive Mod Tools (eleven windows); staff buttons working without the permission map, which Arcturus 3.5.5 does not send.
- Room queue with status, official rooms in the navigator, remove background / paint, underpass, 2D/3D floorplan, camera speed, delete furni from inventory (the bin packet had no handler on Arcturus).
- Navigator: Explore / Mine / categories / saved searches sidebar, pill tabs, tiled results, flat room creator with native-size layouts.
- Floor plan editor with tabs beside the canvas: Surfaces (opacity and tint of floor and walls, colour behind the room), Ambient (colour grade of the room, fixed or on a day cycle following the hotel clock). Tiles under a furni can be edited: the furni follows the height change, and for removed tiles the "Pick up furni" pill decides between the owner's inventory and leaving the furni in place. Orange outline on the tile of every user in the room, in 2D and 3D.
- Unpainted rooms drawn in flat colours from `room.default.floor` / `room.default.wall` (`renderer-config.json`).
- "Me" popover removed: badge creator, group forums and guide tool on the "More" page of the own-avatar arc and in the mobile sheet.

**Inventory, catalog, marketplace**
- Two-pane inventory (grid + 2× preview), badge tab, eight wearable badges (`user.badges.max.slots`), filters, unlimited wardrobe slots (the plugin replaces packet 800).
- Catalog: navigator-style sidebar and search, uniform tiles across the three densities, price-less search, sharp offer preview, tappable header and tabs, single column in portrait.
- Hot looks in the clothing catalog (`olympus_hot_looks` table).
- Marketplace: quantity on sale, Withdraw all, Withdraw expired.
- HC extension confirmation; HC gift can be disabled (`hc.gifts.enabled`).

**Progression and leaderboards**
- Battle Pass replacing "Earnings": season card, free and premium tracks (premium claimed with an active HC subscription), tasks with levels and XP (thirteen task types), reward claim. "Manage" for the ranks holding `acc_battlepass_manage`: season, rewards and tasks edited in the client; a refused save shows its reason.
- Flat achievements with category images, counts and bars.
- Badge Leaderboard: eight boards, `common → unique` rarity from owner count with configurable thresholds, player position highlighted. Packet 9370, no web API.
- Badge display with owners and rarity; rare values from the plugin.
- Staff badge manager (`:badgeslist`, `acc_badges_manage`): every badge page by page with its code, search and filters, manual rarity or back to the automatic one, upload of a PNG or GIF up to 40×40 with a staff-chosen code.

**Games**
- Flat game center window (`game.center.enabled`): SnowStorm featured with the original artwork, other games in a list. Opening it does not leave the room; the room is left when an arena takes the screen and is remembered for the return.
- SnowStorm: games left for the day, game token offers, "Play now" locked with a countdown after leaving a game, queue position, animated "How to play" pages, lobby, arena HUD, results, rematch with the same teams, weekly / all-time / friends / group leaderboards as flat cards.

**Hotel view**
- Landing editable from the client (`acc_hotelview_edit`): background scene, five content slots, movable Hall of Fame, polls with reset, community goal (metric, target, deadline, reward) with server-computed progress.
- Scene editor gallery: lists the real `images/reception` folder of the assets (plugin, over the game socket), uploads new images (png, gif, webp, jpg up to 4 MB), marks the image in use. One tab per window of the day/night schedule, the active one marked. A notice tells an outdated plugin from an assets folder not set in the setup.
- Hall of Fame: number of ranks shown chosen in the editor, 1-20.
- Hotel name from `ui-config.json` (`hotel.name`); `:olympus` / `:about` / `:info` window with version and credits; loading page with configurable logo and background.

**Client controls**
- Reload, fullscreen and users online as top-left pills drawn by the client. No CMS markup required around the iframe.

**Setup and staff tools**
- Setup wizard shown until the hotel is configured (requires the plugin): addresses with a check next to each field, assets folder and website public folder on the emulator's machine, player IP header and public address behind a proxy. Save errors spelled out by code.
- "Reconfigure hotel" pill in the user settings for ranks at or above `olympus.ui.setup.min.rank`: reopens the wizard on the live configuration, saves without reloading.
- Emulator statistics window (`:emustats`, `acc_modtool_room_info`): data over the game socket, packet 9470.
- Interface strings read from the `UITexts` packs (`en`, `it`): no fixed text left in the mobile sheet, emulator statistics, badge creator, Builders Tool and loading screen.

### Architecture

- The UI talks only to the emulator and the asset server. HTTP calls (`login.*`, `account.*`, `nitro-sec/bootstrap`) go to `api.url` (Arcturus plugin); assets from `asset.url`; game over the `socket.url` WebSocket. No CMS-side API.
- `housekeeping.externalUrl` is the only CMS reference, a plain link; empty = button hidden.
- Login ticket as in Nitro: `?sso=` in the URL, `NitroConfig['sso.ticket']` or the built-in login screen (`login.screen.enabled`). `dist/` can be served by AtomCMS, any other CMS or a static webserver.
- Server features in the plugin for Arcturus Morningstar 3.5.5, WebSocket included (`NitroWebsockets` not required). Without the plugin the client behaves like Nitro and the extra windows stay empty. Custom packet headers declared in `OlympusMessages` (renderer) and in the plugin: keep them in sync.
- `@olympus/renderer` resolved by the Vite/Vitest/tsconfig aliases to the `../olympus-renderer` sources; the renderer is not published.
- Configuration: `renderer-config.json` (URLs, resolution, blur, logging), `ui-config.json` (hotel name, Discord, badge slots, HC gifts), `client-mode.json`. JSON or JSONC.
- Octane → Olympus-UI rebrand (banner, log prefixes, chunk names, CI); repo URLs on `myaresdev`; Italian strings for the new windows; `:nitro` and `:billsonnn` replaced by `:olympus`; `CHANGELOG.md` covering the React 19 modernisation inherited from Octane.

### Other CMSs

- The client is not tied to a CMS: it needs a web server for `dist/` and a login ticket. Verified on AtomCMS ([atom-cms-client-for-olympus-ui](https://github.com/myaresdev/atom-cms-client-for-olympus-ui)); other CMSs for Arcturus Morningstar are not tested.
- Static files: `dist/` from the CMS, from a separate webserver or from the plugin (`olympus.ui.dir`). With `emulatorConfigBaseUrl` set in `client-mode.json`, `renderer-config.json` and `ui-config.json` come from the plugin; empty = from `configuration/` next to the client (or `plainConfigBaseUrl`).
- Login: the CMS writes the ticket to `users.auth_ticket` and opens `index.html?sso=<ticket>`; the client takes `sso` out of the address before the first request. The built-in login screen (`login.screen.enabled`) posts to `login.*.endpoint` (`/api/auth/*`), which Olympus-UI-plugin does not serve: on Arcturus Morningstar 3.5.5 the ticket comes from the CMS.
- Client inside an `<iframe>`: `allow="microphone; fullscreen"` on the iframe when the client is served from another origin than the page. A `Permissions-Policy` header on the page that denies `microphone` blocks voice messages in any case (stock AtomCMS sends `microphone=()`).
- Home, reload, fullscreen and users online are drawn by the client: the same controls on the CMS page are duplicates.
- Messages to the page that embeds the client (`Nitro_LegacyExternalInterface`, e.g. `disconnect`) are optional: see [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer), «Other CMSs».

---

## 🇮🇹 Panoramica

Olympus-UI è un client HTML5 per Habbo retro derivato da Nitro React (via Octane). Il rendering di stanze e avatar è delegato a [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer); la parte server è in [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) per Arcturus Morningstar 3.5.5. Questa sezione elenca le differenze rispetto a Nitro React; la documentazione di installazione ereditata da Nitro è in fondo al file.

### Rendering

- Risoluzione del canvas configurabile: `renderer.resolution` (`ceil`, `device`, `floor`, numero fisso; `ceil` nella configurazione di esempio, `device` se la chiave manca). `renderer.scaleMode` (`nearest` default, `linear`, `auto`) decide l'ingrandimento delle texture.
- Immagini generate dal renderer (teste, anteprime, spritesheet) a `ceil(dpr)`, risoluzione intera: il CSS le scala con `image-rendering: pixelated` senza interpolazione.
- Infostand, palco dell'editor look, dock, menu radiale, logo del catalogo e teste nel telefono disegnati a multipli interi di pixel.
- Anteprima furni nel catalogo al device pixel ratio reale.
- Motivazione: con zoom di sistema 125-150 % Nitro disegnava il canvas a 2× e lasciava al browser il downscale; le icone pixel-art venivano ingrandite con `pixelated` e poi ridotte con interpolazione.

### Prestazioni

- Profilato con `stack/tools/nitro-perf-hud.js`: collo di bottiglia sulla GPU, non sul JavaScript. Da qui la riscrittura di gran parte della pipeline di rendering e della gestione delle impostazioni in [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer): risoluzione, `scaleMode` e back buffer non sono più costanti compilate ma valori letti da `renderer-config.json` all'avvio e applicati a runtime.
- `renderer.resolution: device`: canvas 1:1 con lo schermo, un solo ricampionamento invece del blit nearest 2× che il browser riduceva. La configurazione di esempio imposta `ceil` (rapporto intero: pixel art più nitida, più pixel da riempire con zoom di sistema 125-150 %).
- `renderer.scaleMode` applicato a ogni texture al momento del bind (`GlTextureSystem` patchato nel renderer); `auto` sceglie `nearest` a risoluzione intera e `linear` altrimenti. Al cambio di device pixel ratio il renderer ricalcola e forza un `resize`.
- `renderer.useBackBuffer` (default `true`) passato al renderer PixiJS; `ui.effects.blur: false` disattiva tutti i `backdrop-filter` del tema; `system.fps.max` (60 nella configurazione di esempio, 24 se la chiave manca) limita il ticker.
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
- Tab del catalogo su telefono: la striscia scorre invece di essere tagliata, con una freccia su ogni lato che ha altre tab; il tap sulla freccia fa avanzare la striscia di una pagina.
- Battle Pass su telefono disegnato a zoom 1 invece che rimpicciolito.
- Hotel view su schermi stretti: scena a tutta altezza, ritagliata ai lati; con altezza libera la scena poggia sul bordo inferiore.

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
- Una vista che va in errore durante il rendering non sostituisce più l'intero client: ogni vista montata da `MainView` ha il proprio `WidgetErrorBoundary`.
- L'HTML in arrivo dal server passa sempre da `SanitizeHtml`; i nomi utente sono resi come testo.
- Token di accesso tenuto in memoria e legato al proprio ticket SSO, cancellato al logout; l'accesso ricordato non conserva alcun ticket SSO.
- Plugin esterni caricati solo dalla stessa origine o da host `https` elencati, con hash di integrità facoltativo; il frame dei giochi accetta solo URL web ed è in sandbox.
- Nessun pacchetto inviato dall'interno di un updater di stato React (verificato da un test); listener degli eventi registrati una volta per tipo di evento.
- Ricerche di navigatore e housekeeping: una risposta viene mostrata solo per la ricerca a cui risponde.
- Catalogo: un acquisto rifiutato per saldo insufficiente viene chiuso; un'offerta mirata acquista una quantità valida al prezzo mostrato; prezzi della ricerca richiesti a gruppi di 10 ogni 2 s; un link al catalogo apre il furno selezionato e in vista.
- Scambio: oggetti sbloccati alla fine dello scambio; svuotare la quantità non offre più l'intera pila.
- Le bolle della chat mantengono l'ordine di arrivo dei messaggi.
- Furno di sfondo della stanza: «Salva» non invia più un campo `undefined` (il pacchetto veniva scartato).
- Figura dell'infostand a 2 pixel fisici per pixel dello sprite anche su schermi al 100 %.
- Artwork della hotel view sovracampionato 8× a tessere di 256 px a qualsiasi dimensione: un ingrandimento frazionario non produce più pixel di larghezza diversa.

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
- Prefissi del nome: tab dell'inventario in flat, acquisto dal catalogo o prefisso personalizzato a partire da un colore della palette, motivo del rifiuto visibile, prefisso disegnato nelle bolle della chat.
- Editor look: icone delle sottocategorie nella sidebar larga, tre righe di campioni con lo slider della tonalità in basso.

**Social**
- Cassetto amici: sfera con contatori (verde online, rosso richieste/non letti), tab In stanza (nome stanza da pacchetto 4910), In giro, Online, Tutti (ricerca hotel), Richieste. Azioni per riga: messaggio, segui, invita.
- Menzioni `@nome`: notifica, elenco, segna come letto, elimina, preferenze.
- Telefono unico con launcher, messenger che prende il nome dall'hotel (`hotel.name` + `zapp`: chat privata con spunte di lettura, «sta scrivendo», ricerca, drag) e camera con rullino. Foto e miniature salvate su file dal plugin (Arcturus 3.5.5 le inoltra a un camera server esterno non più esistente).
- Bolla «amico online» e card evento stanza nel nuovo stile.
- Conversazioni del messenger salvate dal plugin: consegna agli amici offline, conferma di invio, eliminazione per tutti entro 2 minuti, svuotamento della conversazione solo dal proprio lato, notifiche del browser.
- App `<hotel>gram` nel telefono (`hotel.name` + `gram`): feed con un post per schermata, tab di ricerca con utenti e post popolari, post con foto o testo, like, commenti, profilo con «Segui», storie per chi ha pubblicato una foto nelle ultime 24 ore.
- Il tasto del dock con l'icona del telefono apre il launcher.

**Chat**
- Chat bar: modalità Parla / Sussurra / Grida come pill (il sussurro mostra la testa del destinatario), selettore stile bolla con sprite originali, tasto tema, popover Comandi (dal plugin) e Menzioni.
- Tasto «+»: messaggi vocali e GIF (Klipy), gestiti dal plugin con whitelist host.
- Sotto 640 px: modalità a icone, campo di testo a tutta larghezza.
- Schermata con il motivo della disconnessione (ban, kick, doppia sessione, …).
- Emoji e Habbicon in un unico popover con due pill (`habbicons.enabled`); gli Habbicon prendono il nome dell'hotel (`<hotel>icons`, comando `:<hotel>icon`) e hanno una finestra Collezione in flat.
- Popover Comandi: un comando viene suggerito con qualsiasi suo alias.

**Stanza**
- Menu ad arco intorno all'avatar (azioni in corona, descrizione sotto); stesso schema per altri avatar e pet (sella, monta, grattino, addestramento, prendi).
- Pannello strumenti stanza (zoom, impostazioni, cronologia, link) a scomparsa, ancorato a metà altezza.
- Info stanza, foto stanza e impostazioni stanza in flat; impostazioni e lista bannati accessibili ai rank abilitati.
- Builders Tool a sette tab: Sposta (posizione/rotazione con pad), Altezza, Opacità, Misura (25-300 %), Casella (offset), Colore (tinta), Avatar (altezza di cammino). Stili salvati per item dal plugin e ritrasmessi; ambito «Tutta la stanza».
- Wired Tools (impostazioni wired, monitor runtime, variabili utente, inspect, move) riservati ai rank con `acc_wired_tools`.
- Mod Tools flat e responsive (undici finestre); tasti staff funzionanti anche senza la mappa permessi, che Arcturus 3.5.5 non invia.
- Coda stanza con stato, stanze ufficiali nel navigatore, rimuovi sfondo / pittura, underpass, floorplan 2D/3D, velocità camera, elimina furni dall'inventario (il pacchetto del cestino non aveva handler su Arcturus).
- Navigatore: sidebar Esplora / Le mie / categorie / ricerche salvate, tab a pill, risultati a tile, creatore stanza flat con layout a dimensione nativa.
- Editor della pianta a schede accanto al canvas: Superfici (opacità e tinta di pavimento e pareti, colore dietro la stanza), Ambiente (correzione colore della stanza, fissa o a ciclo giornaliero sull'orologio dell'hotel). Le caselle sotto un furno sono modificabili: il furno segue la variazione di quota e per le caselle eliminate la pill «Raccogli furni» decide fra inventario del proprietario e furno lasciato dov'è. Sagoma arancione sulla casella di ogni utente in stanza, in 2D e 3D.
- Stanze senza pittura disegnate a colori piatti da `room.default.floor` / `room.default.wall` (`renderer-config.json`).
- Popover «Io» rimosso: creatore di distintivi, forum dei gruppi e guide tool nella pagina «Altro» dell'arco del proprio avatar e nel menu mobile.

**Inventario, catalogo, marketplace**
- Inventario a due pannelli (griglia + anteprima 2×), tab distintivi, otto distintivi indossabili (`user.badges.max.slots`), filtri, guardaroba senza limite di slot (il plugin sostituisce il pacchetto 800).
- Catalogo: sidebar e ricerca nello stile del navigatore, tile uniformi nelle tre densità, ricerca senza prezzi, anteprima offerta nitida, header e tab tappabili, colonna singola in portrait.
- Hot look nel catalogo abbigliamento (tabella `olympus_hot_looks`).
- Marketplace: quantità nella vendita, Ritira tutto, Ritira scadute.
- Conferma estensione HC; regalo HC disattivabile (`hc.gifts.enabled`).

**Progressione e classifiche**
- Battle Pass al posto di «Guadagni»: scheda stagione, binari gratuito e premium (il premium si riscatta con abbonamento HC attivo), compiti con livelli e XP (tredici tipi di compito), riscatto dei premi. «Gestisci» per i rank con `acc_battlepass_manage`: stagione, premi e compiti modificati dal client; un salvataggio rifiutato mostra il motivo.
- Traguardi in flat con immagini delle categorie, conteggi e barre.
- Classifica Distintivi: otto classifiche, rarità `common → unique` dal numero di possessori con soglie configurabili, posizione del giocatore evidenziata. Pacchetto 9370, nessuna API web.
- Badge display con proprietari e rarità; valori rari dal plugin.
- Gestione distintivi per lo staff (`:badgeslist`, `acc_badges_manage`): tutti i distintivi a pagine con il codice, ricerca e filtri, rarità manuale o ritorno a quella automatica, caricamento di un PNG o GIF fino a 40×40 con codice scelto dallo staff.

**Giochi**
- Finestra del game center in flat (`game.center.enabled`): SnowStorm in evidenza con la grafica originale, gli altri giochi in elenco. L'apertura non fa uscire dalla stanza; si esce quando un'arena occupa lo schermo e la stanza di ritorno viene ricordata.
- SnowStorm: partite rimaste nel giorno, offerte di gettoni, «Gioca ora» bloccato con conto alla rovescia dopo un abbandono, posizione in coda, pagine animate «Come si gioca», lobby, HUD dell'arena, risultati, rivincita con le stesse squadre, classifiche settimanale / di sempre / amici / gruppi come card flat.

**Hotel view**
- Landing modificabile dal client (`acc_hotelview_edit`): scena di sfondo, cinque slot di contenuto, Hall of Fame spostabile, votazioni con reset, obiettivo di comunità (metrica, target, scadenza, premio) con progresso calcolato dal server.
- Galleria dell'editor della scena: elenca la cartella reale `images/reception` degli asset (plugin, via socket di gioco), carica nuove immagini (png, gif, webp, jpg fino a 4 MB), segnala l'immagine in uso. Una scheda per ogni finestra del ciclo giorno/notte, con quella attiva evidenziata. Un avviso distingue un plugin non aggiornato da una cartella degli asset non impostata nel setup.
- Hall of Fame: numero di posizioni mostrate scelto nell'editor, da 1 a 20.
- Nome hotel da `ui-config.json` (`hotel.name`); finestra `:olympus` / `:about` / `:info` con versione e crediti; pagina di caricamento con logo e sfondo configurabili.

**Controlli del client**
- Ricarica, fullscreen e utenti online come pill in alto a sinistra, disegnate dal client. Nessun markup richiesto al CMS intorno all'iframe.

**Setup e strumenti dello staff**
- Wizard di setup mostrato finché l'hotel non è configurato (richiede il plugin): indirizzi con verifica accanto a ogni campo, cartella degli asset e cartella pubblica del sito sulla macchina dell'emulatore, header dell'IP dei giocatori e indirizzo pubblico dietro un proxy. Errori di salvataggio descritti per codice.
- Pill «Riconfigura hotel» nelle impostazioni utente per i rank pari o superiori a `olympus.ui.setup.min.rank`: riapre il wizard sulla configurazione in uso, salva senza ricaricare.
- Finestra delle statistiche dell'emulatore (`:emustats`, `acc_modtool_room_info`): dati dal socket di gioco, pacchetto 9470.
- Testi dell'interfaccia letti dai pack `UITexts` (`en`, `it`): nessuna scritta fissa in menu mobile, statistiche dell'emulatore, creatore di distintivi, Builders Tool e schermata di caricamento.

### Architettura

- La UI comunica solo con l'emulatore e con l'asset server. Chiamate HTTP (`login.*`, `account.*`, `nitro-sec/bootstrap`) su `api.url` (plugin Arcturus); asset da `asset.url`; gioco su WebSocket `socket.url`. Nessuna API lato CMS.
- `housekeeping.externalUrl` è l'unico riferimento al CMS, un semplice link; se vuoto il bottone non compare.
- Ticket di accesso come in Nitro: `?sso=` nell'URL, `NitroConfig['sso.ticket']` o schermata di login integrata (`login.screen.enabled`). `dist/` è servibile da AtomCMS, da altri CMS o da un webserver statico.
- Funzioni server nel plugin per Arcturus Morningstar 3.5.5, WebSocket incluso (`NitroWebsockets` non necessario). Senza plugin il client si comporta come Nitro e le finestre aggiuntive restano vuote. Header dei pacchetti custom dichiarati in `OlympusMessages` (renderer) e nel plugin: vanno mantenuti allineati.
- `@olympus/renderer` risolto dagli alias Vite/Vitest/tsconfig sui sorgenti di `../olympus-renderer`; il renderer non viene pubblicato.
- Configurazione: `renderer-config.json` (URL, risoluzione, blur, log), `ui-config.json` (nome hotel, Discord, slot distintivi, regali HC), `client-mode.json`. JSON o JSONC.
- Rebrand Octane → Olympus-UI (banner, prefissi log, nomi chunk, CI); URL repo su `myaresdev`; stringhe italiane per le nuove finestre; `:nitro` e `:billsonnn` sostituiti da `:olympus`; `CHANGELOG.md` con la modernizzazione React 19 ereditata da Octane.

### Altri CMS

- Il client non è legato a un CMS: servono un web server per `dist/` e un ticket di accesso. Verificato su AtomCMS ([atom-cms-client-for-olympus-ui](https://github.com/myaresdev/atom-cms-client-for-olympus-ui)); altri CMS per Arcturus Morningstar non sono stati provati.
- File statici: `dist/` dal CMS, da un webserver separato o dal plugin (`olympus.ui.dir`). Con `emulatorConfigBaseUrl` impostato in `client-mode.json`, `renderer-config.json` e `ui-config.json` arrivano dal plugin; se vuoto, da `configuration/` accanto al client (o da `plainConfigBaseUrl`).
- Accesso: il CMS scrive il ticket in `users.auth_ticket` e apre `index.html?sso=<ticket>`; il client toglie `sso` dall'indirizzo prima della prima richiesta. La schermata di login integrata (`login.screen.enabled`) chiama `login.*.endpoint` (`/api/auth/*`), che Olympus-UI-plugin non serve: su Arcturus Morningstar 3.5.5 il ticket arriva dal CMS.
- Client dentro un `<iframe>`: `allow="microphone; fullscreen"` sull'iframe quando il client è servito da un'origine diversa da quella della pagina. Un header `Permissions-Policy` della pagina che vieta `microphone` blocca i messaggi vocali in ogni caso (AtomCMS stock invia `microphone=()`).
- Home, ricarica, fullscreen e utenti online sono disegnati dal client: gli stessi comandi sulla pagina del CMS sono doppioni.
- I messaggi verso la pagina che ospita il client (`Nitro_LegacyExternalInterface`, es. `disconnect`) sono facoltativi: vedi [Olympus-renderer](https://github.com/myaresdev/Olympus-renderer), «Altri CMS».

---

## Prerequisites

-   [Git](https://git-scm.com/)
-   [NodeJS](https://nodejs.org/) >= 18
    - If using NodeJS < 18 remove `--openssl-legacy-provider` from the package.json scripts
-   [Yarn](https://yarnpkg.com/) `npm i yarn -g`

## Installation

Olympus-UI and Olympus-renderer are two sibling folders; the client resolves `@olympus/renderer` from `../olympus-renderer` through the Vite, Vitest and tsconfig aliases.

1. Clone both repositories side by side:

   ```
   git clone https://github.com/myaresdev/Olympus-UI.git olympus-ui
   git clone https://github.com/myaresdev/Olympus-renderer.git olympus-renderer
   ```

2. Install the renderer dependencies and expose the package:

   ```
   cd olympus-renderer
   yarn install
   yarn link
   ```

3. Install the client dependencies and link the renderer:

   ```
   cd ../olympus-ui
   yarn install
   yarn link "@olympus/renderer"
   ```

4. Create the configuration files from the templates in `public/configuration/`:

   | Template | Target |
   | --- | --- |
   | `renderer-config.json.example.json` (or `renderer-config..jsonc.example.json`) | `renderer-config.json` |
   | `ui-config.example` | `ui-config.json` |
   | `client-mode.example` | `client-mode.json` |

   The remaining `*.example` files (`news`, `hotlooks`, `radio-stations`, `soundboard-*`, `pets`, housekeeping and rare-value texts, `UITexts_<locale>.jsonc.example`) are optional; copy only the ones the hotel uses.

5. Set the URLs:
   - `renderer-config.json`: `socket.url`, `asset.url`, `image.library.url`, `hof.furni.url`, `base.locale`
   - `ui-config.json`: `camera.url`, `thumbnails.url`, `url.prefix`, `habbopages.url`

   Any key can also be overridden at runtime through `NitroConfig` in `index.html`.

6. Build:

   ```
   yarn build
   ```

   The first run asks for the JSON parsing mode (see below). `dist/` is the folder to serve from the CMS or any static webserver; building on one machine and uploading `dist/` is fine.

With the [Olympus-UI-plugin](https://github.com/myaresdev/Olympus-UI-plugin) installed on Arcturus, steps 4-5 can be skipped: the plugin serves `dist/` on its own port and the setup wizard in the client writes `renderer-config.json` and `ui-config.json` from the emulator configuration.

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
