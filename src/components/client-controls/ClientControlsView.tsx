import { FC, useCallback, useEffect, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { useSessionInfo } from '../../hooks';
import { armAutoFullscreen, fullscreenDocument, isFullscreen, ONLINE_COUNT_INTERVAL_MS, onlineCountUrl, parseOnlineCount, reloadClient, toggleFullscreen } from './clientControls';

const STROKE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: 2.2 } as const;

const Glyph: FC<{ icon: 'reload' | 'enter' | 'exit' | 'users' }> = ({ icon }) => (
    <svg aria-hidden="true" className="client-controls__glyph" height={18} viewBox="0 0 24 24" width={18}>
        {icon === 'reload' && (
            <>
                <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" {...STROKE} />
                <path d="M19.5 3.5v4.2h-4.2" {...STROKE} />
            </>
        )}
        {icon === 'enter' && <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" {...STROKE} />}
        {icon === 'exit' && <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" {...STROKE} />}
        {icon === 'users' && (
            <>
                <circle cx="12" cy="8" r="3.6" fill="currentColor" />
                <path d="M4.5 20a7.5 7.5 0 0 1 15 0Z" fill="currentColor" />
            </>
        )}
    </svg>
);

/**
 * The client page's own controls (reload, fullscreen, users online), moved from the
 * CMS page into the UI so they share its look and give way to the windows. The
 * CMS "home" button is gone: the purse's logout already leaves the hotel.
 */
export const ClientControlsView: FC<{}> = () => {
    const { userInfo = null } = useSessionInfo();
    const [onlineCount, setOnlineCount] = useState<number | null>(null);
    const [fullscreen, setFullscreen] = useState(() => isFullscreen());

    useEffect(() => {
        const controller = new AbortController();
        const url = onlineCountUrl();
        const refresh = async () => {
            try {
                const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });

                if (!response.ok) return;

                setOnlineCount(parseOnlineCount(await response.json()));
            } catch {
                /* the CMS is optional: keep the last count */
            }
        };

        refresh();

        const timer = window.setInterval(refresh, ONLINE_COUNT_INTERVAL_MS);

        return () => {
            controller.abort();
            window.clearInterval(timer);
        };
    }, []);

    useEffect(() => {
        const doc = fullscreenDocument();
        const update = () => setFullscreen(isFullscreen());

        doc.addEventListener('fullscreenchange', update);

        return () => doc.removeEventListener('fullscreenchange', update);
    }, []);

    useEffect(() => {
        if (!window.matchMedia('(pointer: coarse)').matches) return;

        return armAutoFullscreen();
    }, []);

    const onReload = useCallback(() => reloadClient(), []);
    const onFullscreen = useCallback(() => void toggleFullscreen(), []);

    if (!userInfo) return null;

    const fullscreenLabel = fullscreen
        ? localizeWithFallback('client.fullscreen.exit', 'Exit fullscreen')
        : localizeWithFallback('client.fullscreen.enter', 'Fullscreen');

    return (
        <div className="client-controls">
            <button aria-label={localizeWithFallback('client.reload', 'Reload client')} className="client-controls__pill" title={localizeWithFallback('client.reload', 'Reload client')} type="button" onClick={onReload}>
                <Glyph icon="reload" />
            </button>
            <button aria-label={fullscreenLabel} className="client-controls__pill" title={fullscreenLabel} type="button" onClick={onFullscreen}>
                <Glyph icon={fullscreen ? 'exit' : 'enter'} />
            </button>
            {onlineCount !== null && (
                <div className="client-controls__pill client-controls__pill--online" title={localizeWithFallback('client.online', 'Users online')}>
                    <Glyph icon="users" />
                    <span className="client-controls__count">{onlineCount}</span>
                </div>
            )}
        </div>
    );
};
