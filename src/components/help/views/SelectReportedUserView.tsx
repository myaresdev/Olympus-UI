import { GetSessionDataManager, RoomObjectType } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { ChatEntryType, IReportedUser, LocalizeText, ReportState, SanitizeHtml } from '../../../api';
import { Text } from '../../../common';
import { useChatHistory, useHelp, useRoomUserListSnapshot } from '../../../hooks';

export const SelectReportedUserView: FC<{}> = (props) => {
    const [selectedUserId, setSelectedUserId] = useState(-1);
    const { chatHistory = [] } = useChatHistory();
    const roomUsers = useRoomUserListSnapshot();
    const { activeReport = null, setActiveReport = null } = useHelp();

    const availableUsers = useMemo(() => {
        const ownId = GetSessionDataManager().userId;
        const users: Map<number, IReportedUser> = new Map();

        chatHistory.forEach((chat) => {
            if (chat.type === ChatEntryType.TYPE_CHAT && chat.entityType === RoomObjectType.USER && chat.webId !== ownId && !users.has(chat.webId))
                users.set(chat.webId, { id: chat.webId, username: chat.name });
        });

        // nobody has chatted yet (fresh room, or the other user is silent): offer who is in the room instead
        if (!users.size) {
            roomUsers.forEach((user) => {
                if (user.type === RoomObjectType.USER && user.webID !== ownId && !users.has(user.webID))
                    users.set(user.webID, { id: user.webID, username: user.name });
            });
        }

        return Array.from(users.values());
    }, [chatHistory, roomUsers]);

    const submitUser = (userId: number) => {
        if (userId <= 0) return;

        setActiveReport((prevValue) => {
            return { ...prevValue, reportedUserId: userId, currentStep: ReportState.SELECT_CHATS };
        });
    };

    const selectUser = (userId: number) => {
        setSelectedUserId((prevValue) => {
            if (userId === prevValue) return -1;

            return userId;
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
                <Text fontSize={4}>{LocalizeText('help.emergency.main.step.two.title')}</Text>
                {availableUsers.length > 0 && <Text>{LocalizeText('report.user.pick.user')}</Text>}
            </div>
            <div className="nitro-help__list">
                {!availableUsers.length && <p className="ui-alert ui-alert--info">{LocalizeText('report.user.error.nolist')}</p>}
                {availableUsers.map((user) => (
                    <button
                        key={user.id}
                        type="button"
                        className={`ui-row ui-row--click${selectedUserId === user.id ? ' is-active' : ''}`}
                        onClick={() => selectUser(user.id)}
                    >
                        <span className="ui-row__copy" dangerouslySetInnerHTML={{ __html: SanitizeHtml(user.username) }} />
                    </button>
                ))}
            </div>
            <div className="nitro-help__actions">
                <button type="button" className="ui-pill" onClick={back}>
                    {LocalizeText('generic.back')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" disabled={selectedUserId <= 0} onClick={() => submitUser(selectedUserId)}>
                    {LocalizeText('help.emergency.main.submit.button')}
                </button>
            </div>
        </>
    );
};
