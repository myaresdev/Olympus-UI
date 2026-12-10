import { GetSessionDataManager, HabboClubLevelEnum, RoomControllerLevel } from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    ChatMessageTypeEnum,
    GetClubMemberLevel,
    GetConfigurationValue,
    LocalizeText,
    localizeWithFallback,
    roomKeyboardTaken,
    RoomWidgetUpdateChatInputContentEvent
} from '../../../../api';
import { Text } from '../../../../common';
import { useChatCommandSelector, useChatInputWidget, useChatMentions, useRoom, useSessionInfo, useUiEvent } from '../../../../hooks';
import { PluginUiSlotView } from '../../../plugin-ui/PluginUiSlotView';
import { ChatInputAttachmentView } from './ChatInputAttachmentView';
import { ChatInputCommandSelectorView } from './ChatInputCommandSelectorView';
import { ChatInputEmojiSelectorView } from './ChatInputEmojiSelectorView';
import { ChatInputThemeView } from './ChatInputThemeView';
import { ChatInputMentionSelectorView } from './ChatInputMentionSelectorView';
import { ChatInputModeSwitch } from './ChatInputModeSwitch';
import { ChatInputStyleSelectorView } from './ChatInputStyleSelectorView';
import { ChatInputWhisperTargetView } from './ChatInputWhisperTargetView';
import { ChatMode, resolveChatMessage } from './chatMode.helpers';

