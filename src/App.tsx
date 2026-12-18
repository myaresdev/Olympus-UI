import {
    GetAssetManager,
    GetAvatarRenderManager,
    GetCommunication,
    GetConfiguration,
    GetDesiredResolution,
    GetLocalizationManager,
    GetRoomEngine,
    GetRoomSessionManager,
    GetSessionDataManager,
    GetSoundManager,
    GetStage,
    GetTexturePool,
    GetTicker,
    HabboWebTools,
    LegacyExternalInterface,
    LoadGameUrlEvent,
    NitroEventType,
    NitroLogger,
    NitroVersion,
    PrepareRenderer,
    SetDesiredResolutionMode,
    SetDesiredScaleMode
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
    ApplyHotelNameToTexts,
    clearAccessToken,
    ClearRememberLogin,
    ClearRememberLoginIfStill,
    exchangeSsoTicketForAccessToken,
    GetRememberLogin,
    GetUIVersion,
    isStandbyRequested,
    localizeWithFallback,
    persistAccessTokenFromPayload,
    readStandbyEntry,
    SendMessageComposer,
    standbyLoadedMessage,
    standbyOrigins,
    standbyReadyMessage,
    standbySettledMessage,
    StoreRememberLoginFromPayload,
    warmAudio,
    warmFonts,
    warmHandshake,
    withRememberLock
} from './api';
import { useCreditsHandshake } from './api/credits/useCreditsHandshake';
import { describeError, type EmulatorUnreachable } from './api/setup/emulatorUnreachable';
import { Base } from './common';
import { parseConfigBoolean, parseResolutionMode, parseScaleMode } from './common/rendererPerformanceConfig';
import { hostLinks } from './components/client-controls/clientControls';
import { LoadingView } from './components/loading/LoadingView';
import { LoginView } from './components/login/LoginView';
import { MainView } from './components/MainView';
import { ReconnectView } from './components/reconnect/ReconnectView';
import { EmulatorUnreachableView } from './components/setup/EmulatorUnreachableView';
import { SessionEndedEvent } from './events';
import {
    ClearStoredChatHistory,
    getConnectionFailureAction,
    isEmulatorUnreachable,
    shouldClearLoginAfterDisconnect,
    socketOpened,
    useConnectionState,
    useDevicePixelRatio,
    useMessageEvent,
    useNitroEvent,
    useUiEvent
} from './hooks';
import { flushPixiPatchReport } from './pixiPatch';
import { SharedHookRegistry } from './state/useSharedHook';

NitroVersion.UI_VERSION = GetUIVersion();

const getViewportDimensions = () => {
    const viewport = window.visualViewport;
    const width = Math.max(1, Math.floor(viewport?.width ?? window.innerWidth));
    const height = Math.max(1, Math.floor(viewport?.height ?? window.innerHeight));

    return { width, height };
};

const syncViewportCssVars = () => {
    const { width, height } = getViewportDimensions();

    document.documentElement.style.setProperty('--nitro-app-width', `${width}px`);
    document.documentElement.style.setProperty('--nitro-app-height', `${height}px`);
};

const preloadImage = (url: string): void => {
    if (!url) return;

    try {
        const image = new Image();
        image.decoding = 'async';
        image.src = url;
    } catch {}
};

// Safari has no requestIdleCallback.
const whenIdle = (work: () => void): void => {
    if (window.requestIdleCallback) window.requestIdleCallback(work, { timeout: 500 });
    else window.setTimeout(work, 50);
};

const asStringArray = (value: unknown): string[] => {
    if (Array.isArray(value)) return value.filter((item) => typeof item === 'string');
    if (typeof value === 'string' && value.length) return [value];

    return [];
};

const hasRememberLogin = (): boolean => !!GetRememberLogin();

const standbyRequested = (): boolean => isStandbyRequested(window.location.search, window.parent !== window, !!window.NitroConfig?.['sso.ticket']);

/** Last child of the hotel's Suspense boundary: its effect runs when the hotel replaces the "Loading…" fallback, not before. */
const HotelShown: FC<{ onShown: () => void }> = ({ onShown }) => {
    useEffect(() => onShown(), [onShown]);

    return null;
};

