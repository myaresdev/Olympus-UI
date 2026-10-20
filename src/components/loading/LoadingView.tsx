import { GetConfiguration } from '@olympus/renderer';
import { FC, useMemo } from 'react';
import { LoadingLogo, LoadingScene } from './LoadingScene';

interface LoadingViewProps {
    isError?: boolean;
    message?: string;
    homeUrl?: string;
    progress?: number;
    currentTask?: string;
}

const resolveConfigUrl = (key: string): string => {
    try {
        const raw = GetConfiguration().getValue<string>(key, '');
        if (!raw) return '';

        const interpolated = GetConfiguration().interpolate(raw) || raw;
        return interpolated;
    } catch {
        return '';
    }
};

const resolveConfigString = (key: string, fallback = ''): string => {
    try {
        const raw = GetConfiguration().getValue<string>(key, '');
        if (!raw) return fallback;
        return raw;
    } catch {
        return fallback;
    }
};

export const LoadingView: FC<LoadingViewProps> = (props) => {
    const { isError = false, message = '', homeUrl = '', progress, currentTask = '' } = props;

    const customLogoUrl = useMemo(() => resolveConfigUrl('loading.logo.url'), []);
    const customBackground = useMemo(() => resolveConfigString('loading.background', ''), []);
    const progressBarColor = useMemo(() => resolveConfigString('loading.progress.color', ''), []);

    const clampedProgress = typeof progress === 'number' && Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : null;

    return (
        <div
            className={`nitro-loading${customBackground ? ' nitro-loading--custom' : ''}`}
            style={customBackground ? { background: customBackground } : undefined}
        >
            <LoadingScene />
            {isError && message && message.length ? (
                <>
                    <LoadingLogo src={customLogoUrl || undefined} />
                    <div className="nitro-loading__error" role="alert">
                        <div className="nitro-loading__error-message">{message}</div>
                        {homeUrl && (
                            <a href={homeUrl} className="nitro-loading__home">
                                Torna all'hotel
                            </a>
                        )}
                    </div>
                </>
            ) : (
                <>
                    <LoadingLogo src={customLogoUrl || undefined} message={message} />
                    {clampedProgress !== null && (
                        <div className="nitro-loading__progress">
                            <div className="nitro-loading__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clampedProgress}>
                                <div
                                    className="nitro-loading__bar-fill"
                                    style={{ width: `${clampedProgress}%`, ...(progressBarColor ? { background: progressBarColor } : {}) }}
                                />
                                <div className="nitro-loading__bar-label">{clampedProgress}%</div>
                            </div>
                            <div className="nitro-loading__task">{currentTask}</div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};
