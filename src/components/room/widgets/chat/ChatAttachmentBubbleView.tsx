import { FC, useEffect, useRef, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { ChatAttachment, formatSeconds } from '../chat-input/chatAttachment.helpers';

interface ChatAttachmentBubbleViewProps {
    attachment: ChatAttachment;
}

const GifBubble: FC<{ url: string }> = ({ url }) => {
    const [failed, setFailed] = useState(false);

    if (failed) return <span className="swf-chat-attachment-fallback">{localizeWithFallback('chat.attachments.gif.title', 'Invia una GIF')}</span>;

    return (
        <span className="swf-chat-gif">
            <img
                src={url}
                alt="GIF"
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setFailed(true)}
                onClick={(event) => event.stopPropagation()}
            />
        </span>
    );
};

const VoiceBubble: FC<{ url: string }> = ({ url }) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [playing, setPlaying] = useState(false);
    const [duration, setDuration] = useState(0);
    const [position, setPosition] = useState(0);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const audio = audioRef.current;

        if (!audio) return;

        // MediaRecorder writes no duration into the WebM header: forcing a seek
        // past the end makes the browser scan the file and report a real one.
        let probing = false;
        const onTime = () => {
            if (!probing) setPosition(audio.currentTime);
        };
        const onMeta = () => {
            if (Number.isFinite(audio.duration)) {
                setDuration(audio.duration);

                if (probing) {
                    probing = false;
                    audio.currentTime = 0;
                }

                return;
            }

            if (!probing) {
                probing = true;
                audio.currentTime = 1e101;
            }
        };
        const onEnd = () => {
            setPlaying(false);
            setPosition(0);
        };
        const onPause = () => setPlaying(false);
        const onPlay = () => setPlaying(true);
        const onError = () => setFailed(true);

        audio.addEventListener('timeupdate', onTime);
        audio.addEventListener('loadedmetadata', onMeta);
        audio.addEventListener('durationchange', onMeta);
        audio.addEventListener('ended', onEnd);
        audio.addEventListener('pause', onPause);
        audio.addEventListener('play', onPlay);
        audio.addEventListener('error', onError);

        return () => {
            audio.removeEventListener('timeupdate', onTime);
            audio.removeEventListener('loadedmetadata', onMeta);
            audio.removeEventListener('durationchange', onMeta);
            audio.removeEventListener('ended', onEnd);
            audio.removeEventListener('pause', onPause);
            audio.removeEventListener('play', onPlay);
            audio.removeEventListener('error', onError);
            audio.pause();
        };
    }, []);

    const toggle = (event: React.MouseEvent) => {
        event.stopPropagation();

        const audio = audioRef.current;

        if (!audio) return;

        if (audio.paused) audio.play().catch(() => setFailed(true));
        else audio.pause();
    };

    const seek = (event: React.MouseEvent<HTMLSpanElement>) => {
        event.stopPropagation();

        const audio = audioRef.current;

        if (!audio || !duration) return;

        const rect = event.currentTarget.getBoundingClientRect();
        audio.currentTime = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * duration;
    };

    if (failed)
        return <span className="swf-chat-attachment-fallback">{localizeWithFallback('chat.attachments.voice.unavailable', 'Vocale non disponibile')}</span>;

    const progress = duration ? Math.min(100, (position / duration) * 100) : 0;

    return (
        <span className="swf-chat-voice-player">
            <audio ref={audioRef} src={url} preload="metadata" />
            <button
                type="button"
                className={`swf-chat-voice-player-toggle${playing ? ' is-playing' : ''}`}
                aria-label={playing ? localizeWithFallback('generic.pause', 'Pausa') : localizeWithFallback('generic.play', 'Riproduci')}
                onClick={toggle}
            >
                {playing ? (
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        <rect x="6" y="5" width="4" height="14" rx="1" />
                        <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        <path d="M8 5.5v13l10-6.5Z" />
                    </svg>
                )}
            </button>
            <span className="swf-chat-voice-player-track" onClick={seek}>
                <span className="swf-chat-voice-player-fill" style={{ width: `${progress}%` }} />
            </span>
            <span className="swf-chat-voice-player-time">{formatSeconds(playing || position > 0 ? position : duration)}</span>
        </span>
    );
};

export const ChatAttachmentBubbleView: FC<ChatAttachmentBubbleViewProps> = ({ attachment }) => {
    if (attachment.kind === 'gif') return <GifBubble url={attachment.url} />;

    return <VoiceBubble url={attachment.url} />;
};
