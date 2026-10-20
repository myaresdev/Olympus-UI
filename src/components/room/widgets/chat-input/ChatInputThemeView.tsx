import * as Popover from '@radix-ui/react-popover';
import { FC, ReactElement, useState } from 'react';
import { localizeWithFallback, normalizeHex, UI_THEME_MODES, UiThemeMode, useUiTheme } from '../../../../api';
import { ChatInputBubbleTail } from './ChatInputBubbleTail';

const ICONS: Record<UiThemeMode, ReactElement> = {
    light: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
    ),
    dark: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
    ),
    custom: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3a9 9 0 1 0 0 18h.5a2.5 2.5 0 0 0 1.8-4.2 1.5 1.5 0 0 1 1.1-2.5H17a4 4 0 0 0 4-4 8.5 8.5 0 0 0-9-7.3Z" />
            <circle cx="7.5" cy="11.5" r="1" />
            <circle cx="10.5" cy="7.5" r="1" />
            <circle cx="15" cy="7.5" r="1" />
        </svg>
    )
};

/**
 * The "sun" disc after the emoji one: light, dark, or the user's own colour.
 * The choice lives in localStorage (uiTheme.ts) and repaints through the
 * --ui-* tokens, so the popover itself follows as soon as a row is clicked.
 */
export const ChatInputThemeView: FC = () => {
    const [open, setOpen] = useState(false);
    const [theme, setTheme] = useUiTheme();

    const rows: { mode: UiThemeMode; title: string; subtitle: string }[] = [
        {
            mode: 'light',
            title: localizeWithFallback('chat.theme.light', 'Chiaro'),
            subtitle: localizeWithFallback('chat.theme.light.subtitle', 'Vetro bianco, il look di base')
        },
        {
            mode: 'dark',
            title: localizeWithFallback('chat.theme.dark', 'Scuro'),
            subtitle: localizeWithFallback('chat.theme.dark.subtitle', 'Vetro scuro, riposa gli occhi')
        },
        {
            mode: 'custom',
            title: localizeWithFallback('chat.theme.custom', 'Personalizzato'),
            subtitle: localizeWithFallback('chat.theme.custom.subtitle', 'Tinge tutta l’interfaccia col tuo colore')
        }
    ];

    return (
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger asChild>
                <button
                    type="button"
                    className="swf-chat-attach-trigger swf-chat-theme-trigger cursor-pointer select-none"
                    aria-label={localizeWithFallback('chat.theme.title', 'Aspetto')}
                    title={localizeWithFallback('chat.theme.title', 'Aspetto')}
                    data-theme-mode={theme.mode}
                >
                    {UI_THEME_MODES.map((mode) => (
                        <span key={mode} className={`swf-chat-theme-icon${theme.mode === mode ? ' is-active' : ''}`} data-mode={mode} aria-hidden>
                            {ICONS[mode]}
                        </span>
                    ))}
                </button>
            </Popover.Trigger>
            <Popover.Portal>
                <Popover.Content
                    className="swf-chat-bubble swf-chat-attach-menu is-align-end"
                    side="top"
                    align="end"
                    sideOffset={10}
                    collisionPadding={12}
                    arrowPadding={16}
                >
                    <span className="swf-chat-attach-menu-title">{localizeWithFallback('chat.theme.title', 'Aspetto')}</span>
                    {rows.map(({ mode, title, subtitle }) => (
                        <div key={mode} className={`swf-chat-attach-item swf-chat-theme-row${theme.mode === mode ? ' is-active' : ''}`}>
                            <button type="button" className="swf-chat-theme-choice" aria-pressed={theme.mode === mode} onClick={() => setTheme({ mode })}>
                                <span className="swf-chat-attach-item-icon" aria-hidden>
                                    {ICONS[mode]}
                                </span>
                                <span className="swf-chat-attach-item-copy">
                                    <span className="swf-chat-attach-item-title">{title}</span>
                                    <span className="swf-chat-attach-item-subtitle">{subtitle}</span>
                                </span>
                            </button>
                            {mode === 'custom' && (
                                <label
                                    className="swf-chat-theme-swatch"
                                    style={{ background: theme.color }}
                                    title={localizeWithFallback('chat.theme.custom.pick', 'Scegli il colore')}
                                >
                                    <input
                                        type="color"
                                        value={theme.color}
                                        aria-label={localizeWithFallback('chat.theme.custom.pick', 'Scegli il colore')}
                                        onChange={(event) => {
                                            const color = normalizeHex(event.target.value);

                                            if (color) setTheme({ mode: 'custom', color });
                                        }}
                                    />
                                </label>
                            )}
                        </div>
                    ))}
                    <ChatInputBubbleTail />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
};
