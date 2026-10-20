import { FC, useEffect, useRef, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { formatSeconds, MAX_VOICE_SECONDS } from './chatAttachment.helpers';

interface ChatInputVoiceRecorderViewProps {
    notice?: string;
    onCancel: () => void;
    onSend: (recording: Blob) => void;
}

const BAR_COUNT = 40;
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm'];

const pickMimeType = (): string => MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) || '';

const DENIAL_TEXT: Record<string, [string, string]> = {
    NotAllowedError: ['chat.attachments.voice.blocked', "Permesso microfono negato: sbloccalo dal lucchetto accanto all'indirizzo"],
    SecurityError: ['chat.attachments.voice.blocked', "Permesso microfono negato: sbloccalo dal lucchetto accanto all'indirizzo"],
    NotFoundError: ['chat.attachments.voice.nodevice', 'Nessun microfono trovato'],
    DevicesNotFoundError: ['chat.attachments.voice.nodevice', 'Nessun microfono trovato'],
    NotReadableError: ['chat.attachments.voice.busy', 'Microfono occupato da un altro programma']
};

const denialText = (errorName: string): string => {
    const [key, fallback] = DENIAL_TEXT[errorName] || ['chat.attachments.voice.denied', 'Microfono non disponibile'];

    return localizeWithFallback(key, fallback);
};

/**
 * Sits on the chat bar like the :command popover: a live waveform, the elapsed
 * time, cancel and the red record/send button. Recording starts as soon as
 * the microphone is granted; the button then sends, ESC or x discards.
 * Hard stop at MAX_VOICE_SECONDS so a forgotten recorder never exceeds the
 * server's byte budget.
 */
export const ChatInputVoiceRecorderView: FC<ChatInputVoiceRecorderViewProps> = ({ notice = '', onCancel, onSend }) => {
    const [state, setState] = useState<'requesting' | 'recording' | 'denied' | 'done'>('requesting');
    const [denial, setDenial] = useState('');
    const [elapsed, setElapsed] = useState(0);
    const [levels, setLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(0));
    const recorderRef = useRef<MediaRecorder>(null);
    const streamRef = useRef<MediaStream>(null);
    const chunksRef = useRef<Blob[]>([]);
    const resolveRef = useRef<'send' | 'cancel'>('cancel');
    const onSendRef = useRef(onSend);
    const onCancelRef = useRef(onCancel);

    onSendRef.current = onSend;
    onCancelRef.current = onCancel;

    useEffect(() => {
        let cancelled = false;
        let audioContext: AudioContext = null;
        let frame = 0;
        let timer = 0;
        let stopTimer = 0;

        const cleanup = () => {
            window.cancelAnimationFrame(frame);
            window.clearInterval(timer);
            window.clearTimeout(stopTimer);
            audioContext?.close().catch(() => undefined);
            streamRef.current?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        };

        navigator.mediaDevices
            .getUserMedia({ audio: true })
            .then((stream) => {
                if (cancelled) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                streamRef.current = stream;

                const mimeType = pickMimeType();
                const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 });

                chunksRef.current = [];
                recorder.ondataavailable = (event) => {
                    if (event.data && event.data.size) chunksRef.current.push(event.data);
                };
                recorder.onstop = () => {
                    setState('done');

                    if (resolveRef.current === 'send') {
                        onSendRef.current(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }));
                    }
                };
                recorder.start(250);
                recorderRef.current = recorder;

                audioContext = new AudioContext();
                const analyser = audioContext.createAnalyser();
                analyser.fftSize = 256;
                audioContext.createMediaStreamSource(stream).connect(analyser);
                const samples = new Uint8Array(analyser.frequencyBinCount);

                const draw = () => {
                    analyser.getByteTimeDomainData(samples);

                    let peak = 0;
                    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i] - 128) / 128);

                    setLevels((previous) => [...previous.slice(1), Math.min(1, peak * 1.6)]);
                    frame = window.requestAnimationFrame(draw);
                };

                const startedAt = Date.now();
                timer = window.setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 200);
                stopTimer = window.setTimeout(() => {
                    resolveRef.current = 'send';
                    recorder.stop();
                }, MAX_VOICE_SECONDS * 1000);

                setState('recording');
                draw();
            })
            .catch((error: unknown) => {
                if (cancelled) return;

                const name = error instanceof Error ? error.name : String(error);

                console.warn('[chat voice] getUserMedia failed:', name, error);
                setDenial(denialText(name));
                setState('denied');
            });

        return () => {
            cancelled = true;
            cleanup();

            const recorder = recorderRef.current;
            if (recorder && recorder.state !== 'inactive') {
                if (resolveRef.current !== 'send') recorder.onstop = null;
                recorder.stop();
            }
            recorderRef.current = null;
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCancelRef.current();
        };

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const finish = () => {
        const recorder = recorderRef.current;

        if (!recorder || recorder.state === 'inactive' || elapsed < 0.5) return;

        resolveRef.current = 'send';
        recorder.stop();
        streamRef.current?.getTracks().forEach((track) => track.stop());
    };

    return (
        <div className="swf-chat-voice" role="dialog" aria-label={localizeWithFallback('chat.attachments.voice.title', 'Messaggio vocale')}>
            <button
                type="button"
                className="swf-chat-voice-cancel"
                aria-label={localizeWithFallback('generic.cancel', 'Annulla')}
                title={localizeWithFallback('generic.cancel', 'Annulla')}
                onClick={onCancel}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                    <path d="m6 6 12 12M18 6 6 18" />
                </svg>
            </button>
            <div className="swf-chat-voice-wave" aria-hidden>
                {levels.map((level, index) => (
                    <span key={index} className="swf-chat-voice-bar" style={{ height: `${Math.max(8, Math.round(level * 100))}%` }} />
                ))}
            </div>
            <span className={`swf-chat-voice-time${state === 'recording' ? ' is-live' : ''}`}>{formatSeconds(elapsed)}</span>
            {state === 'denied' && <span className="swf-chat-voice-notice">{denial}</span>}
            {notice && <span className="swf-chat-voice-notice">{notice}</span>}
            <button
                type="button"
                className={`swf-chat-voice-record${state === 'recording' ? ' is-live' : ''}`}
                aria-label={localizeWithFallback('chat.attachments.voice.send', 'Invia il vocale')}
                title={localizeWithFallback('chat.attachments.voice.send', 'Invia il vocale')}
                disabled={state !== 'recording'}
                onClick={finish}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="9" y="3" width="6" height="12" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
                </svg>
            </button>
        </div>
    );
};
