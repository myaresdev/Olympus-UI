import * as Popover from '@radix-ui/react-popover';
import { FC, useState } from 'react';
import { LazyEmojiPicker } from '../../../../common/LazyEmojiPicker';
import { ChatInputBubbleTail } from './ChatInputBubbleTail';

interface ChatInputEmojiSelectorViewProps {
    addChatEmoji: (emoji: string) => void;
}

export const ChatInputEmojiSelectorView: FC<ChatInputEmojiSelectorViewProps> = (props) => {
    const { addChatEmoji = null } = props;
    const [selectorVisible, setSelectorVisible] = useState(false);

    const handleEmojiSelect = (emoji: any) => {
        addChatEmoji(emoji.native);
        setSelectorVisible(false);
    };

    return (
        <Popover.Root open={selectorVisible} onOpenChange={setSelectorVisible}>
            <Popover.Trigger asChild>
                <button type="button" className="swf-chat-emoji-trigger cursor-pointer select-none" aria-label="Emoji" title="Emoji">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8" />
                        <circle cx="9.2" cy="9.8" r=".9" fill="currentColor" stroke="none" />
                        <circle cx="14.8" cy="9.8" r=".9" fill="currentColor" stroke="none" />
                    </svg>
                </button>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    className="swf-chat-bubble swf-chat-emoji-menu is-align-end"
                    side="top"
                    align="end"
                    sideOffset={10}
                    collisionPadding={12}
                    arrowPadding={16}
                >
                    <LazyEmojiPicker onEmojiSelect={handleEmojiSelect} />
                    <ChatInputBubbleTail />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
};
