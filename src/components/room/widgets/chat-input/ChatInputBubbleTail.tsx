import * as Popover from '@radix-ui/react-popover';
import { FC } from 'react';

/** Speech-bubble tail for the chat bar popovers; the panel needs the `swf-chat-bubble` class. */
export const ChatInputBubbleTail: FC = () => (
    <Popover.Arrow asChild width={18} height={10}>
        <span className="swf-chat-bubble-tail" />
    </Popover.Arrow>
);
