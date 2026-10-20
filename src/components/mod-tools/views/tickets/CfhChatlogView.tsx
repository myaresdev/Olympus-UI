import { CfhChatlogData, CfhChatlogEvent, GetCfhChatlogMessageComposer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaSpinner } from 'react-icons/fa';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';
import { ChatlogView } from '../chatlog/ChatlogView';

interface CfhChatlogViewProps {
    issueId: number;
    onCloseClick(): void;
}

export const CfhChatlogView: FC<CfhChatlogViewProps> = (props) => {
    const { onCloseClick = null, issueId = null } = props;
    const [chatlogData, setChatlogData] = useState<CfhChatlogData>(null);

    useMessageEvent<CfhChatlogEvent>(CfhChatlogEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.issueId !== issueId) return;

        setChatlogData(parser.data);
    });

    useEffect(() => {
        SendMessageComposer(new GetCfhChatlogMessageComposer(issueId));
    }, [issueId]);

    return (
        <NitroCardView
            className="nitro-mod-tools-chatlog nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView
                headerText={LocalizeText('modtools.tickets.cfh.chatlog.title', ['issueId'], [issueId.toString()])}
                onCloseClick={onCloseClick}
            />
            <NitroCardContentView gap={0} overflow="hidden">
                {chatlogData ? (
                    <ChatlogView records={[chatlogData.chatRecord]} />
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
