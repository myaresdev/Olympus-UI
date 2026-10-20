import { ExtendedForumData, PostMessageMessageComposer, PostThreadMessageEvent } from '@olympus/renderer';
import { FC, useCallback, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { Column, Flex, Text } from '../../../../common';
import { useMessageEvent, useNotification } from '../../../../hooks';

interface GroupForumNewThreadViewProps {
    groupId: number;
    forumData: ExtendedForumData;
    onBack: () => void;
    onThreadCreated: (threadId: number) => void;
}

export const GroupForumNewThreadView: FC<GroupForumNewThreadViewProps> = (props) => {
    const { groupId = 0, forumData = null, onBack = null, onThreadCreated = null } = props;
    const effectiveGroupId = forumData?.groupId || groupId;
    const [subject, setSubject] = useState<string>('');
    const [message, setMessage] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const { simpleAlert = null } = useNotification();

    useMessageEvent<PostThreadMessageEvent>(PostThreadMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.groupId !== effectiveGroupId) return;

        setIsSubmitting(false);
        setSubject('');
        setMessage('');

        if (onThreadCreated) onThreadCreated(parser.thread.threadId);
    });

    const submitThread = useCallback(() => {
        if (subject.trim().length < 10) {
            simpleAlert(LocalizeText('groupforum.compose.subject_too_short'));
            return;
        }

        if (message.trim().length < 10) {
            simpleAlert(LocalizeText('groupforum.compose.message_too_short'));
            return;
        }

        setIsSubmitting(true);
        // PostMessageMessageComposer with threadId=0 creates a new thread
        // params: groupId, threadId (0 for new), subject, message
        SendMessageComposer(new PostMessageMessageComposer(effectiveGroupId, 0, subject.trim(), message.trim()));
    }, [effectiveGroupId, subject, message, simpleAlert]);

    return (
        <Column className="nitro-group-forum__view" gap={0}>
            <Flex className="nitro-group-forum__toolbar" alignItems="center" justifyContent="between">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    <span className="nitro-group-forum__chevron" />
                    {LocalizeText('groupforum.view.back')}
                </button>
            </Flex>
            <Column className="nitro-group-forum__field" gap={0}>
                <Text className="nitro-group-forum__label">{LocalizeText('messageboard.message.thread.subject')}</Text>
                <input
                    type="text"
                    placeholder={LocalizeText('messageboard.message.thread.subject')}
                    maxLength={120}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                />
            </Column>
            <Column className="nitro-group-forum__field nitro-group-forum__field--grow" gap={0}>
                <Text className="nitro-group-forum__label">{LocalizeText('messageboard.forum.compose.message.header')}</Text>
                <textarea
                    placeholder={LocalizeText('messageboard.forum.compose.message.header')}
                    maxLength={4000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                />
            </Column>
            <Flex className="nitro-group-forum__footer">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    {LocalizeText('generic.cancel')}
                </button>
                <button
                    className="nitro-group-forum__pill nitro-group-forum__pill--accent"
                    type="button"
                    onClick={submitThread}
                    disabled={isSubmitting || subject.trim().length < 10 || message.trim().length < 10}
                >
                    {isSubmitting ? '...' : LocalizeText('messageboard.new.thread.button')}
                </button>
            </Flex>
        </Column>
    );
};
