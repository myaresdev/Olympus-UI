import { RoomObjectType } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { ChatEntryType, IChatEntry, LocalizeText, ReportState, ReportType } from '../../../api';
import { Text } from '../../../common';
import { useChatHistory, useHelp } from '../../../hooks';

export const SelectReportedChatsView: FC<{}> = (props) => {
    const [selectedChats, setSelectedChats] = useState<IChatEntry[]>([]);
    const { activeReport = null, setActiveReport = null } = useHelp();
    const { chatHistory = [], messengerHistory = [] } = useChatHistory();

    const userChats = useMemo(() => {
        switch (activeReport.reportType) {
            case ReportType.BULLY:
            case ReportType.EMERGENCY:
                return chatHistory.filter(
                    (chat) => chat.type === ChatEntryType.TYPE_CHAT && chat.webId === activeReport.reportedUserId && chat.entityType === RoomObjectType.USER
                );
            case ReportType.IM:
                return messengerHistory.filter((chat) => chat.webId === activeReport.reportedUserId && chat.type === ChatEntryType.TYPE_IM);
        }

        return [];
    }, [activeReport, chatHistory, messengerHistory]);

    // the emulator pulls the room chatlog itself, so a report without quoted lines is still valid
    const canContinue = userChats.length ? selectedChats.length > 0 : true;

    const selectChat = (chatEntry: IChatEntry) => {
        setSelectedChats((prevValue) => {
            const newValue = [...prevValue];
            const index = newValue.indexOf(chatEntry);

            if (index >= 0) newValue.splice(index, 1);
            else newValue.push(chatEntry);

            return newValue;
        });
    };

    const submitChats = () => {
        if (!canContinue) return;

        setActiveReport((prevValue) => {
            return { ...prevValue, reportedChats: selectedChats, currentStep: ReportState.SELECT_TOPICS };
        });
    };

    const back = () => {
        setActiveReport((prevValue) => {
            return { ...prevValue, currentStep: prevValue.currentStep - 1 };
        });
    };

    return (
        <>
            <div className="flex flex-col gap-1">
                <Text fontSize={4}>{LocalizeText('help.emergency.chat_report.subtitle')}</Text>
                <Text>{LocalizeText('help.emergency.chat_report.description')}</Text>
            </div>
            <div className="nitro-help__list">
                {!userChats.length && <p className="ui-alert ui-alert--info">{LocalizeText('help.cfh.error.no_user_data')}</p>}
                {userChats.map((chat) => (
                    <button
                        key={chat.id}
                        type="button"
                        className={`ui-row ui-row--click${selectedChats.indexOf(chat) >= 0 ? ' is-active' : ''}`}
                        onClick={() => selectChat(chat)}
                    >
                        <span className="ui-row__copy">{chat.message}</span>
                    </button>
                ))}
            </div>
            <div className="nitro-help__actions">
                <button type="button" className="ui-pill" disabled={activeReport.reportType === ReportType.IM} onClick={back}>
                    {LocalizeText('generic.back')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" disabled={!canContinue} onClick={submitChats}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </button>
            </div>
        </>
    );
};