export const App: FC<{}> = (props) => {
    const connectionState = useConnectionState();

    useCreditsHandshake(SendMessageComposer);
    const devicePixelRatio = useDevicePixelRatio();
    const [isReady, setIsReady] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [emulatorProblem, setEmulatorProblem] = useState<EmulatorUnreachable | null>(null);
    const [homeUrl, setHomeUrl] = useState('');
    const [showLogin, setShowLogin] = useState(false);
    const [isEnteringHotel, setIsEnteringHotel] = useState(() => !!window.NitroConfig?.['sso.ticket'] || hasRememberLogin() || standbyRequested());
    const [prepareTrigger, setPrepareTrigger] = useState(0);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [loadingTask, setLoadingTask] = useState('');
    const taskLabel = useCallback((key: string, fallback: string): string => {
        try {
            const locManager = GetLocalizationManager();
            if (locManager && typeof locManager.getValue === 'function') {
                const fromLoc = locManager.getValue(key, false);

                if (typeof fromLoc === 'string' && fromLoc.length && fromLoc !== key) return fromLoc;
            }
        } catch {}

        try {
            const fromConfig = GetConfiguration().getValue<string>(key, '');
            if (typeof fromConfig === 'string' && fromConfig.length) return fromConfig;
        } catch {}

        return fallback;
    }, []);
    const bumpProgress = useCallback((value: number, task?: string) => {
        setLoadingProgress((prev) => (value > prev ? value : prev));
        if (task !== undefined) setLoadingTask(task);
    }, []);
    const warmupPromiseRef = useRef<Promise<void>>(null);
    const rendererPromiseRef = useRef<Promise<any>>(null);
    const gameDataPromiseRef = useRef<Promise<void> | null>(null);
    const gameInitPromiseRef = useRef<Promise<void> | null>(null);
    const bootstrapDoneRef = useRef(false);
    const lastPrepareTriggerRef = useRef<number | null>(null);
    const tickersStartedRef = useRef(false);
    const heartbeatIntervalRef = useRef<number>(null);
    const rememberRotateIntervalRef = useRef<number>(null);
    const previousConnectionPhaseRef = useRef(connectionState.phase);
    const socketOpenedRef = useRef(false);
    const sessionEndedRef = useRef(false);
    const standbyRef = useRef(standbyRequested());
    const standbyOriginsRef = useRef<string[]>([]);
    const standbyTicketRef = useRef(false);

    const clearStoredCredentials = useCallback(() => {
        ClearStoredChatHistory();
        ClearRememberLogin();
        clearAccessToken();
        try {
            delete (window as any).NitroConfig?.['sso.ticket'];
        } catch {}
        try {
            GetConfiguration().setValue('sso.ticket', '');
        } catch {}
        try {
            const url = new URL(window.location.href);

            if (url.searchParams.has('sso')) {
                url.searchParams.delete('sso');
                window.history.replaceState({}, '', url.toString());
            }
        } catch {}
    }, []);

    const showSessionExpired = useCallback(() => {
        console.warn('[App] showSessionExpired — diagnostic shown (mid-game close)');
        sessionEndedRef.current = true;
        clearStoredCredentials();

        const baseUrl = window.location.origin + '/';
        setHomeUrl(baseUrl);
        setErrorMessage(localizeWithFallback('loading.error.session_expired', "La sessione è scaduta.\nAccedi di nuovo per entrare nell'hotel."));
        setIsReady(false);
        setShowLogin(false);
        setIsEnteringHotel(false);
    }, [clearStoredCredentials]);

    const fallbackToLogin = useCallback(() => {
        const rawLoginEnabled = GetConfiguration().getValue<unknown>('login.screen.enabled', false);
        const loginScreenEnabled = rawLoginEnabled === true || rawLoginEnabled === 'true' || rawLoginEnabled === 1;

        if (!loginScreenEnabled) {
            console.warn('[App] fallbackToLogin — login.screen.enabled=false, redirecting to home instead');
            showSessionExpired();
            return;
        }
        console.warn('[App] fallbackToLogin — surfacing login form, credentials cleared');
        clearStoredCredentials();
        setHomeUrl('');
        setErrorMessage('');
        setIsReady(false);
        setShowLogin(true);
        setIsEnteringHotel(false);
    }, [clearStoredCredentials, showSessionExpired]);

    const applySsoTicket = useCallback((ssoTicket: string) => {
        if (!ssoTicket) return;
        ClearStoredChatHistory();
        window.NitroConfig['sso.ticket'] = ssoTicket;
        GetConfiguration().setValue('sso.ticket', ssoTicket);
        void exchangeSsoTicketForAccessToken(ssoTicket);
    }, []);

    useEffect(() => {
        const ssoTicket = window.NitroConfig?.['sso.ticket'];

        if (typeof ssoTicket === 'string' && ssoTicket.length) void exchangeSsoTicketForAccessToken(ssoTicket);
    }, []);

    const handleAuthenticated = useCallback(
        (ssoTicket: string) => {
            if (!ssoTicket) return;
            applySsoTicket(ssoTicket);
            setIsEnteringHotel(true);
            setErrorMessage('');
            setPrepareTrigger((prev) => prev + 1);
        },
        [applySsoTicket]
    );

    // Posted per origin rather than through LegacyExternalInterface: Firefox reports no ancestor origins, so with
    // no legacy.parent.origin that channel is silent even towards a page of the client's own origin.
    const tellStandbyHost = useCallback((message: string) => {
        for (const origin of standbyOriginsRef.current) window.parent.postMessage(message, origin);
    }, []);

    // Standby ends with the ticket that enters: whatever follows it (a refused ticket, a logout) takes the ordinary
    // paths.
    const awaitStandbyTicket = useCallback(() => {
        const origins = standbyOrigins(window.location.origin, GetConfiguration().getValue<unknown>('legacy.parent.origin', ''));
        const onMessage = (event: MessageEvent) => {
            const entry = readStandbyEntry(event, window.parent, origins);

            if (!entry) return;

            window.removeEventListener('message', onMessage);
            standbyTicketRef.current = true;
            handleAuthenticated(entry.ticket);
        };

        standbyRef.current = false;
        standbyOriginsRef.current = origins;
        window.addEventListener('message', onMessage);
        tellStandbyHost(standbyReadyMessage());
        hostLinks.listen();
    }, [handleAuthenticated, tellStandbyHost]);

    // The page that sent the ticket may keep the client out of sight until the ticket has been played: the hotel is
    // on screen (HotelShown) or, here, the screen that says why it is not.
    const settleStandby = useCallback(() => {
        if (!standbyTicketRef.current) return;

        standbyTicketRef.current = false;
        tellStandbyHost(standbySettledMessage());
    }, [tellStandbyHost]);

    useEffect(() => {
        if (showLogin || errorMessage.length || emulatorProblem) settleStandby();
    }, [showLogin, errorMessage, emulatorProblem, settleStandby]);

    const tryRememberLoginUnlocked = useCallback(async (): Promise<string> => {
        const remembered = GetRememberLogin();

        console.warn('[App] tryRememberLogin start', {
            hasRemembered: !!remembered,
            hasToken: !!remembered?.token?.length
        });

        if (!remembered?.token?.length) {
            if (remembered) ClearRememberLogin();
            console.warn('[App] tryRememberLogin → no token, returning empty');
            return '';
        }

        try {
            const rawEndpoint = GetConfiguration().getValue<string>('login.remember.endpoint', '${api.url}/api/auth/remember');
            const endpoint = GetConfiguration().interpolate(rawEndpoint);
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'NitroRememberLogin'
                },
                body: JSON.stringify({ rememberToken: remembered.token })
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {}

            const ssoTicket = typeof payload.ssoTicket === 'string' ? payload.ssoTicket : typeof payload.sso === 'string' ? payload.sso : '';

            console.warn('[App] tryRememberLogin → remember endpoint replied', {
                status: response.status,
                ok: response.ok,
                gotSsoTicket: !!ssoTicket
            });

            if (response.ok && ssoTicket) {
                persistAccessTokenFromPayload(payload, ssoTicket);
                StoreRememberLoginFromPayload(payload, typeof payload.username === 'string' ? payload.username : remembered.username);
                return ssoTicket;
            }
        } catch (error) {
            console.warn('[App] tryRememberLogin → fetch threw', error);
        }

        ClearRememberLoginIfStill(remembered.token);
        console.warn('[App] tryRememberLogin → cleared remember, returning empty');

        return '';
    }, []);

    // Remember and refresh rotate one shared token: every tab takes the same lock and reads the token inside it.
    const tryRememberLogin = useCallback(() => withRememberLock(tryRememberLoginUnlocked), [tryRememberLoginUnlocked]);

    const rotateRememberLoginUnlocked = useCallback(async (): Promise<void> => {
        const remembered = GetRememberLogin();

        if (!remembered?.token?.length) return;

        try {
            const rawEndpoint = GetConfiguration().getValue<string>('login.refresh.endpoint', '${api.url}/api/auth/refresh');
            const endpoint = GetConfiguration().interpolate(rawEndpoint);
            const response = await fetch(endpoint, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'NitroRememberRotate'
                },
                body: JSON.stringify({ rememberToken: remembered.token })
            });

            let payload: Record<string, unknown> = {};
            try {
                payload = await response.json();
            } catch {}

            if (response.ok) {
                persistAccessTokenFromPayload(payload);
                StoreRememberLoginFromPayload(payload, remembered.username);
                return;
            }

            if (response.status === 400 || response.status === 401 || response.status === 403) ClearRememberLoginIfStill(remembered.token);
        } catch (error) {
            NitroLogger.error('[LoginScreen] Remember rotation failed', error);
        }
    }, []);

    const rotateRememberLogin = useCallback(() => withRememberLock(rotateRememberLoginUnlocked), [rotateRememberLoginUnlocked]);

    useEffect(() => {
        const previousPhase = previousConnectionPhaseRef.current;
        const currentPhase = connectionState.phase;
        previousConnectionPhaseRef.current = currentPhase;

        if (socketOpened(currentPhase)) socketOpenedRef.current = true;

        if (!sessionEndedRef.current && isEmulatorUnreachable(previousPhase, currentPhase, socketOpenedRef.current)) {
            const closeCode = connectionState.closeCode;

            setEmulatorProblem({
                kind: 'socket',
                url: GetConfiguration().getValue<string>('socket.url', ''),
                error: connectionState.closeReason || (closeCode ? `close code ${closeCode}` : describeError(null))
            });
            return;
        }

        const action = getConnectionFailureAction(previousPhase, currentPhase, isReady, connectionState.disconnectReason, sessionEndedRef.current);

        if (action === 'kicked') {
            // ReconnectView shows the reason over the hotel; only a ban forgets the stored login.
            if (shouldClearLoginAfterDisconnect(connectionState.disconnectReason)) clearStoredCredentials();
        } else if (action === 'login') {
            console.warn('[App] Connection failed before authentication completed — falling back to login');
            fallbackToLogin();
        } else if (action === 'expired') {
            showSessionExpired();
        }
    }, [
        connectionState.phase,
        connectionState.disconnectReason,
        connectionState.closeCode,
        connectionState.closeReason,
        clearStoredCredentials,
        fallbackToLogin,
        isReady,
        showSessionExpired
    ]);

    useMessageEvent<LoadGameUrlEvent>(LoadGameUrlEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        LegacyExternalInterface.callGame('showGame', parser.url);
    });

    const startRenderer = useCallback((width: number, height: number) => {
        if (rendererPromiseRef.current) return rendererPromiseRef.current;

        const configuration = GetConfiguration();
        const useBackBuffer = parseConfigBoolean(configuration.getValue<unknown>('renderer.useBackBuffer', true), true);

        // 'device': the canvas is 1:1 with the screen and the room's master filter samples
        // sharp-bilinear, one resample instead of a nearest 2x blit the browser then shrinks.
        SetDesiredResolutionMode(parseResolutionMode(configuration.getValue<unknown>('renderer.resolution', 'device')));
        SetDesiredScaleMode(parseScaleMode(configuration.getValue<unknown>('renderer.scaleMode', 'nearest')));

        rendererPromiseRef.current = PrepareRenderer({
            width: Math.floor(width),
            height: Math.floor(height),
            resolution: GetDesiredResolution(),
            autoDensity: true,
            backgroundAlpha: 0,
            preference: 'webgl',
            eventMode: 'none',
            failIfMajorPerformanceCaveat: false,
            roundPixels: true,
            hello: NitroLogger.CONSOLE_ENABLED,
            useBackBuffer
        });

        return rendererPromiseRef.current;
    }, []);

    const startWarmup = useCallback(
        (width: number, height: number) => {
            if (warmupPromiseRef.current) return warmupPromiseRef.current;

            warmupPromiseRef.current = (async () => {
                await GetConfiguration().init();
                bumpProgress(25, taskLabel('loader.waiting', 'Loading content...'));

                GetTicker().maxFPS = GetConfiguration().getValue<number>('system.fps.max', 24);
                document.documentElement.classList.toggle(
                    'ui-no-blur',
                    !parseConfigBoolean(GetConfiguration().getValue<unknown>('ui.effects.blur', true), true)
                );
                NitroLogger.CONSOLE_ENABLED = GetConfiguration().getValue<boolean>('system.log.console', false);
                NitroLogger.LOG_DEBUG = GetConfiguration().getValue<boolean>('system.log.debug', true);
                NitroLogger.LOG_WARN = GetConfiguration().getValue<boolean>('system.log.warn', false);
                NitroLogger.LOG_ERROR = GetConfiguration().getValue<boolean>('system.log.error', false);
                NitroLogger.LOG_EVENTS = GetConfiguration().getValue<boolean>('system.log.events', false);
                NitroLogger.LOG_PACKETS = GetConfiguration().getValue<boolean>('system.log.packets', false);
                flushPixiPatchReport();

                startRenderer(width, height).catch((error) => NitroLogger.error('[LoginScreen] Renderer warmup failed', error));

                const interpolate = (value: string) => GetConfiguration().interpolate(value);
                const assetUrls = asStringArray(GetConfiguration().getValue<unknown>('preload.assets.urls')).map(interpolate);
                const loginImages = (GetConfiguration().getValue<Record<string, unknown>>('loginview', {})?.images as Record<string, string>) ?? {};
                const loginImageUrls = [
                    loginImages.background,
                    loginImages.sun,
                    loginImages.drape,
                    loginImages.left,
                    loginImages['right.repeat'],
                    loginImages.right
                ]
                    .filter(Boolean)
                    .map(interpolate);

                // Gamedata files (FurnitureData 14 MB, ExternalTexts 5 MB, FigureData…) are NOT
                // prefetched here: the responses carry no validator/Cache-Control, so a warm-up
                // fetch is never reused and every file is downloaded twice (~20 MB extra per boot,
                // plus a second 14 MB JSON.parse) while it blocks catalog icons and .nitro bundles.
                // Reinstate only once /nitro-assets is served with cache headers and stable URLs.
                loginImageUrls.forEach(preloadImage);

                const warmupTasks: { promise: Promise<any>; label: string }[] = [
                    { promise: GetAssetManager().downloadAssets(assetUrls), label: taskLabel('loading.task.assets', 'Loading game assets...') },
                    {
                        promise: GetLocalizationManager().init().then(ApplyHotelNameToTexts),
                        label: taskLabel('loading.task.localization', 'Loading translations...')
                    },
                    { promise: GetAvatarRenderManager().init(), label: taskLabel('loading.task.avatar', 'Loading wardrobe...') },
                    { promise: GetSoundManager().init(), label: taskLabel('loading.task.sounds', 'Loading sounds...') }
                ];
                let warmupDone = 0;
                const warmupStart = 25;
                const warmupSpan = 45;
                await Promise.all(
                    warmupTasks.map((t) =>
                        t.promise.then((value) => {
                            warmupDone++;
                            bumpProgress(warmupStart + Math.round((warmupSpan * warmupDone) / warmupTasks.length), t.label);
                            return value;
                        })
                    )
                );
            })();

            return warmupPromiseRef.current;
        },
        [startRenderer, bumpProgress, taskLabel]
    );

    // What the game loads before it opens the socket. None of it needs a ticket, so a client in standby runs it ahead.
    const startGameData = useCallback(() => {
        if (gameDataPromiseRef.current) return gameDataPromiseRef.current;

        gameDataPromiseRef.current = (async () => {
            await GetSessionDataManager().init();
            bumpProgress(78, taskLabel('loading.task.userdata', 'Loading user data...'));
            await GetRoomSessionManager().init();
            bumpProgress(85, taskLabel('loading.task.rooms', 'Loading rooms...'));
            await GetRoomEngine().init();
            bumpProgress(92, taskLabel('loading.task.engine', 'Loading graphics engine...'));
        })();

        return gameDataPromiseRef.current;
    }, [bumpProgress, taskLabel]);

    useEffect(() => {
        syncViewportCssVars();

        const handleViewportResize = () => syncViewportCssVars();
        const viewport = window.visualViewport;

        window.addEventListener('resize', handleViewportResize);
        viewport?.addEventListener('resize', handleViewportResize);
        viewport?.addEventListener('scroll', handleViewportResize);

        return () => {
            window.removeEventListener('resize', handleViewportResize);
            viewport?.removeEventListener('resize', handleViewportResize);
            viewport?.removeEventListener('scroll', handleViewportResize);
        };
    }, []);

    const onSessionExpired = useEffectEvent(() => showSessionExpired());

    useUiEvent(SessionEndedEvent.LOGGED_OUT, () => showSessionExpired());
    const onInitFailure = useEffectEvent(() => fallbackToLogin());

    useEffect(() => {
        const prepare = async (width: number, height: number) => {
            NitroLogger.log('[App] prepare() start', {
                hasNitroConfig: !!window.NitroConfig,
                ssoTicketInConfig: !!window.NitroConfig?.['sso.ticket'],
                hasRememberLocal: !!GetRememberLogin(),
                hasUrlSso: !!new URLSearchParams(window.location.search).get('sso')
            });

            const bootLabel = taskLabel('loader', 'Booting...');
            setLoadingProgress(0);
            setLoadingTask(bootLabel);
            bumpProgress(5, bootLabel);

            try {
                if (!window.NitroConfig) throw new Error('NitroConfig is not defined!');

                let ssoTicket = window.NitroConfig['sso.ticket'];
                if (ssoTicket) GetConfiguration().setValue('sso.ticket', ssoTicket);

                bumpProgress(10, taskLabel('loading.task.session', 'Verifying session...'));

                if (!ssoTicket || ssoTicket === '') {
                    let configInitError: unknown = null;
                    try {
                        await GetConfiguration().init();
                    } catch (e) {
                        configInitError = e;
                    }

                    const rawLoginEnabled = GetConfiguration().getValue<unknown>('login.screen.enabled', false);
                    const loginScreenEnabled = rawLoginEnabled === true || rawLoginEnabled === 'true' || rawLoginEnabled === 1;

                    console.warn('[App] no SSO path — login gate', {
                        configInitError: configInitError ? String((configInitError as Error)?.message ?? configInitError) : null,
                        rawLoginEnabled,
                        rawLoginEnabledType: typeof rawLoginEnabled,
                        loginScreenEnabled
                    });

                    if (configInitError) {
                        NitroLogger.error('[LoginScreen] Failed to load renderer-config.json — cannot resolve login.screen.enabled', configInitError);
                    }

                    if (standbyRef.current && !configInitError) {
                        // The embedding page decides who enters: a remembered login would connect before it asks.
                        setIsReady(false);
                        setShowLogin(false);
                        const encodersAsked = warmHandshake(navigator.mediaCapabilities);
                        void warmAudio(new Audio());
                        startWarmup(width, height)
                            .then(() => startRenderer(width, height))
                            .then(() => startGameData())
                            .then(() => {
                                tellStandbyHost(standbyLoadedMessage());

                                return Promise.all([encodersAsked, warmFonts(document, whenIdle)]);
                            })
                            // Encoders and fonts are what makes the fingerprint slow: with both asked for it is taken here, not after the click.
                            .then(() => whenIdle(() => GetCommunication().prepareHandshake()))
                            .catch((error) => NitroLogger.error('[Standby] Warmup failed', error));
                        awaitStandbyTicket();
                        return;
                    }

                    if (loginScreenEnabled) {
                        const rememberedSsoTicket = await tryRememberLogin();

                        if (rememberedSsoTicket) {
                            ssoTicket = rememberedSsoTicket;
                            applySsoTicket(rememberedSsoTicket);
                            setShowLogin(false);
                        } else {
                            setIsReady(false);
                            setShowLogin(true);
                            startWarmup(width, height).catch((error) => NitroLogger.error('[LoginScreen] Warmup failed', error));
                            return;
                        }
                    } else {
                        if (configInitError) {
                            setHomeUrl(window.location.origin + '/');
                            setErrorMessage(`Unable to load renderer-config.json.\n${String((configInitError as Error)?.message ?? configInitError)}`);
                            setIsReady(false);
                            setShowLogin(false);
                            setIsEnteringHotel(false);
                            return;
                        }

                        onSessionExpired();
                        return;
                    }
                }

                const renderer = await startRenderer(width, height);
                bumpProgress(20, taskLabel('loading.task.renderer', 'Initializing renderer...'));

                await startWarmup(width, height);
                bumpProgress(70, taskLabel('loading.task.startsession', 'Starting session...'));

                if (!gameInitPromiseRef.current) {
                    gameInitPromiseRef.current = (async () => {
                        await startGameData();
                        await GetCommunication().init();
                        bumpProgress(98, taskLabel('generic.reconnecting', 'Connecting to server...'));
                    })();
                }

                await gameInitPromiseRef.current;

                if (!bootstrapDoneRef.current) {
                    bootstrapDoneRef.current = true;
                    if (LegacyExternalInterface.available) LegacyExternalInterface.call('legacyTrack', 'authentication', 'authok', []);
                    HabboWebTools.sendHeartBeat();
                }

                if (heartbeatIntervalRef.current !== null) window.clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = window.setInterval(() => HabboWebTools.sendHeartBeat(), 10000);

                if (rememberRotateIntervalRef.current !== null) window.clearInterval(rememberRotateIntervalRef.current);

                const rotateMinutes = Math.max(1, Number(GetConfiguration().getValue<unknown>('login.remember.rotate.interval.minutes', 15)) || 15);
                if (GetRememberLogin()?.token?.length)
                    rememberRotateIntervalRef.current = window.setInterval(() => rotateRememberLogin(), rotateMinutes * 60 * 1000);

                if (!tickersStartedRef.current) {
                    tickersStartedRef.current = true;
                    GetTicker().add((ticker) => GetRoomEngine().update(ticker));
                    GetTicker().add((ticker) => renderer.render(GetStage()));
                    GetTicker().add((ticker) => GetTexturePool().run());
                }

                bumpProgress(100, taskLabel('onboarding.button.ready', 'Ready!'));
                setIsReady(true);
                setShowLogin(false);
                setIsEnteringHotel(false);
            } catch (err) {
                NitroLogger.error('[App] Initialization failed — falling back to login', err);
                onInitFailure();
            }
        };

        if (lastPrepareTriggerRef.current === prepareTrigger) return;
        lastPrepareTriggerRef.current = prepareTrigger;

        const { width, height } = getViewportDimensions();

        prepare(width, height);

        return () => {
            if (heartbeatIntervalRef.current !== null) window.clearInterval(heartbeatIntervalRef.current);
            if (rememberRotateIntervalRef.current !== null) window.clearInterval(rememberRotateIntervalRef.current);
        };
    }, [
        prepareTrigger,
        startWarmup,
        startRenderer,
        startGameData,
        tryRememberLogin,
        applySsoTicket,
        awaitStandbyTicket,
        rotateRememberLogin,
        bumpProgress,
        taskLabel
    ]);

    if (emulatorProblem) return <EmulatorUnreachableView problem={emulatorProblem} />;

    return (
        <Base fit overflow="hidden" className={`nitro-app-root ${!(devicePixelRatio % 1) ? 'image-rendering-pixelated' : ''}`}>
            {!isReady && !showLogin && (
                <LoadingView isError={errorMessage.length > 0} message={errorMessage} homeUrl={homeUrl} progress={loadingProgress} currentTask={loadingTask} />
            )}
            {!isReady && showLogin && <LoginView onAuthenticated={handleAuthenticated} isEntering={isEnteringHotel} />}
            {isReady && (
                <SharedHookRegistry fallback={<LoadingView message="Loading…" />}>
                    <MainView />
                    <ReconnectView />
                    <HotelShown onShown={settleStandby} />
                </SharedHookRegistry>
            )}
            <Base id="draggable-windows-container" />
        </Base>
    );
};