export const ChatInputView: FC<{}> = (props) => {
    const [chatValue, setChatValue] = useState<string>('');
    const [chatMode, setChatMode] = useState<ChatMode>('speak');
    const [whisperTarget, setWhisperTarget] = useState<string>('');
    const [whisperPickerOpen, setWhisperPickerOpen] = useState(false);
    const [portalTarget, setPortalTarget] = useState<HTMLElement>(null);
    const { chatStyleId = 0, updateChatStyleId = null } = useSessionInfo();
    const {
        selectedUsername = '',
        floodBlocked = false,
        floodBlockedSeconds = 0,
        setIsTyping = null,
        setIsIdle = null,
        sendChat = null
    } = useChatInputWidget();
    const { roomSession = null } = useRoom();
    const inputRef = useRef<HTMLInputElement>(null);
    const {
        isVisible: commandSelectorVisible,
        filteredCommands,
        selectedIndex,
        setSelectedIndex,
        moveUp,
        moveDown,
        selectCurrent,
        close: closeCommandSelector
    } = useChatCommandSelector(chatValue);

    const mention = useChatMentions(chatValue, setChatValue, inputRef, commandSelectorVisible);

    const chatModeIdWhisper = useMemo(() => LocalizeText('widgets.chatinput.mode.whisper'), []);
    const chatModeIdShout = useMemo(() => LocalizeText('widgets.chatinput.mode.shout'), []);
    const chatModeIdSpeak = useMemo(() => LocalizeText('widgets.chatinput.mode.speak'), []);
    const maxChatLength = useMemo(() => GetConfigurationValue<number>('chat.input.maxlength', 100), []);

    const anotherInputHasFocus = useCallback(() => {
        const activeElement = document.activeElement;

        if (!activeElement) return false;

        if (inputRef && inputRef.current === activeElement) return false;

        if (!(activeElement instanceof HTMLInputElement) && !(activeElement instanceof HTMLTextAreaElement)) return false;

        return true;
    }, [inputRef]);

    const setInputFocus = useCallback(() => {
        inputRef.current.focus();

        inputRef.current.setSelectionRange(inputRef.current.value.length * 2, inputRef.current.value.length * 2);
    }, [inputRef]);

    const checkSpecialKeywordForInput = useCallback(() => {
        setChatValue((prevValue) => {
            if (prevValue !== chatModeIdWhisper || !selectedUsername.length) return prevValue;

            return `${prevValue} ${selectedUsername}`;
        });
    }, [selectedUsername, chatModeIdWhisper]);

    const sendChatValue = useCallback(
        (value: string, shiftKey: boolean = false) => {
            if (!value || value === '') return;

            const resolved = resolveChatMessage(
                value,
                { speak: chatModeIdSpeak, whisper: chatModeIdWhisper, shout: chatModeIdShout },
                chatMode,
                whisperTarget,
                shiftKey
            );

            // A typed `:sussurra nome` moves the switch and the chip, so the bar
            // shows what the next message will do.
            if (resolved.fromPrefix) {
                setChatMode(resolved.mode);
                if (resolved.mode === 'whisper' && resolved.recipient) setWhisperTarget(resolved.recipient);
            }

            if (resolved.mode === 'whisper' && !resolved.recipient) {
                setWhisperPickerOpen(true);
                return;
            }

            if (!resolved.text) {
                setChatValue('');
                return;
            }

            const chatType =
                resolved.mode === 'whisper'
                    ? ChatMessageTypeEnum.CHAT_WHISPER
                    : resolved.mode === 'shout'
                      ? ChatMessageTypeEnum.CHAT_SHOUT
                      : ChatMessageTypeEnum.CHAT_DEFAULT;

            setIsTyping(false);
            setIsIdle(false);
            setChatValue('');

            if (resolved.text.length > maxChatLength) return;
            if (/%CC%/g.test(encodeURIComponent(resolved.text))) return;

            sendChat(resolved.text, chatType, resolved.recipient, chatStyleId);
        },
        [chatModeIdWhisper, chatModeIdShout, chatModeIdSpeak, chatMode, whisperTarget, maxChatLength, chatStyleId, setIsTyping, setIsIdle, sendChat]
    );

    const changeChatMode = useCallback(
        (mode: ChatMode) => {
            setChatMode(mode);
            if (mode === 'whisper' && !whisperTarget) setWhisperPickerOpen(true);
            inputRef.current?.focus();
        },
        [whisperTarget]
    );

    const selectWhisperTarget = useCallback((name: string) => {
        setWhisperTarget(name);
        setChatMode('whisper');
        setWhisperPickerOpen(false);
        inputRef.current?.focus();
    }, []);

    const updateChatInput = useCallback(
        (value: string) => {
            if (!value || !value.length) {
                setIsTyping(false);
            } else {
                setIsTyping(true);
                setIsIdle(true);
            }

            setChatValue(value);
        },
        [setIsTyping, setIsIdle]
    );

    const addChatEmoji = useCallback(
        (emoji: string) => {
            setChatValue((prev) => prev + emoji);
            setIsTyping(true);
            inputRef.current?.focus();
        },
        [setIsTyping, inputRef]
    );

    const onKeyDownEvent = useCallback(
        (event: KeyboardEvent) => {
            if (floodBlocked || !inputRef.current || anotherInputHasFocus()) return;

            // the keyboard is lent (a car being driven): the bar does not select itself on any key, only on Enter
            const keyboardTaken = roomKeyboardTaken();

            if (keyboardTaken && document.activeElement !== inputRef.current) {
                // held down, Enter would select the bar and let go of it again and again
                if ((event.key === 'Enter' || event.key === 'NumpadEnter') && !event.repeat) {
                    event.preventDefault();
                    setInputFocus();
                }

                return;
            }

            if (document.activeElement !== inputRef.current) setInputFocus();

            if (commandSelectorVisible) {
                switch (event.key) {
                    case 'ArrowUp':
                        event.preventDefault();
                        moveUp();
                        return;
                    case 'ArrowDown':
                        event.preventDefault();
                        moveDown();
                        return;
                    case 'Tab':
                        event.preventDefault();
                    case 'NumpadEnter':
                    case 'Enter': {
                        const selected = selectCurrent();

                        if (selected) {
                            event.preventDefault();
                            setChatValue(':' + selected.key + ' ');
                            return;
                        }
                        break;
                    }
                    case 'Escape':
                        event.preventDefault();
                        closeCommandSelector();
                        return;
                }
            }

            if (mention.visible) {
                switch (event.key) {
                    case 'ArrowUp':
                        event.preventDefault();
                        mention.moveUp();
                        return;
                    case 'ArrowDown':
                        event.preventDefault();
                        mention.moveDown();
                        return;
                    case 'Tab':
                    case 'NumpadEnter':
                    case 'Enter':
                        if (mention.applyCurrent()) {
                            event.preventDefault();
                            return;
                        }
                        break;
                    case 'Escape':
                        event.preventDefault();
                        mention.cancel();
                        return;
                }
            }

            const value = (event.target as HTMLInputElement).value;

            switch (event.key) {
                case ' ':
                case 'Space':
                    checkSpecialKeywordForInput();
                    return;
                case 'NumpadEnter':
                case 'Enter':
                    if (keyboardTaken && event.repeat) return;

                    sendChatValue(value, event.shiftKey);

                    // said: the keys go back to whoever took the keyboard
                    if (keyboardTaken) inputRef.current.blur();
                    return;
                case 'Escape':
                    if (keyboardTaken) inputRef.current.blur();
                    return;
                case 'Backspace':
                    if (value) {
                        const parts = value.split(' ');

                        if (parts[0] === chatModeIdWhisper && parts.length === 3 && parts[2] === '') {
                            setChatValue('');
                        }
                    }
                    return;
            }
        },
        [
            floodBlocked,
            inputRef,
            chatModeIdWhisper,
            anotherInputHasFocus,
            setInputFocus,
            checkSpecialKeywordForInput,
            sendChatValue,
            commandSelectorVisible,
            moveUp,
            moveDown,
            selectCurrent,
            closeCommandSelector,
            mention,
            chatValue
        ]
    );

    useUiEvent<RoomWidgetUpdateChatInputContentEvent>(RoomWidgetUpdateChatInputContentEvent.CHAT_INPUT_CONTENT, (event) => {
        switch (event.chatMode) {
            case RoomWidgetUpdateChatInputContentEvent.TEXT:
                setChatValue(event.userName);
                inputRef.current?.focus();
                return;
            case RoomWidgetUpdateChatInputContentEvent.WHISPER: {
                setChatMode('whisper');
                setWhisperTarget(event.userName);
                inputRef.current?.focus();
                return;
            }
            case RoomWidgetUpdateChatInputContentEvent.SHOUT:
                return;
        }
    });

    const chatStyleIds = useMemo(() => {
        let styleIds: number[] = [];

        const styles =
            GetConfigurationValue<{ styleId: number; minRank: number; isSystemStyle: boolean; isHcOnly: boolean; isAmbassadorOnly: boolean }[]>('chat.styles');

        for (const style of styles) {
            if (!style) continue;

            if (style.minRank > 0) {
                if (GetSessionDataManager().hasSecurity(style.minRank)) styleIds.push(style.styleId);

                continue;
            }

            if (style.isSystemStyle) {
                if (GetSessionDataManager().hasSecurity(RoomControllerLevel.MODERATOR)) {
                    styleIds.push(style.styleId);

                    continue;
                }
            }

            if (GetConfigurationValue<number[]>('chat.styles.disabled').indexOf(style.styleId) >= 0) continue;

            if (style.isHcOnly && GetClubMemberLevel() >= HabboClubLevelEnum.CLUB) {
                styleIds.push(style.styleId);

                continue;
            }

            if (style.isAmbassadorOnly && GetSessionDataManager().isAmbassador) {
                styleIds.push(style.styleId);

                continue;
            }

            if (!style.isHcOnly && !style.isAmbassadorOnly) styleIds.push(style.styleId);
        }

        return styleIds;
    }, []);

    useEffect(() => {
        document.body.addEventListener('keydown', onKeyDownEvent);

        return () => {
            document.body.removeEventListener('keydown', onKeyDownEvent);
        };
    }, [onKeyDownEvent]);

    useEffect(() => {
        if (!inputRef.current) return;

        inputRef.current.parentElement.dataset.value = chatValue;
    }, [chatValue]);

    useEffect(() => {
        if (!roomSession) return;

        if (portalTarget && portalTarget.isConnected) return;

        let frame = 0;

        const locate = () => {
            const target = document.getElementById('toolbar-chat-input-container');

            if (target) {
                setPortalTarget(target);
                return;
            }

            frame = window.requestAnimationFrame(locate);
        };

        locate();

        return () => window.cancelAnimationFrame(frame);
    }, [roomSession, portalTarget]);

    if (!roomSession || roomSession.isSpectator || !portalTarget) return null;

    return createPortal(
        // justify-start, not between: the style trigger overlaps the bubble's pointed
        // left cap via a negative margin. With justify-between, hiding an optional
        // trailing button (habbicons disabled) redistributes the slack between the
        // trigger and the bubble, exposing the cap and opening a gap.
        <div className="nitro-chat-input-container swf-chat-input relative flex w-full items-center justify-start overflow-visible">
            {/* What an emulator plugin shows above the chat bar (a car dashboard); nothing without such a plugin. */}
            <PluginUiSlotView slot="chatTop" className="absolute bottom-full left-1/2 mb-2 flex w-max max-w-[96vw] -translate-x-1/2 flex-col items-center gap-1" />
            {commandSelectorVisible && (
                <ChatInputCommandSelectorView
                    commands={filteredCommands}
                    selectedIndex={selectedIndex}
                    onSelect={(cmd) => {
                        setChatValue(':' + cmd.key + ' ');
                        inputRef.current?.focus();
                    }}
                    onHover={setSelectedIndex}
                />
            )}
            {mention.visible && !commandSelectorVisible && (
                <ChatInputMentionSelectorView
                    suggestions={mention.suggestions}
                    selectedIndex={mention.selectedIndex}
                    onSelect={mention.apply}
                    onHover={mention.setSelectedIndex}
                />
            )}
            <ChatInputStyleSelectorView chatStyleId={chatStyleId} chatStyleIds={chatStyleIds} selectChatStyleId={updateChatStyleId} />
            <ChatInputModeSwitch mode={chatMode} onChange={changeChatMode} />
            <span className="swf-chat-divider" aria-hidden />
            {chatMode === 'whisper' && (
                <ChatInputWhisperTargetView
                    target={whisperTarget}
                    open={whisperPickerOpen}
                    onOpenChange={setWhisperPickerOpen}
                    onSelect={selectWhisperTarget}
                    onClear={() => setWhisperTarget('')}
                />
            )}
            {!floodBlocked && (
                <div className="flex-1 items-center input-sizer swf-chat-input-sizer">
                    <input
                        ref={inputRef}
                        className="swf-chat-input-field w-full border-none bg-transparent"
                        maxLength={maxChatLength}
                        placeholder={
                            chatMode === 'whisper' && whisperTarget
                                ? localizeWithFallback('chat.input.whisper.placeholder', 'Sussurra a %name%…', ['name'], [whisperTarget])
                                : localizeWithFallback('chat.input.placeholder', 'Scrivi qualcosa…')
                        }
                        type="text"
                        value={chatValue}
                        onChange={(event) => updateChatInput(event.target.value)}
                        onMouseDown={(event) => setInputFocus()}
                    />
                </div>
            )}
            {floodBlocked && (
                <div className="swf-chat-flood flex min-w-0 flex-1 items-center">
                    <Text variant="danger" className="w-full truncate whitespace-nowrap text-[0.8rem] font-bold leading-none">
                        {LocalizeText('chat.input.alert.flood', ['time'], [floodBlockedSeconds.toString()])}
                    </Text>
                </div>
            )}
            <ChatInputAttachmentView chatStyleId={chatStyleId} />
            <ChatInputEmojiSelectorView addChatEmoji={addChatEmoji} />
            <ChatInputThemeView />
        </div>,
        portalTarget
    );
};
