import { ExtendedForumData, UpdateForumSettingsMessageComposer } from '@olympus/renderer';
import { FC, useCallback, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../../../api';
import { Column, Flex, Text } from '../../../../common';

// Permission levels: 0 = EVERYONE, 1 = MEMBERS, 2 = ADMINS, 3 = OWNER
const PERMISSION_EVERYONE = 0;
const PERMISSION_MEMBERS = 1;
const PERMISSION_ADMINS = 2;
const PERMISSION_OWNER = 3;

interface GroupForumSettingsViewProps {
    groupId: number;
    forumData: ExtendedForumData;
    onBack: () => void;
}

export const GroupForumSettingsView: FC<GroupForumSettingsViewProps> = (props) => {
    const { groupId = 0, forumData = null, onBack = null } = props;
    const effectiveGroupId = forumData?.groupId || groupId;
    const [readPermission, setReadPermission] = useState<number>(forumData?.readPermissions ?? PERMISSION_EVERYONE);
    const [postMessagePermission, setPostMessagePermission] = useState<number>(forumData?.postMessagePermissions ?? PERMISSION_MEMBERS);
    const [postThreadPermission, setPostThreadPermission] = useState<number>(forumData?.postThreadPermissions ?? PERMISSION_MEMBERS);
    const [moderatePermission, setModeratePermission] = useState<number>(forumData?.moderatePermissions ?? PERMISSION_ADMINS);

    const saveSettings = useCallback(() => {
        SendMessageComposer(
            new UpdateForumSettingsMessageComposer(effectiveGroupId, readPermission, postMessagePermission, postThreadPermission, moderatePermission)
        );

        onBack();
    }, [effectiveGroupId, readPermission, postMessagePermission, postThreadPermission, moderatePermission, onBack]);

    const getPermissionOptions = (includeOwner: boolean = false) => {
        const options = [
            { value: PERMISSION_EVERYONE, label: LocalizeText('groupforum.permissions.option_all') },
            { value: PERMISSION_MEMBERS, label: LocalizeText('groupforum.permissions.option_group_members') },
            { value: PERMISSION_ADMINS, label: LocalizeText('groupforum.permissions.option_group_admins') }
        ];

        if (includeOwner) {
            options.push({ value: PERMISSION_OWNER, label: LocalizeText('groupforum.permissions.option_owner') });
        }

        return options;
    };

    return (
        <Column className="nitro-group-forum__view" gap={0}>
            <Flex className="nitro-group-forum__toolbar" alignItems="center" justifyContent="between">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    <span className="nitro-group-forum__chevron" />
                    {LocalizeText('groupforum.view.back')}
                </button>
            </Flex>
            <Column className="nitro-group-forum__fields" gap={0}>
                <Column className="nitro-group-forum__field" gap={0}>
                    <Text className="nitro-group-forum__label">{LocalizeText('groupforum.permissions.read_label')}</Text>
                    <select value={readPermission} onChange={(e) => setReadPermission(parseInt(e.target.value))}>
                        {getPermissionOptions().map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </Column>
                <Column className="nitro-group-forum__field" gap={0}>
                    <Text className="nitro-group-forum__label">{LocalizeText('groupforum.permissions.post_message_label')}</Text>
                    <select
                        value={postMessagePermission}
                        onChange={(e) => setPostMessagePermission(parseInt(e.target.value))}
                    >
                        {getPermissionOptions(true).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </Column>
                <Column className="nitro-group-forum__field" gap={0}>
                    <Text className="nitro-group-forum__label">{LocalizeText('groupforum.permissions.post_thread_label')}</Text>
                    <select
                        value={postThreadPermission}
                        onChange={(e) => setPostThreadPermission(parseInt(e.target.value))}
                    >
                        {getPermissionOptions(true).map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </Column>
                <Column className="nitro-group-forum__field" gap={0}>
                    <Text className="nitro-group-forum__label">{LocalizeText('groupforum.permissions.moderate_label')}</Text>
                    <select value={moderatePermission} onChange={(e) => setModeratePermission(parseInt(e.target.value))}>
                        {[
                            { value: PERMISSION_ADMINS, label: LocalizeText('groupforum.permissions.option_group_admins') },
                            { value: PERMISSION_OWNER, label: LocalizeText('groupforum.permissions.option_owner') }
                        ].map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </Column>
            </Column>
            <Flex className="nitro-group-forum__footer">
                <button className="nitro-group-forum__pill" type="button" onClick={onBack}>
                    {LocalizeText('generic.cancel')}
                </button>
                <button className="nitro-group-forum__pill nitro-group-forum__pill--accent" type="button" onClick={saveSettings}>
                    {LocalizeText('groupforum.settings.ok')}
                </button>
            </Flex>
        </Column>
    );
};
