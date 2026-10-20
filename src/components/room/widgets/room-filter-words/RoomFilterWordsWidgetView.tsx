import { UpdateRoomFilterMessageComposer } from '@olympus/renderer';
import { FC, FormEvent, useState } from 'react';
import { FaCheck, FaFilter } from 'react-icons/fa';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useFilterWordsWidget, useNavigatorData } from '../../../../hooks';
import { classNames } from '../../../../layout';

export const RoomFilterWordsWidgetView: FC<{}> = (props) => {
    const [word, setWord] = useState<string>('');
    const [selectedWord, setSelectedWord] = useState<string>('');
    const { wordsFilter = [], isVisible = null, setWordsFilter, onClose = null } = useFilterWordsWidget();
    const { navigatorData } = useNavigatorData();

    const sendUpdate = (isAddingWord: boolean, value: string) => {
        SendMessageComposer(new UpdateRoomFilterMessageComposer(navigatorData.enteredGuestRoom.roomId, isAddingWord, value));

        setWordsFilter((prevValue) => {
            if (isAddingWord) return prevValue.includes(value) ? prevValue : [...prevValue, value];

            return prevValue.filter((entry) => entry !== value);
        });
    };

    const addWord = (event?: FormEvent) => {
        event?.preventDefault();

        const value = word.trim();

        if (!value) return;

        sendUpdate(true, value);
        setWord('');
    };

    const removeWord = () => {
        if (!selectedWord) return;

        sendUpdate(false, selectedWord);
        setSelectedWord('');
    };

    if (!isVisible) return null;

    return (
        <NitroCardView isResizable={false} className="ui-flat ui-flat--forms nitro-room-filter w-[340px]" theme="primary-slim">
            <NitroCardHeaderView headerText={LocalizeText('navigator.roomsettings.roomfilter')} onCloseClick={() => onClose()} />
            <NitroCardContentView overflow="hidden" gap={1}>
                <form className="nitro-room-filter__bar" onSubmit={addWord}>
                    <div className="ui-input-wrap">
                        <FaFilter className="ui-input-wrap__icon" size={12} />
                        <input className="ui-input" type="text" maxLength={255} value={word} onChange={(event) => setWord(event.target.value)} />
                    </div>
                    <button type="submit" className="ui-pill ui-pill--accent" disabled={!word.trim()}>
                        {LocalizeText('navigator.roomsettings.roomfilter.addword')}
                    </button>
                </form>
                <div className="nitro-room-filter__list">
                    {wordsFilter.map((entry) => {
                        const selected = selectedWord === entry;

                        return (
                            <div
                                key={entry}
                                className={classNames('ui-row ui-row--click nitro-room-filter__item', selected && 'is-active')}
                                onClick={() => setSelectedWord(selected ? '' : entry)}
                            >
                                <span className="ui-row__grow nitro-room-filter__word">{entry}</span>
                                {selected && <FaCheck className="ui-row__chevron" />}
                            </div>
                        );
                    })}
                </div>
                <button type="button" className="ui-pill ui-pill--danger ui-pill--wide" disabled={!selectedWord} onClick={removeWord}>
                    {LocalizeText('navigator.roomsettings.roomfilter.removeword')}
                </button>
            </NitroCardContentView>
        </NitroCardView>
    );
};
