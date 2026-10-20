import { AddLinkEventTracker, GetSoundManager, ILinkEventTracker, ITraxEditorSong, RemoveLinkEventTracker, SoundManagerEvent } from '@olympus/renderer';
import { FC, MouseEvent, PointerEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { GetDiskColor, localizeWithFallback } from '../../api';
import { GetTraxCartridgeUrl } from '../../assets/images/trax';
import { Column, Flex, LayoutCurrencyIcon } from '../../common';
import { useNitroEvent, usePurse, useTraxEditor } from '../../hooks';
import { NitroCard, NitroInput } from '../../layout';
import {
    CreateEmptyChannels,
    ITraxPlacement,
    ParseTraxSong,
    SerializeTraxSong,
    TRAX_CHANNEL_COUNT,
    TRAX_DEFAULT_UNITS,
    TRAX_MAX_UNITS,
    TRAX_MIN_UNITS,
    TraxChannels
} from './TraxSongData';
import { GetTraxSampleId, GetTraxSoundSetForSample, TraxSoundSets } from './TraxSoundSets';

const CELL_WIDTH = 22;
const CARTRIDGES_PER_PAGE = 8;
const RACK_PAGES = Math.ceil(TraxSoundSets.length / CARTRIDGES_PER_PAGE);

const CHANNEL_COLORS = ['#e0433c', '#3f8fe0', '#43c243', '#e0c23c'];
const DEFAULT_SLOT_SETS = [1, 2, 3, 4];
const ERROR_TEXTS: Record<number, [string, string]> = {
    1: ['trax.editor.error.disabled', 'The song editor is disabled on this hotel.'],
    2: ['trax.editor.error.limit', 'You already own the maximum number of songs.'],
    3: ['trax.editor.error.currency', 'You can not afford a new song.'],
    4: ['trax.editor.error.invalid', 'This song could not be saved. Try shortening it.'],
    5: ['trax.editor.error.notfound', 'This song no longer exists.']
};

const formatStamp = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface MachineButtonProps {
    title?: string;
    disabled?: boolean;
    accent?: string;
    onClick: () => void;
    children?: ReactNode;
}

const MachineButton: FC<MachineButtonProps> = ({ title = undefined, disabled = false, accent = undefined, onClick, children = null }) => (
    <button
        title={title}
        disabled={disabled}
        onClick={onClick}
        type="button"
        className="ui-pill ui-pill--sm trax-editor__key"
        style={accent ? { background: accent, color: '#ffffff', boxShadow: `inset 0 0 0 2px rgba(255, 255, 255, .45), 0 6px 18px ${accent}66` } : undefined}
    >
        {children}
    </button>
);

export const TraxEditorView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [editingSongId, setEditingSongId] = useState(-1);
    const [songName, setSongName] = useState('');
    const [channels, setChannels] = useState<TraxChannels>(CreateEmptyChannels);
    const [songLength, setSongLength] = useState(TRAX_DEFAULT_UNITS);
    const [slotSets, setSlotSets] = useState<number[]>(DEFAULT_SLOT_SETS);
    const [slotSamples, setSlotSamples] = useState<number[]>([0, 0, 0, 0]);
    const [activeSlot, setActiveSlot] = useState(0);
    const [rackPage, setRackPage] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const [hoverCell, setHoverCell] = useState<{ channel: number; unit: number } | null>(null);
    const [playheadUnit, setPlayheadUnit] = useState(0);
    const pendingBuyRef = useRef(false);
    const { songs, maxSongs, costCurrency, costAmount, lastError, loaded, requestSongs, buySong, saveSong, deleteSong, clearError } = useTraxEditor();
    const { getCurrencyAmount } = usePurse();

    const canAfford = costAmount <= 0 || getCurrencyAmount(costCurrency) >= costAmount;

    const isPlayingRef = useRef(false);
    const playheadRef = useRef<HTMLDivElement | null>(null);
    const playheadRafRef = useRef(0);
    const playheadUnitRef = useRef(0);
    const previewTokenRef = useRef(0);

    const movePlayhead = useCallback((unit: number) => {
        playheadUnitRef.current = unit;
        setPlayheadUnit(unit);

        if (playheadRef.current) playheadRef.current.style.left = `${unit * CELL_WIDTH}px`;
    }, []);

    const stopPlayhead = useCallback(() => {
        cancelAnimationFrame(playheadRafRef.current);

        if (playheadRef.current) playheadRef.current.style.left = `${playheadUnitRef.current * CELL_WIDTH}px`;
    }, []);

    const startPlayhead = useCallback((startUnit: number, totalUnits: number) => {
        const startedAt = performance.now();

        const step = () => {
            const units = startUnit + (performance.now() - startedAt) / 2000;
            const node = playheadRef.current;

            if (node) node.style.left = `${Math.min(units, totalUnits) * CELL_WIDTH}px`;

            if (units < totalUnits) playheadRafRef.current = requestAnimationFrame(step);
        };

        cancelAnimationFrame(playheadRafRef.current);
        playheadRafRef.current = requestAnimationFrame(step);
    }, []);

    const stopAudition = useCallback(() => {
        GetSoundManager().musicController?.stopSamplePreview();
    }, []);

    const stopPreview = useCallback(() => {
        previewTokenRef.current++;

        if (isPlayingRef.current) GetSoundManager().musicController?.stopPreview();

        isPlayingRef.current = false;
        setIsPlaying(false);
        stopPlayhead();
    }, [stopPlayhead]);

    const hideEditor = useCallback(() => {
        stopAudition();
        stopPreview();
        setIsVisible(false);
    }, [stopAudition, stopPreview]);

    const openSong = useCallback(
        (song: ITraxEditorSong) => {
            stopPreview();
            clearError();

            const parsed = ParseTraxSong(song.data);
            const nextSets = [...DEFAULT_SLOT_SETS];

            parsed.channels.forEach((placements, index) => {
                if (placements.length) nextSets[index] = GetTraxSoundSetForSample(placements[0].sampleId);
            });

            setEditingSongId(song.id);
            setSongName(song.name);
            setChannels(parsed.channels);
            setSongLength(parsed.songLength);
            setSlotSets(nextSets);
            setSlotSamples([0, 0, 0, 0]);
            setActiveSlot(0);
            setIsDirty(false);
            movePlayhead(0);
        },
        [stopPreview, clearError, movePlayhead]
    );

    useEffect(() => {
        if (!pendingBuyRef.current || !songs.length) return;

        pendingBuyRef.current = false;
        openSong(songs[songs.length - 1]);
    }, [songs, openSong]);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');
                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        hideEditor();
                        return;
                }
            },
            eventUrlPrefix: 'trax-editor/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [hideEditor]);

    useEffect(() => {
        if (isVisible) requestSongs();
    }, [isVisible, requestSongs]);

    useEffect(
        () => () => {
            cancelAnimationFrame(playheadRafRef.current);

            if (isPlayingRef.current) GetSoundManager().musicController?.stopPreview();

            GetSoundManager().musicController?.stopSamplePreview();
        },
        []
    );

    useNitroEvent<SoundManagerEvent>(SoundManagerEvent.TRAX_SONG_COMPLETE, () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        stopPlayhead();
    });

    const auditionSample = useCallback((sampleId: number) => {
        void GetSoundManager()
            .musicController?.previewSample(sampleId)
            .catch(() => {});
    }, []);

    const loadCartridge = useCallback(
        (cd: number) => {
            setSlotSets((prev) => {
                const next = [...prev];

                next[activeSlot] = cd;

                return next;
            });
            setSlotSamples((prev) => {
                const next = [...prev];

                next[activeSlot] = 0;

                return next;
            });
        },
        [activeSlot]
    );

    const selectSample = useCallback(
        (slot: number, sampleIndex: number) => {
            setActiveSlot(slot);
            setSlotSamples((prev) => {
                const next = [...prev];

                next[slot] = sampleIndex;

                return next;
            });

            if (!isPlayingRef.current) auditionSample(GetTraxSampleId(slotSets[slot], sampleIndex));
        },
        [slotSets, auditionSample]
    );

    const placeSample = useCallback(
        (channel: number, unit: number) => {
            const cd = slotSets[channel];
            const set = TraxSoundSets[cd - 1];
            const sampleIndex = slotSamples[channel];
            const sampleId = GetTraxSampleId(cd, sampleIndex);
            const length = Math.max(1, set?.sampleLengths[sampleIndex] ?? 1);

            if (unit + length > TRAX_MAX_UNITS) return;

            setChannels((prev) => {
                const next = prev.map((placements) => [...placements]);

                next[channel] = next[channel].filter((p) => p.position + p.length <= unit || p.position >= unit + length);
                next[channel].push({ position: unit, sampleId, length });

                return next;
            });
            setSongLength((prev) => Math.max(prev, unit + length));
            setIsDirty(true);
        },
        [slotSets, slotSamples]
    );

    const removePlacement = useCallback((channel: number, placement: ITraxPlacement) => {
        setChannels((prev) => {
            const next = prev.map((placements) => [...placements]);

            next[channel] = next[channel].filter((p) => p !== placement);

            return next;
        });
        setIsDirty(true);
    }, []);

    const shiftSong = useCallback((delta: number) => {
        setChannels((prev) =>
            prev.map((placements) =>
                placements.map((p) => ({ ...p, position: p.position + delta })).filter((p) => p.position >= 0 && p.position + p.length <= TRAX_MAX_UNITS)
            )
        );
        setIsDirty(true);
    }, []);

    const clearSong = useCallback(() => {
        setChannels(CreateEmptyChannels());
        setIsDirty(true);
    }, []);

    const onChannelClick = useCallback(
        (event: MouseEvent<HTMLDivElement>, channel: number) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const unit = Math.floor((event.clientX - rect.left) / CELL_WIDTH);

            if (unit < 0 || unit >= songLength) return;

            placeSample(channel, unit);
        },
        [placeSample, songLength]
    );

    const onChannelMouseMove = useCallback(
        (event: MouseEvent<HTMLDivElement>, channel: number) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const unit = Math.floor((event.clientX - rect.left) / CELL_WIDTH);

            if (unit < 0 || unit >= songLength) {
                setHoverCell(null);
                return;
            }

            setHoverCell((prev) => (prev && prev.channel === channel && prev.unit === unit ? prev : { channel, unit }));
        },
        [songLength]
    );

    const startPreviewAt = useCallback(
        (startUnit: number) => {
            if (isPlayingRef.current) GetSoundManager().musicController?.stopPreview();

            const token = ++previewTokenRef.current;

            isPlayingRef.current = true;
            setIsPlaying(true);
            void GetSoundManager()
                .musicController?.previewTraxData(SerializeTraxSong(channels, songLength), startUnit * 2)
                .then(() => {
                    if (isPlayingRef.current && previewTokenRef.current === token) startPlayhead(startUnit, songLength);
                })
                .catch(() => {
                    if (previewTokenRef.current !== token) return;

                    isPlayingRef.current = false;
                    setIsPlaying(false);
                    stopPlayhead();
                });
        },
        [startPlayhead, stopPlayhead, channels, songLength]
    );

    const togglePreview = useCallback(() => {
        stopAudition();

        if (isPlaying) {
            stopPreview();
            return;
        }

        startPreviewAt(Math.min(playheadUnit, Math.max(0, songLength - 1)));
    }, [isPlaying, stopAudition, stopPreview, startPreviewAt, songLength, playheadUnit]);

    const scrubbingRef = useRef(false);
    const scrubWasPlayingRef = useRef(false);

    const scrubToPointer = useCallback(
        (event: PointerEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const unit = Math.min(songLength - 1, Math.max(0, Math.floor((event.clientX - rect.left) / CELL_WIDTH)));

            movePlayhead(unit);
        },
        [songLength, movePlayhead]
    );

    const scrubPointerDown = useCallback(
        (event: PointerEvent<HTMLDivElement>) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            scrubbingRef.current = true;
            scrubWasPlayingRef.current = isPlayingRef.current;
            stopPlayhead();
            scrubToPointer(event);
        },
        [stopPlayhead, scrubToPointer]
    );

    const scrubPointerMove = useCallback(
        (event: PointerEvent<HTMLDivElement>) => {
            if (scrubbingRef.current) scrubToPointer(event);
        },
        [scrubToPointer]
    );

    const scrubPointerUp = useCallback(
        (event: PointerEvent<HTMLDivElement>) => {
            if (!scrubbingRef.current) return;

            scrubbingRef.current = false;

            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);

            if (scrubWasPlayingRef.current && isPlayingRef.current) startPreviewAt(playheadUnitRef.current);
        },
        [startPreviewAt]
    );

    const rewindPlayhead = useCallback(() => {
        stopPlayhead();
        movePlayhead(0);

        if (isPlayingRef.current) startPreviewAt(0);
    }, [stopPlayhead, movePlayhead, startPreviewAt]);

    const saveCurrentSong = useCallback(() => {
        if (editingSongId < 0) return;

        saveSong(editingSongId, songName, SerializeTraxSong(channels, songLength));
        setIsDirty(false);
    }, [editingSongId, songName, channels, songLength, saveSong]);

    const deleteCurrentSong = useCallback(() => {
        if (editingSongId < 0) return;

        stopPreview();
        deleteSong(editingSongId);
        setEditingSongId(-1);
    }, [editingSongId, deleteSong, stopPreview]);

    const buyNewSong = useCallback(() => {
        pendingBuyRef.current = true;
        buySong(localizeWithFallback('trax.editor.new.song.name', 'My new song'));
    }, [buySong]);

    if (!isVisible) return null;

    const emptySlots = Math.max(0, maxSongs - songs.length);
    const rackCartridges = TraxSoundSets.slice(rackPage * CARTRIDGES_PER_PAGE, (rackPage + 1) * CARTRIDGES_PER_PAGE);
    return (
        <NitroCard className="trax-editor ui-flat w-[920px] max-w-[98vw]" uniqueKey="trax-editor">
            <NitroCard.Header headerText={localizeWithFallback('trax.editor.title', 'Trax Machine')} onCloseClick={hideEditor} />
            <NitroCard.Content>
                <div className="trax-editor__layout">
                    <div className="trax-editor__library">
                        <div className="ui-pane__title">{localizeWithFallback('trax.editor.my.songs', 'Le mie canzoni')}</div>
                        {loaded &&
                            songs.map((song) => {
                                const isOpen = editingSongId === song.id;
                                const diskColor = GetDiskColor(song.data);

                                return (
                                    <button
                                        key={song.id}
                                        type="button"
                                        onClick={() => openSong(song)}
                                        className={`ui-row ui-row--click trax-editor__song${isOpen ? ' is-active' : ''}`}
                                    >
                                        <span
                                            className="trax-editor__disk"
                                            style={{
                                                background: `radial-gradient(circle at center, #20262b 0 5px, rgba(255, 255, 255, 0.55) 5px 6px, ${diskColor} 6px 100%)`
                                            }}
                                        />
                                        <span className="ui-row__copy">
                                            <span className="ui-row__title truncate">{song.name}</span>
                                            <span className="ui-row__desc">♪ {formatStamp(song.length)}</span>
                                        </span>
                                        {isOpen && <span className="ui-row__chevron">▶</span>}
                                    </button>
                                );
                            })}
                        {loaded &&
                            Array.from({ length: emptySlots }, (_, index) =>
                                index === 0 ? (
                                    <button
                                        key={`empty-${index}`}
                                        type="button"
                                        className="ui-pill ui-pill--accent ui-pill--wide trax-editor__buy"
                                        disabled={!canAfford}
                                        onClick={buyNewSong}
                                    >
                                        <span>{localizeWithFallback('trax.editor.buy.song', 'Nuova canzone')}</span>
                                        {costAmount > 0 && (
                                            <>
                                                <span>{costAmount}</span>
                                                <LayoutCurrencyIcon type={costCurrency} />
                                            </>
                                        )}
                                    </button>
                                ) : (
                                    <div key={`empty-${index}`} className="ui-row ui-row--muted trax-editor__song">
                                        <span className="trax-editor__disk trax-editor__disk--empty" />
                                        <span className="ui-row__desc">{localizeWithFallback('trax.editor.empty.slot', 'Slot libero')}</span>
                                    </div>
                                )
                            )}
                        {!!lastError && <div className="ui-alert ui-alert--error">{localizeWithFallback(...(ERROR_TEXTS[lastError] ?? ERROR_TEXTS[4]))}</div>}
                    </div>
                    <Column gap={2} className="ui-pane trax-editor__deck">
                        {editingSongId < 0 && (
                            <Flex center className="flex-1">
                                <p className="ui-note">
                                    {localizeWithFallback('trax.editor.select.song', 'Seleziona o acquista una canzone a sinistra per iniziare a comporre.')}
                                </p>
                            </Flex>
                        )}
                        {editingSongId >= 0 && (
                            <>
                                <Flex alignItems="center" gap={2}>
                                    <MachineButton disabled={rackPage <= 0} onClick={() => setRackPage((prev) => Math.max(0, prev - 1))}>
                                        ◀
                                    </MachineButton>
                                    <div className="grid min-w-0 flex-1 grid-cols-4 gap-1">
                                        {rackCartridges.map((set) => (
                                            <button
                                                key={set.cd}
                                                title={`${set.title} — ${set.artist}`}
                                                onClick={() => loadCartridge(set.cd)}
                                                type="button"
                                                className={`ui-tile trax-editor__cartridge${slotSets[activeSlot] === set.cd ? ' is-active' : ''}`}
                                            >
                                                {GetTraxCartridgeUrl(set.cd) ? (
                                                    <img
                                                        alt=""
                                                        className="h-[26px] w-[26px] shrink-0 [image-rendering:pixelated]"
                                                        src={GetTraxCartridgeUrl(set.cd)}
                                                    />
                                                ) : (
                                                    <span
                                                        className="h-5 w-4 shrink-0 rounded-[2px] border border-black/30"
                                                        style={{ backgroundColor: set.color }}
                                                    />
                                                )}
                                                <span className="ui-tile__name truncate">{set.title}</span>
                                            </button>
                                        ))}
                                    </div>
                                    <MachineButton
                                        disabled={rackPage >= RACK_PAGES - 1}
                                        onClick={() => setRackPage((prev) => Math.min(RACK_PAGES - 1, prev + 1))}
                                    >
                                        ▶
                                    </MachineButton>
                                    <span className="ui-note w-10 shrink-0 text-center">
                                        {rackPage + 1}/{RACK_PAGES}
                                    </span>
                                </Flex>
                                <div className="grid grid-cols-4 gap-1">
                                    {Array.from({ length: TRAX_CHANNEL_COUNT }, (_, slot) => {
                                        const set = TraxSoundSets[slotSets[slot] - 1];

                                        return (
                                            <div
                                                key={slot}
                                                onClick={() => setActiveSlot(slot)}
                                                className={`trax-editor__channel${activeSlot === slot ? ' is-active' : ''}`}
                                                style={{ borderTopColor: CHANNEL_COLORS[slot] }}
                                            >
                                                <Flex alignItems="center" gap={1} className="mb-1 min-w-0">
                                                    <span
                                                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] text-[10px] font-bold text-white"
                                                        style={{ backgroundColor: CHANNEL_COLORS[slot], textShadow: '0 1px 1px rgba(0, 0, 0, 0.6)' }}
                                                    >
                                                        {slot + 1}
                                                    </span>
                                                    {set && GetTraxCartridgeUrl(set.cd) ? (
                                                        <img
                                                            alt=""
                                                            className="h-[18px] w-[18px] shrink-0 [image-rendering:pixelated]"
                                                            src={GetTraxCartridgeUrl(set.cd)}
                                                        />
                                                    ) : (
                                                        <span
                                                            className="h-3 w-3 shrink-0 rounded-[2px] border border-black/40"
                                                            style={{ backgroundColor: set?.color ?? '#CACACA' }}
                                                        />
                                                    )}
                                                    <span className="trax-editor__channel-title truncate" title={`${set?.title ?? ''} — ${set?.artist ?? ''}`}>
                                                        {set?.title ?? ''}
                                                    </span>
                                                </Flex>
                                                <div className="grid grid-cols-9 gap-0.5">
                                                    {(set?.sampleLengths ?? []).map((length, index) => (
                                                        <button
                                                            key={index}
                                                            title={`#${index + 1} — ${length * 2}s`}
                                                            onClick={(event) => {
                                                                event.stopPropagation();
                                                                selectSample(slot, index);
                                                            }}
                                                            className={`h-6 cursor-pointer rounded-[2px] border text-[9px] font-bold text-white ${slotSamples[slot] === index ? 'border-white' : 'border-black/40'}`}
                                                            style={{
                                                                backgroundColor: CHANNEL_COLORS[slot],
                                                                textShadow: '0 1px 2px rgba(0, 0, 0, 0.9)',
                                                                boxShadow:
                                                                    slotSamples[slot] === index
                                                                        ? '0 0 4px rgba(255,255,255,0.9)'
                                                                        : 'inset 0 1px rgba(255,255,255,0.4)'
                                                            }}
                                                        >
                                                            {index + 1}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                <Flex alignItems="center" gap={1}>
                                    <MachineButton
                                        accent={isPlaying ? '#c2913f' : '#3f9e4a'}
                                        title={isPlaying ? localizeWithFallback('trax.editor.stop', 'Stop') : localizeWithFallback('trax.editor.play', 'Play')}
                                        onClick={togglePreview}
                                    >
                                        {isPlaying ? '❚❚' : '▶'}
                                    </MachineButton>
                                    <MachineButton
                                        accent="#c2493f"
                                        title={localizeWithFallback('trax.editor.stop', 'Stop')}
                                        disabled={!isPlaying}
                                        onClick={stopPreview}
                                    >
                                        ■
                                    </MachineButton>
                                    <MachineButton
                                        title={localizeWithFallback('trax.editor.rewind', 'Back to start')}
                                        disabled={!isPlaying && playheadUnit === 0}
                                        onClick={rewindPlayhead}
                                    >
                                        ⏮
                                    </MachineButton>
                                    <MachineButton
                                        accent="#3f7fc2"
                                        title={localizeWithFallback('trax.editor.save', 'Save')}
                                        disabled={!isDirty}
                                        onClick={saveCurrentSong}
                                    >
                                        💾
                                    </MachineButton>
                                    <MachineButton accent="#c2913f" title={localizeWithFallback('trax.editor.clear', 'Clear')} onClick={clearSong}>
                                        🧹
                                    </MachineButton>
                                    <MachineButton title={localizeWithFallback('trax.editor.shift.left', 'Move left')} onClick={() => shiftSong(-1)}>
                                        ⇤
                                    </MachineButton>
                                    <MachineButton title={localizeWithFallback('trax.editor.shift.right', 'Move right')} onClick={() => shiftSong(1)}>
                                        ⇥
                                    </MachineButton>
                                    <div className="min-w-0 flex-1">
                                        <NitroInput
                                            className="ui-input"
                                            value={songName}
                                            maxLength={64}
                                            placeholder={localizeWithFallback('trax.editor.song.name', 'Nome della canzone')}
                                            onChange={(event) => {
                                                setSongName(event.target.value);
                                                setIsDirty(true);
                                            }}
                                        />
                                    </div>
                                    <MachineButton accent="#c2493f" title={localizeWithFallback('trax.editor.delete', 'Delete')} onClick={deleteCurrentSong}>
                                        🗑
                                    </MachineButton>
                                </Flex>
                                {/* Timeline */}
                                <div className="trax-editor__tape">
                                    <div className="relative" style={{ width: songLength * CELL_WIDTH }}>
                                        <div
                                            ref={playheadRef}
                                            className="pointer-events-none absolute"
                                            style={{
                                                left: playheadUnit * CELL_WIDTH,
                                                top: 0,
                                                bottom: 18,
                                                width: 3,
                                                backgroundColor: '#ffffff',
                                                boxShadow: '0 0 6px rgba(255, 255, 255, 0.9)',
                                                borderRadius: 2,
                                                zIndex: 30
                                            }}
                                        >
                                            <div
                                                className="absolute"
                                                style={{
                                                    top: 0,
                                                    left: -4.5,
                                                    width: 0,
                                                    height: 0,
                                                    borderLeft: '6px solid transparent',
                                                    borderRight: '6px solid transparent',
                                                    borderTop: '10px solid #ffffff',
                                                    filter: 'drop-shadow(0 0 3px rgba(255, 255, 255, 0.8))'
                                                }}
                                            />
                                        </div>
                                        <div
                                            className="relative mb-1 rounded"
                                            style={{
                                                height: 14,
                                                cursor: 'col-resize',
                                                touchAction: 'none',
                                                background: 'rgba(255, 255, 255, 0.1)',
                                                backgroundImage: `repeating-linear-gradient(to right, transparent, transparent ${CELL_WIDTH * 5 - 1}px, rgba(255, 255, 255, 0.35) ${CELL_WIDTH * 5 - 1}px, rgba(255, 255, 255, 0.35) ${CELL_WIDTH * 5}px)`,
                                                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.5)'
                                            }}
                                            title={localizeWithFallback('trax.editor.scrub.hint', 'Click or drag to set the play position')}
                                            onPointerDown={scrubPointerDown}
                                            onPointerMove={scrubPointerMove}
                                            onPointerUp={scrubPointerUp}
                                            onPointerCancel={scrubPointerUp}
                                        />
                                        <Column gap={1}>
                                            {Array.from({ length: TRAX_CHANNEL_COUNT }, (_, channel) => (
                                                <div
                                                    key={channel}
                                                    onClick={(event) => onChannelClick(event, channel)}
                                                    onMouseMove={(event) => onChannelMouseMove(event, channel)}
                                                    onMouseLeave={() => setHoverCell(null)}
                                                    className="relative h-10 shrink-0 cursor-crosshair rounded bg-[#2b3f4a]"
                                                    style={{
                                                        width: songLength * CELL_WIDTH,
                                                        boxShadow: `inset 3px 0 0 ${CHANNEL_COLORS[channel]}`,
                                                        backgroundImage:
                                                            'repeating-linear-gradient(to right, transparent, transparent ' +
                                                            (CELL_WIDTH - 1) +
                                                            'px, rgba(255,255,255,0.08) ' +
                                                            (CELL_WIDTH - 1) +
                                                            'px, rgba(255,255,255,0.08) ' +
                                                            CELL_WIDTH +
                                                            'px)'
                                                    }}
                                                >
                                                    {hoverCell &&
                                                        hoverCell.channel === channel &&
                                                        (() => {
                                                            const hoverSet = TraxSoundSets[slotSets[channel] - 1];
                                                            const hoverSample = slotSamples[channel];
                                                            const ghostLength = Math.max(1, hoverSet?.sampleLengths[hoverSample] ?? 1);
                                                            const fits = hoverCell.unit + ghostLength <= TRAX_MAX_UNITS;

                                                            return (
                                                                <div
                                                                    className={`pointer-events-none absolute top-0 z-10 flex h-full items-center justify-center rounded border-2 border-dashed text-[11px] font-bold ${fits ? 'border-white/80 text-black/60' : 'border-[#a81a12] text-[#a81a12]'}`}
                                                                    style={{
                                                                        left: hoverCell.unit * CELL_WIDTH,
                                                                        width: ghostLength * CELL_WIDTH,
                                                                        backgroundColor: fits ? `${CHANNEL_COLORS[channel]}99` : 'rgba(168,26,18,0.25)'
                                                                    }}
                                                                >
                                                                    {fits ? `#${hoverSample + 1}` : '✕'}
                                                                </div>
                                                            );
                                                        })()}
                                                    {channels[channel].map((placement) => {
                                                        const cd = GetTraxSoundSetForSample(placement.sampleId);
                                                        const sampleNumber = placement.sampleId - (cd - 1) * 9;

                                                        return (
                                                            <div
                                                                key={`${placement.position}-${placement.sampleId}`}
                                                                title={`${TraxSoundSets[cd - 1]?.title ?? ''} #${sampleNumber} — ${localizeWithFallback('trax.editor.remove.hint', 'right-click to remove')}`}
                                                                onClick={(event) => event.stopPropagation()}
                                                                onContextMenu={(event) => {
                                                                    event.preventDefault();
                                                                    event.stopPropagation();
                                                                    removePlacement(channel, placement);
                                                                }}
                                                                className="absolute top-0 flex h-full items-center justify-center overflow-hidden rounded border border-black/40 text-[11px] font-bold text-black/70"
                                                                style={{
                                                                    left: placement.position * CELL_WIDTH,
                                                                    width: placement.length * CELL_WIDTH,
                                                                    backgroundColor: CHANNEL_COLORS[channel]
                                                                }}
                                                            >
                                                                {sampleNumber}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ))}
                                        </Column>
                                        <div
                                            className="relative cursor-pointer"
                                            style={{ height: 18, touchAction: 'none' }}
                                            title={localizeWithFallback('trax.editor.scrub.hint', 'Click or drag to set the play position')}
                                            onPointerDown={scrubPointerDown}
                                            onPointerMove={scrubPointerMove}
                                            onPointerUp={scrubPointerUp}
                                            onPointerCancel={scrubPointerUp}
                                        >
                                            {Array.from({ length: Math.floor(songLength / 5) }, (_, index) => (
                                                <div
                                                    key={index}
                                                    className="absolute top-1 text-[9px] font-bold"
                                                    style={{ left: (index + 1) * 5 * CELL_WIDTH - 12, color: 'rgba(255, 255, 255, 0.5)' }}
                                                >
                                                    {formatStamp((index + 1) * 10)}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <Flex alignItems="center" gap={2}>
                                    <span className="ui-note">
                                        {localizeWithFallback('trax.editor.length', 'Durata')}: {formatStamp(songLength * 2)}
                                    </span>
                                    <MachineButton
                                        disabled={songLength <= TRAX_MIN_UNITS}
                                        onClick={() => {
                                            const nextLength = Math.max(TRAX_MIN_UNITS, songLength - 4);

                                            setSongLength(nextLength);
                                            setChannels((prev) => prev.map((placements) => placements.filter((p) => p.position + p.length <= nextLength)));
                                            if (playheadUnitRef.current >= nextLength) movePlayhead(nextLength - 1);
                                            setIsDirty(true);
                                        }}
                                    >
                                        −
                                    </MachineButton>
                                    <MachineButton
                                        disabled={songLength >= TRAX_MAX_UNITS}
                                        onClick={() => {
                                            setSongLength((prev) => Math.min(TRAX_MAX_UNITS, prev + 4));
                                            setIsDirty(true);
                                        }}
                                    >
                                        +
                                    </MachineButton>
                                </Flex>
                            </>
                        )}
                    </Column>
                </div>
            </NitroCard.Content>
        </NitroCard>
    );
};
