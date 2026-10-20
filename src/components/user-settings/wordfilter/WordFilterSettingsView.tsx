import {
    AddCustomFilterWordMessageComposer,
    AddLinkEventTracker,
    CustomFilterResultEvent,
    GetCustomFilterMessageComposer,
    ILinkEventTracker,
    ModifyCustomFilterResultEvent,
    RemoveCustomFilterWordMessageComposer,
    RemoveLinkEventTracker
} from '@olympus/renderer';
import { FC, KeyboardEvent, useCallback, useEffect, useState } from 'react';
import { localizeWithFallback, SendMessageComposer } from '../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useMessageEvent } from '../../../hooks';
import {
    applyWordFilterModifyResult,
    canAddWordFilterWord,
    mergeWordFilterList,
    normalizeWordFilterInput,
    WORD_FILTER_MAX_WORD_LENGTH
} from './wordFilterList';

/**
 * The personal word filter (official WordFilterSettingsView): [input | Add], the word list and
 * Remove. Opened from the settings pill; link `word-filter/show|hide|toggle`.
 */
export const WordFilterSettingsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [words, setWords] = useState<string[]>([]);
    const [input, setInput] = useState('');
    const [selectedWord, setSelectedWord] = useState<string>(null);

    const close = useCallback(() => {
        setIsVisible(false);
        setInput('');
        setSelectedWord(null);
    }, []);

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
                        close();
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'word-filter/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [close]);

    // The official view asks for the list every time the window is built.
    useEffect(() => {
        if (!isVisible) return;

        setWords([]);
        SendMessageComposer(new GetCustomFilterMessageComposer());
    }, [isVisible]);

    useMessageEvent<CustomFilterResultEvent>(CustomFilterResultEvent, (event) => {
        setWords((current) => mergeWordFilterList(current, event.getParser().words));
    });

    useMessageEvent<ModifyCustomFilterResultEvent>(ModifyCustomFilterResultEvent, (event) => {
        const parser = event.getParser();

        setWords((current) => applyWordFilterModifyResult(current, parser.result, parser.word));
    });

    const addWord = () => {
        if (!canAddWordFilterWord(input, words)) return;

        SendMessageComposer(new AddCustomFilterWordMessageComposer(normalizeWordFilterInput(input)));
        setInput('');
    };

    const removeWord = () => {
        if (selectedWord === null || !words.includes(selectedWord)) return;

        SendMessageComposer(new RemoveCustomFilterWordMessageComposer(selectedWord));
        setSelectedWord(null);
    };

    const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        addWord();
    };

    if (!isVisible) return null;

    const title = localizeWithFallback('word_filter.settings.title', 'Filtro parole');
    const addLabel = localizeWithFallback('navigator.roomsettings.roomfilter.addword', 'Aggiungi');
    const removeLabel = localizeWithFallback('navigator.roomsettings.roomfilter.removeword', 'Rimuovi');

    return (
        <NitroCardView className="nitro-user-settings nitro-word-filter min-w-0 w-[300px]" isResizable={false} uniqueKey="word-filter-settings">
            <NitroCardHeaderView headerText={title} onCloseClick={close} />
            <NitroCardContentView className="nitro-user-settings__content" overflow="hidden">
                <p className="nitro-user-settings__note">
                    {localizeWithFallback('word_filter.settings.info', 'Le parole in questa lista vengono sostituite con «bobba» nella chat che leggi tu.')}
                </p>
                <div className="nitro-word-filter__add-row">
                    <input
                        aria-label={addLabel}
                        className="nitro-word-filter__input"
                        maxLength={WORD_FILTER_MAX_WORD_LENGTH}
                        type="text"
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        onKeyDown={onInputKeyDown}
                    />
                    <button className="nitro-user-settings__pill" disabled={!canAddWordFilterWord(input, words)} type="button" onClick={addWord}>
                        {addLabel}
                    </button>
                </div>
                <ul aria-label={title} className="nitro-word-filter__list" role="listbox">
                    {words.length === 0 && (
                        <li className="nitro-word-filter__empty">{localizeWithFallback('word_filter.settings.empty', 'Nessuna parola filtrata.')}</li>
                    )}
                    {words.map((word) => (
                        <li
                            key={word}
                            aria-selected={word === selectedWord}
                            className={`nitro-word-filter__row${word === selectedWord ? ' is-selected' : ''}`}
                            role="option"
                            onClick={() => setSelectedWord(word)}
                        >
                            {word}
                        </li>
                    ))}
                </ul>
                <div className="nitro-user-settings__links">
                    <button className="nitro-user-settings__pill" disabled={selectedWord === null} type="button" onClick={removeWord}>
                        {removeLabel}
                    </button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
