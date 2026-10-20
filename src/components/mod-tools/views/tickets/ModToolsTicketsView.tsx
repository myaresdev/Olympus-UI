import { GetSessionDataManager, IssueMessageData } from '@olympus/renderer';
import { FC, useMemo, useState } from 'react';
import { FaCheckSquare, FaInbox, FaListUl, FaUserCheck } from 'react-icons/fa';
import { LocalizeText } from '../../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardTabsItemView, NitroCardTabsView, NitroCardView } from '../../../../common';
import { useModTools } from '../../../../hooks';
import { ModToolsIssueInfoView } from './ModToolsIssueInfoView';
import { ModToolsMyIssuesTabView } from './ModToolsMyIssuesTabView';
import { ModToolsOpenIssuesTabView } from './ModToolsOpenIssuesTabView';
import { ModToolsPickedIssuesTabView } from './ModToolsPickedIssuesTabView';

interface ModToolsTicketsViewProps {
    onCloseClick: () => void;
}

interface TabBadgeProps {
    label: string;
    count: number;
    icon: React.ReactNode;
    tone: 'amber' | 'sky' | 'zinc';
}

const TONE_MAP: Record<TabBadgeProps['tone'], string> = {
    amber: ' nitro-mod-tools__tab-count--warn',
    sky: ' nitro-mod-tools__tab-count--info',
    zinc: ''
};

const TabLabel: FC<TabBadgeProps> = ({ label, count, icon, tone }) => (
    <span className="nitro-mod-tools__tab-label">
        {icon}
        <span>{label}</span>
        {count > 0 && <span className={`nitro-mod-tools__tab-count${TONE_MAP[tone]}`}>{count > 99 ? '99+' : count}</span>}
    </span>
);

export const ModToolsTicketsView: FC<ModToolsTicketsViewProps> = (props) => {
    const { onCloseClick = null } = props;
    const [currentTab, setCurrentTab] = useState<number>(0);
    const [issueInfoWindows, setIssueInfoWindows] = useState<number[]>([]);
    const { tickets = [] } = useModTools();

    const { openIssues, myIssues, pickedIssues } = useMemo(() => {
        const ownId = GetSessionDataManager()?.userId;
        return {
            openIssues: tickets.filter((issue) => issue.state === IssueMessageData.STATE_OPEN),
            myIssues: tickets.filter((issue) => issue.state === IssueMessageData.STATE_PICKED && issue.pickerUserId === ownId),
            pickedIssues: tickets.filter((issue) => issue.state === IssueMessageData.STATE_PICKED)
        };
    }, [tickets]);

    const closeIssue = (issueId: number) => {
        setIssueInfoWindows((prevValue) => {
            const newValue = [...prevValue];
            const existingIndex = newValue.indexOf(issueId);

            if (existingIndex >= 0) newValue.splice(existingIndex, 1);

            return newValue;
        });
    };

    const handleIssue = (issueId: number) => {
        setIssueInfoWindows((prevValue) => {
            const newValue = [...prevValue];
            const existingIndex = newValue.indexOf(issueId);

            if (existingIndex === -1) newValue.push(issueId);
            else newValue.splice(existingIndex, 1);

            return newValue;
        });
    };

    const renderTab = () => {
        switch (currentTab) {
            case 0:
                return <ModToolsOpenIssuesTabView openIssues={openIssues} />;
            case 1:
                return <ModToolsMyIssuesTabView handleIssue={handleIssue} myIssues={myIssues} />;
            case 2:
                return <ModToolsPickedIssuesTabView pickedIssues={pickedIssues} />;
        }
        return null;
    };

    return (
        <>
            <NitroCardView className="nitro-mod-tools-tickets nitro-mod-tools-window">
                <NitroCardHeaderView headerText={LocalizeText('modtools.tickets.title')} onCloseClick={onCloseClick} />
                <NitroCardTabsView classNames={['nitro-mod-tools__tabs-shell']}>
                    <NitroCardTabsItemView isActive={currentTab === 0} onClick={() => setCurrentTab(0)}>
                        <TabLabel label={LocalizeText('modtools.tickets.tab.open')} count={openIssues.length} icon={<FaListUl size={10} />} tone="amber" />
                    </NitroCardTabsItemView>
                    <NitroCardTabsItemView isActive={currentTab === 1} onClick={() => setCurrentTab(1)}>
                        <TabLabel label={LocalizeText('modtools.tickets.tab.mine')} count={myIssues.length} icon={<FaUserCheck size={10} />} tone="sky" />
                    </NitroCardTabsItemView>
                    <NitroCardTabsItemView isActive={currentTab === 2} onClick={() => setCurrentTab(2)}>
                        <TabLabel
                            label={LocalizeText('modtools.tickets.tab.picked')}
                            count={pickedIssues.length}
                            icon={<FaCheckSquare size={10} />}
                            tone="zinc"
                        />
                    </NitroCardTabsItemView>
                </NitroCardTabsView>
                <NitroCardContentView gap={0} overflow="hidden">
                    <div className={`nitro-mod-tools__hero${openIssues.length > 0 ? ' nitro-mod-tools__hero--warn' : ''}`}>
                        <span className="nitro-mod-tools__hero-icon">
                            <FaInbox size={12} />
                        </span>
                        <div className="nitro-mod-tools__hero-copy">
                            <span className="nitro-mod-tools__hero-title">{LocalizeText('modtools.tickets.queue.title')}</span>
                            <span className="nitro-mod-tools__hero-subtitle">
                                {LocalizeText('modtools.tickets.queue.subtitle', ['open', 'picked'], [String(openIssues.length), String(pickedIssues.length)])}
                            </span>
                        </div>
                        {openIssues.length > 0 && <span className="nitro-mod-tools__badge nitro-mod-tools__badge--warn">{openIssues.length}</span>}
                    </div>
                    {renderTab()}
                </NitroCardContentView>
            </NitroCardView>
            {issueInfoWindows &&
                issueInfoWindows.length > 0 &&
                issueInfoWindows.map((issueId) => <ModToolsIssueInfoView key={issueId} issueId={issueId} onIssueInfoClosed={closeIssue} />)}
        </>
    );
};
