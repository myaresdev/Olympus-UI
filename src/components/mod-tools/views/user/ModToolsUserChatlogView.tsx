import { ChatRecordData, GetUserChatlogMessageComposer, UserChatlogEvent } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaSpinner } from 'react-icons/fa';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';
import { ChatlogView } from '../chatlog/ChatlogView';

interface ModToolsUserChatlogViewProps {
    userId: number;
    onCloseClick: () => void;
}

export const ModToolsUserChatlogView: FC<ModToolsUserChatlogViewProps> = (props) => {
    const { userId = null, onCloseClick = null } = props;
    const [userChatlog, setUserChatlog] = useState<ChatRecordData[]>(null);
    const [username, setUsername] = useState<string>(null);

    useMessageEvent<UserChatlogEvent>(UserChatlogEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.userId !== userId) return;

        setUsername(parser.data.username);
        setUserChatlog(parser.data.roomChatlogs);
    });

    useEffect(() => {
        SendMessageComposer(new GetUserChatlogMessageComposer(userId));
    }, [userId]);

    return (
        <NitroCardView
            className="nitro-mod-tools-chatlog nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView
                headerText={username ? LocalizeText('modtools.user.chatlog.title.with', ['username'], [username]) : LocalizeText('modtools.user.chatlog.title')}
                onCloseClick={onCloseClick}
            />
            <NitroCardContentView gap={0} overflow="hidden">
                {userChatlog ? (
                    <ChatlogView key={username ?? ''} initialQuery={username ?? ''} records={userChatlog} />
                ) : (
                    <div className="nitro-mod-tools__empty">
                        <FaSpinner className="nitro-mod-tools__spin" size={22} />
                        <span>{LocalizeText('modtools.user.chatlog.loading')}</span>
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
