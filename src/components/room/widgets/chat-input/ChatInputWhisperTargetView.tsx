import { GetSessionDataManager } from '@olympus/renderer';
import * as Popover from '@radix-ui/react-popover';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import { LayoutAvatarImageView } from '../../../../common';
import { localizeWithFallback } from '../../../../api';
import { inscribedHeadPadding } from '../../../../common/layout/avatarImageCrop';
import { useRoomUserListSnapshot } from '../../../../hooks/session/useSessionSnapshots';
import { ChatInputBubbleTail } from './ChatInputBubbleTail';
import { buildWhisperCandidates, WhisperCandidate } from './chatMode.helpers';

const CHIP_HEAD_SIZE = 22;
const ROW_HEAD_SIZE = 30;

interface ChatInputWhisperTargetViewProps {
    target: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (name: string) => void;
    onClear: () => void;
}

const Head: FC<{ figure: string; size: number }> = ({ figure, size }) => (
    <span className="swf-chat-whisper-head" style={{ width: size, height: size }}>
        {figure && (
            <LayoutAvatarImageView
                figure={figure}
                headOnly={true}
                compactHead={true}
                compactHeadSize={size}
                compactHeadPadding={inscribedHeadPadding(size)}
                direction={2}
            />
        )}
    </span>
);

/**
 * Whisper recipient: a chip «a Nome ×» in the chat bar plus a popover listing the
 * real users in the room (heads + names, filterable). The chip reopens the list;
 * × drops the recipient but keeps the whisper mode.
 */
export const ChatInputWhisperTargetView: FC<ChatInputWhisperTargetViewProps> = (props) => {
    const { target, open, onOpenChange, onSelect, onClear } = props;
    const roomUserList = useRoomUserListSnapshot();
    const [query, setQuery] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);

    const candidates = useMemo<WhisperCandidate[]>(() => {
        const session = GetSessionDataManager();

        return buildWhisperCandidates(roomUserList, session?.userId ?? -1, session?.userName || '', query);
    }, [roomUserList, query]);

    const targetFigure = useMemo(() => candidates.find((candidate) => candidate.name === target)?.figure || '', [candidates, target]);

    useEffect(() => {
        if (!open) {
            setQuery('');
            return;
        }

        const frame = window.requestAnimationFrame(() => searchRef.current?.focus());

        return () => window.cancelAnimationFrame(frame);
    }, [open]);

    return (
        <Popover.Root open={open} onOpenChange={onOpenChange}>
            <Popover.Trigger asChild>
                <button
                    type="button"
                    className={`swf-chat-whisper-chip ${target ? '' : 'is-empty'}`}
                    title={
                        target
                            ? localizeWithFallback('chat.input.whisper.title', 'Sussurra a %name%', ['name'], [target])
                            : localizeWithFallback('chat.input.whisper.pick', 'Scegli a chi sussurrare')
                    }
                >
                    {target ? (
                        <>
                            <Head figure={targetFigure} size={CHIP_HEAD_SIZE} />
                            <span className="swf-chat-whisper-chip-name">{localizeWithFallback('chat.input.whisper.chip', 'a %name%', ['name'], [target])}</span>
                            <span
                                role="button"
                                aria-label={localizeWithFallback('chat.input.whisper.clear', 'Togli destinatario')}
                                className="swf-chat-whisper-chip-clear"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onClear();
                                }}
                            >
                                ×
                            </span>
                        </>
                    ) : (
                        <span className="swf-chat-whisper-chip-name">{localizeWithFallback('chat.input.whisper.to_whom', 'a chi?')}</span>
                    )}
                </button>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    side="top"
                    align="start"
                    sideOffset={12}
                    collisionPadding={12}
                    arrowPadding={16}
                    className="swf-chat-bubble swf-chat-whisper-menu"
                >
                    <div className="swf-chat-whisper-search">
                        <FaSearch className="swf-chat-whisper-search-icon" />
                        <input
                            ref={searchRef}
                            className="swf-chat-whisper-search-input"
                            type="text"
                            size={8}
                            placeholder={localizeWithFallback('chat.input.whisper.search', 'Cerca…')}
                            maxLength={24}
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && candidates.length) {
                                    event.preventDefault();
                                    onSelect(candidates[0].name);
                                }
                            }}
                        />
                    </div>
                    <div className="swf-chat-whisper-list">
                        {candidates.map((candidate) => (
                            <button
                                key={candidate.id}
                                type="button"
                                className={`swf-chat-whisper-row ${candidate.name === target ? 'is-active' : ''}`}
                                onClick={() => onSelect(candidate.name)}
                            >
                                <Head figure={candidate.figure} size={ROW_HEAD_SIZE} />
                                <span className="swf-chat-whisper-row-name">{candidate.name}</span>
                            </button>
                        ))}
                        {!candidates.length && <div className="swf-chat-whisper-empty">{localizeWithFallback('chat.input.whisper.nobody', 'Nessun altro in stanza')}</div>}
                    </div>
                    <ChatInputBubbleTail />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
};
