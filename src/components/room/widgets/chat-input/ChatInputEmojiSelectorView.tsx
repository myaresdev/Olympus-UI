import { AddLinkEventTracker, HabbiconAssetManager, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import * as Popover from '@radix-ui/react-popover';
import { FC, useEffect, useState } from 'react';
import { BrandText, useHabbiconCatalog } from '../../../../api';
import { LazyEmojiPicker } from '../../../../common/LazyEmojiPicker';
import { ChatInputBubbleTail } from './ChatInputBubbleTail';
import { ChatInputHabbiconSelectorView } from './ChatInputHabbiconSelectorView';
import { HabbiconHubView } from './HabbiconHubView';

interface ChatInputEmojiSelectorViewProps {
    addChatEmoji: (emoji: string) => void;
}

type PickerMode = 'emoji' | 'habbicons';

const PICKER_MODES: { id: PickerMode; label: string }[] = [
    { id: 'emoji', label: 'Emoji' },
    { id: 'habbicons', label: 'Habbicons' }
];

export const ChatInputEmojiSelectorView: FC<ChatInputEmojiSelectorViewProps> = (props) => {
    const { addChatEmoji = null } = props;
    const catalog = useHabbiconCatalog();
    const [selectorVisible, setSelectorVisible] = useState(false);
    const [bookVisible, setBookVisible] = useState(false);
    const [mode, setMode] = useState<PickerMode>('emoji');
    const hasHabbicons = catalog.enabled && !!catalog.baseUrl;
    const activeMode = hasHabbicons ? mode : 'emoji';
    const triggerLabel = hasHabbicons ? `Emoji / ${BrandText('Habbicons')}` : 'Emoji';

    useEffect(() => {
        if (!hasHabbicons) return;

        void HabbiconAssetManager.getInstance().preload();
    }, [hasHabbicons]);

    // The Habbicon chat command lands here when it has no id to send (useChatInputActions).
    useEffect(() => {
        if (!hasHabbicons) return;

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                if (url.split('/')[1] !== 'show') return;

                setMode('habbicons');
                setSelectorVisible(true);
            },
            eventUrlPrefix: 'habbicons/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [hasHabbicons]);

    const handleEmojiSelect = (emoji: any) => {
        addChatEmoji(emoji.native);
        setSelectorVisible(false);
    };

    return (
        <Popover.Root open={selectorVisible} onOpenChange={setSelectorVisible}>
            <Popover.Trigger asChild>
                <button type="button" className="swf-chat-emoji-trigger cursor-pointer select-none" aria-label={triggerLabel} title={triggerLabel}>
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
                    className={`swf-chat-bubble swf-chat-emoji-menu ui-flat is-align-end${hasHabbicons ? ' is-tabbed' : ''}`}
                    side="top"
                    align="end"
                    sideOffset={10}
                    collisionPadding={12}
                    arrowPadding={16}
                    // Radix focuses the first tab; the Enter that sent the chat command then clicks it on keypress.
                    onOpenAutoFocus={(event) => {
                        const activeTab = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');

                        if (!activeTab) return;

                        event.preventDefault();
                        activeTab.focus();
                    }}
                >
                    {hasHabbicons && (
                        <div className="swf-chat-picker-tabs" role="tablist">
                            {PICKER_MODES.map((entry) => (
                                <button
                                    aria-selected={activeMode === entry.id}
                                    className={`ui-pill ui-pill--sm${activeMode === entry.id ? ' is-active' : ''}`}
                                    key={entry.id}
                                    role="tab"
                                    type="button"
                                    onClick={() => setMode(entry.id)}
                                >
                                    {BrandText(entry.label)}
                                </button>
                            ))}
                        </div>
                    )}
                    {activeMode === 'emoji' ? (
                        <LazyEmojiPicker onEmojiSelect={handleEmojiSelect} />
                    ) : (
                        <ChatInputHabbiconSelectorView
                            catalog={catalog}
                            onOpenBook={() => {
                                setBookVisible(true);
                                setSelectorVisible(false);
                            }}
                            onUsed={(keepOpen) => {
                                if (!keepOpen) setSelectorVisible(false);
                            }}
                        />
                    )}
                    <ChatInputBubbleTail />
                </Popover.Content>
            </Popover.Portal>
            {bookVisible && hasHabbicons && (
                <HabbiconHubView
                    baseUrl={catalog.baseUrl}
                    favoriteIds={catalog.favoriteIds}
                    sets={catalog.sets}
                    onClose={() => setBookVisible(false)}
                    onToggleFavorite={catalog.toggleFavorite}
                />
            )}
        </Popover.Root>
    );
};
