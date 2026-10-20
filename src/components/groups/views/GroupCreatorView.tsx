import { GroupBadgePartsComposer, GroupBuyComposer, GroupBuyDataComposer, GroupBuyDataEvent } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaUsers } from 'react-icons/fa';
import { HasHabboClub, IGroupData, LocalizeText, SendMessageComposer } from '../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useMessageEvent } from '../../../hooks';
import { GroupTabBadgeView } from './tabs/GroupTabBadgeView';
import { GroupTabColorsView } from './tabs/GroupTabColorsView';
import { GroupTabCreatorConfirmationView } from './tabs/GroupTabCreatorConfirmationView';
import { GroupTabIdentityView } from './tabs/GroupTabIdentityView';

interface GroupCreatorViewProps {
    onClose: () => void;
}

const TABS: number[] = [1, 2, 3, 4];

let isBuyingGroup = false;

export const GroupCreatorView: FC<GroupCreatorViewProps> = (props) => {
    const { onClose = null } = props;
    const [currentTab, setCurrentTab] = useState<number>(1);
    const [closeAction, setCloseAction] = useState<{ action: () => boolean }>(null);
    const [groupData, setGroupData] = useState<IGroupData>(null);
    const [availableRooms, setAvailableRooms] = useState<{ id: number; name: string }[]>(null);
    const [purchaseCost, setPurchaseCost] = useState<number>(0);

    const onCloseClose = () => {
        setCloseAction(null);
        setGroupData(null);

        if (onClose) onClose();
    };

    const buyGroup = () => {
        if (!groupData || isBuyingGroup) return;

        isBuyingGroup = true;
        setTimeout(() => (isBuyingGroup = false), 5000);

        const badge = [];

        groupData.groupBadgeParts.forEach((part) => {
            if (part.code) {
                badge.push(part.key);
                badge.push(part.color);
                badge.push(part.position);
            }
        });

        SendMessageComposer(
            new GroupBuyComposer(
                groupData.groupName,
                groupData.groupDescription,
                groupData.groupHomeroomId,
                groupData.groupColors[0],
                groupData.groupColors[1],
                badge
            )
        );
    };

    const previousStep = () => {
        if (closeAction && closeAction.action) {
            if (!closeAction.action()) return;
        }

        if (currentTab === 1) {
            onClose();

            return;
        }

        setCurrentTab((value) => value - 1);
    };

    const nextStep = () => {
        if (closeAction && closeAction.action) {
            if (!closeAction.action()) return;
        }

        if (currentTab === 4) {
            buyGroup();

            return;
        }

        setCurrentTab((value) => (value === 4 ? value : value + 1));
    };

    useMessageEvent<GroupBuyDataEvent>(GroupBuyDataEvent, (event) => {
        const parser = event.getParser();

        const rooms: { id: number; name: string }[] = [];

        parser.availableRooms.forEach((name, id) => rooms.push({ id, name }));

        setAvailableRooms(rooms);
        setPurchaseCost(parser.groupCost);
    });

    useEffect(() => {
        setCurrentTab(1);

        setGroupData({
            groupId: -1,
            groupName: '',
            groupDescription: '',
            groupHomeroomId: -1,
            groupState: 1,
            groupCanMembersDecorate: true,
            groupHasForum: false,
            groupColors: [],
            groupBadgeParts: []
        });

        SendMessageComposer(new GroupBuyDataComposer());
        SendMessageComposer(new GroupBadgePartsComposer());
    }, [setGroupData]);

    if (!groupData) return null;

    const stepImageClass =
        currentTab === 1
            ? 'nitro-group-creator__art--1'
            : currentTab === 2
              ? 'nitro-group-creator__art--2'
              : currentTab === 3
                ? 'nitro-group-creator__art--3'
                : 'nitro-group-creator__art--4';
    const canBuy = HasHabboClub();

    return (
        <NitroCardView className="nitro-group-creator ui-flat ui-flat--brand ui-flat--forms min-w-0 w-[440px]" theme="primary-slim">
            <NitroCardHeaderView headerText="" onCloseClick={onCloseClose}>
                <div className="ui-brand">
                    <div className="ui-brand__icon">
                        <FaUsers size={22} />
                    </div>
                    <div className="ui-brand__copy">
                        <span className="ui-brand__title">{LocalizeText('group.create.title')}</span>
                        <span className="ui-brand__subtitle">{LocalizeText(`group.create.stepcaption.${currentTab}`)}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-group-creator__content">
                <div className="ui-pill-row ui-pill-row--grid nitro-group-creator__steps" role="tablist">
                    {TABS.map((tab) => (
                        <span
                            key={tab}
                            className={`ui-pill ui-pill--sm${currentTab === tab ? ' is-active' : ''}${tab < currentTab ? ' is-done' : ''}`}
                            aria-selected={currentTab === tab}
                            role="tab"
                        >
                            {LocalizeText(`group.create.steplabel.${tab}`)}
                        </span>
                    ))}
                </div>
                <div className="ui-pane nitro-group-creator__caption">
                    <div className={`nitro-group-creator__art ${stepImageClass}`} />
                    <div className="ui-brand__copy">
                        <span className="ui-pane__title">{LocalizeText(`group.create.stepcaption.${currentTab}`)}</span>
                        <span className="ui-note">{LocalizeText(`group.create.stepdesc.${currentTab}`)}</span>
                    </div>
                </div>
                <div className="nitro-group-creator__step">
                    {currentTab === 1 && (
                        <GroupTabIdentityView
                            availableRooms={availableRooms}
                            groupData={groupData}
                            isCreator={true}
                            setCloseAction={setCloseAction}
                            setGroupData={setGroupData}
                            onClose={null}
                        />
                    )}
                    {currentTab === 2 && <GroupTabBadgeView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
                    {currentTab === 3 && <GroupTabColorsView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
                    {currentTab === 4 && <GroupTabCreatorConfirmationView groupData={groupData} purchaseCost={purchaseCost} setGroupData={setGroupData} />}
                </div>
                <div className="ui-actions nitro-group-creator__actions">
                    <button type="button" className="ui-pill" onClick={previousStep}>
                        {LocalizeText(currentTab === 1 ? 'generic.cancel' : 'group.create.previousstep')}
                    </button>
                    <button
                        type="button"
                        className={`ui-pill ${currentTab === 4 && !canBuy ? 'ui-pill--danger' : 'ui-pill--accent'}`}
                        disabled={currentTab === 4 && !canBuy}
                        onClick={nextStep}
                    >
                        {LocalizeText(currentTab === 4 ? (canBuy ? 'group.create.confirm.buy' : 'group.create.confirm.viprequired') : 'group.create.nextstep')}
                    </button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
