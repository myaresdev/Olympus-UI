import { FC, useEffect, useRef } from 'react';
import { CommandDefinition, localizeWithFallback } from '../../../../api';

interface ChatInputCommandSelectorViewProps {
    commands: CommandDefinition[];
    selectedIndex: number;
    onSelect: (command: CommandDefinition) => void;
    onHover: (index: number) => void;
}

/**
 * :command autocomplete popover, drawn as the same glass card as the chat bar
 * (css/chat/ChatInputMentionSelectorView.css): caption row and a grid of pill
 * chips, the keyboard selection in the accent colour.
 */
export const ChatInputCommandSelectorView: FC<ChatInputCommandSelectorViewProps> = (props) => {
    const { commands = [], selectedIndex = 0, onSelect = null, onHover = null } = props;
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!listRef.current) return;

        const selected = listRef.current.children[selectedIndex] as HTMLElement;

        if (selected) selected.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    return (
        <div className="chat-input-command-popover">
            <div className="chat-input-command-popover-header">
                <span className="chat-input-command-popover-header-dot" aria-hidden />
                <span>{localizeWithFallback('chat.input.commands.title', 'Comandi')}</span>
                <span className="chat-input-command-popover-header-hint">{localizeWithFallback('chat.input.commands.filter_hint', 'Scrivi per filtrare')}</span>
            </div>
            <div ref={listRef} className="chat-input-command-popover-list chat-input-command-grid">
                {commands.map((cmd, index) => {
                    const isSelected = index === selectedIndex;
                    const chipClass = ['chat-input-command-chip', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ');

                    return (
                        <button
                            key={cmd.key}
                            type="button"
                            className={chipClass}
                            title={cmd.description || undefined}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => onSelect(cmd)}
                            onMouseEnter={() => onHover(index)}
                        >
                            :{cmd.key}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
