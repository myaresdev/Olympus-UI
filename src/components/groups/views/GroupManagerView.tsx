import { GroupBadgePart, GroupInformationEvent, GroupSettingsEvent } from '@olympus/renderer';
import { FC, useState } from 'react';
import { IGroupData, LocalizeText } from '../../../api';
import { Column, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useMessageEvent } from '../../../hooks';
import { GroupTabBadgeView } from './tabs/GroupTabBadgeView';
import { GroupTabColorsView } from './tabs/GroupTabColorsView';
import { GroupTabIdentityView } from './tabs/GroupTabIdentityView';
import { GroupTabSettingsView } from './tabs/GroupTabSettingsView';

const TABS: number[] = [1, 2, 3, 5];

export const GroupManagerView: FC<{}> = (props) => {
    const [currentTab, setCurrentTab] = useState<number>(1);
    const [closeAction, setCloseAction] = useState<{ action: () => boolean }>(null);
    const [groupData, setGroupData] = useState<IGroupData>(null);

    const onClose = () => {
        setCloseAction((prevValue) => {
            if (prevValue && prevValue.action) prevValue.action();

            return null;
        });

        setGroupData(null);
    };

    const changeTab = (tab: number) => {
        if (closeAction && closeAction.action) closeAction.action();

        setCurrentTab(tab);
    };

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();

        if (!groupData || groupData.groupId !== parser.id) return;

        setGroupData((prevValue) => {
            const newValue = { ...prevValue };

            newValue.groupName = parser.title;
            newValue.groupDescription = parser.description;
            newValue.groupState = parser.type;
            newValue.groupCanMembersDecorate = parser.canMembersDecorate;

            return newValue;
        });
    });

    useMessageEvent<GroupSettingsEvent>(GroupSettingsEvent, (event) => {
        const parser = event.getParser();

        const groupBadgeParts: GroupBadgePart[] = [];

        parser.badgeParts.forEach((part, id) => {
            groupBadgeParts.push(new GroupBadgePart(part.isBase ? GroupBadgePart.BASE : GroupBadgePart.SYMBOL, part.key, part.color, part.position));
        });

        setGroupData({
            groupId: parser.id,
            groupName: parser.title,
            groupDescription: parser.description,
            groupHomeroomId: parser.roomId,
            groupState: parser.state,
            groupCanMembersDecorate: parser.canMembersDecorate,
            groupHasForum: parser.hasForum,
            groupColors: [parser.colorA, parser.colorB],
            groupBadgeParts
        });
    });

    if (!groupData || groupData.groupId <= 0) return null;

    return (
        <NitroCardView className="nitro-group-manager min-w-0 w-[560px]" isResizable={false}>
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <div className="nitro-group-manager__brand">
                    <span className="nitro-group-manager__brand-title">{LocalizeText('group.window.title')}</span>
                    <span className="nitro-group-manager__brand-subtitle" title={groupData.groupName}>{groupData.groupName}</span>
                </div>
            </NitroCardHeaderView>
            <div className="nitro-group-manager__tabs" role="tablist">
                {TABS.map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={currentTab === tab}
                        className={`nitro-group-manager__tab${currentTab === tab ? ' is-active' : ''}`}
                        onClick={() => changeTab(tab)}
                    >
                        {LocalizeText(`group.edit.tab.${tab}`)}
                    </button>
                ))}
            </div>
            <NitroCardContentView className="nitro-group-manager__content" overflow="auto">
                <div className="nitro-group-manager__section">
                    <span className="nitro-group-manager__section-title">{LocalizeText(`group.edit.tabcaption.${currentTab}`)}</span>
                    <span className="nitro-group-manager__note">{LocalizeText(`group.edit.tabdesc.${currentTab}`)}</span>
                </div>
                <Column grow className="nitro-group-manager__pane" overflow="hidden">
                    {currentTab === 1 && (
                        <GroupTabIdentityView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} onClose={onClose} />
                    )}
                    {currentTab === 2 && (
                        <GroupTabBadgeView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} skipDefault={true} />
                    )}
                    {currentTab === 3 && <GroupTabColorsView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
                    {currentTab === 5 && <GroupTabSettingsView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
                </Column>
            </NitroCardContentView>
        </NitroCardView>
    );
};
