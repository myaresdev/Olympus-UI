import {
    CreateLinkEvent,
    GetModeratorUserInfoMessageComposer,
    ModeratorActionResultMessageEvent,
    ModeratorUserInfoData,
    ModeratorUserInfoEvent
} from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { FaBan, FaCommentDots, FaDoorOpen, FaEnvelope, FaExchangeAlt, FaExclamationTriangle, FaGavel, FaSync } from 'react-icons/fa';
import { FriendlyTime, LocalizeText, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useMessageEvent, useRoomUserListSnapshot } from '../../../../hooks';
import { ModToolsUserModActionView } from './ModToolsUserModActionView';
import { ModToolsUserRoomVisitsView } from './ModToolsUserRoomVisitsView';
import { ModToolsUserSendMessageView } from './ModToolsUserSendMessageView';

interface ModToolsUserViewProps {
    userId: number;
    onCloseClick: () => void;
}

interface StatCardProps {
    icon: React.ReactNode;
    label: string;
    value: number | string;
    tone?: 'neutral' | 'warn' | 'danger';
}

const StatCard: FC<StatCardProps> = ({ icon, label, value, tone = 'neutral' }) => {
    const numericValue = typeof value === 'number' ? value : parseInt(value as string, 10);
    const isElevated = !Number.isNaN(numericValue) && numericValue > 0;
    const toneClass = tone !== 'neutral' && isElevated ? ` nitro-mod-tools__tile--${tone}` : '';

    return (
        <div className={`nitro-mod-tools__tile${toneClass}`}>
            <div className="nitro-mod-tools__tile-label">
                {icon}
                <span>{label}</span>
            </div>
            <div className="nitro-mod-tools__tile-value">{value}</div>
        </div>
    );
};

const Section: FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="nitro-mod-tools__section">
        <div className="nitro-mod-tools__section-title nitro-mod-tools__section-title--rule">{title}</div>
        <dl className="nitro-mod-tools__fields">{children}</dl>
    </div>
);

const Field: FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    <>
        <dt>{label}</dt>
        <dd>{value || value === 0 ? value : <span className="nitro-mod-tools__empty-value">-</span>}</dd>
    </>
);

export const ModToolsUserView: FC<ModToolsUserViewProps> = (props) => {
    const { onCloseClick = null, userId = null } = props;
    const [userInfo, setUserInfo] = useState<ModeratorUserInfoData>(null);
    const [sendMessageVisible, setSendMessageVisible] = useState(false);
    const [modActionVisible, setModActionVisible] = useState(false);
    const [roomVisitsVisible, setRoomVisitsVisible] = useState(false);
    // Reactive presence: if the target user is currently in the room
    // we're observing, they're online — irrespective of what the
    // one-shot ModeratorUserInfoData.online said when the panel opened.
    const roomUserList = useRoomUserListSnapshot();
    const isPresentInCurrentRoom = useMemo(() => roomUserList.some((user) => user && user.webID === userId), [roomUserList, userId]);
    const isOnline = isPresentInCurrentRoom || !!(userInfo && userInfo.online);
    const presenceLabel = isPresentInCurrentRoom
        ? LocalizeText('modtools.userinfo.presence.in_room')
        : isOnline
          ? LocalizeText('modtools.userinfo.presence.online')
          : LocalizeText('modtools.userinfo.presence.offline');
    const presenceTitle = isPresentInCurrentRoom
        ? LocalizeText('modtools.userinfo.presence.in_room.title')
        : isOnline
          ? LocalizeText('modtools.userinfo.presence.online.title')
          : LocalizeText('modtools.userinfo.presence.offline.title');
    const presenceTone = isPresentInCurrentRoom ? 'ok' : isOnline ? 'info' : null;
    const presencePillClass = presenceTone ? ` nitro-mod-tools__badge--${presenceTone}` : '';
    const presenceDotClass = presenceTone ? ` nitro-mod-tools__dot--${presenceTone}` : '';

    const refresh = () => SendMessageComposer(new GetModeratorUserInfoMessageComposer(userId));

    useMessageEvent<ModeratorUserInfoEvent>(ModeratorUserInfoEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.userId !== userId) return;

        setUserInfo(parser.data);
    });

    // Refresh counters (cfhCount / banCount / cautionCount /
    // lastSanctionTime) after the moderator applies a sanction on THIS
    // user — otherwise the table stays frozen on the values at panel
    // open. Parser carries userId so we can filter precisely.
    useMessageEvent<ModeratorActionResultMessageEvent>(ModeratorActionResultMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !parser.success || parser.userId !== userId) return;

        refresh();
    });

    useEffect(() => {
        SendMessageComposer(new GetModeratorUserInfoMessageComposer(userId));
    }, [userId]);

    if (!userInfo) return null;

    return (
        <>
            <NitroCardView
                className="nitro-mod-tools-user nitro-mod-tools-window"
                theme="primary-slim"
                windowPosition={DraggableWindowPosition.TOP_LEFT}
            >
                <NitroCardHeaderView
                    headerText={LocalizeText('modtools.userinfo.title', ['username'], [userInfo.userName])}
                    onCloseClick={() => onCloseClick()}
                />
                <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                    {/* Identity header: name + presence pill + manual refresh */}
                    <div className="nitro-mod-tools__hero nitro-mod-tools__hero--info">
                        <div className="nitro-mod-tools__hero-copy">
                            <span className="nitro-mod-tools__hero-title">{userInfo.userName}</span>
                            <span className="nitro-mod-tools__hero-subtitle">
                                ID #{userInfo.userId}
                                {userInfo.userClassification ? ` · ${userInfo.userClassification}` : ''}
                            </span>
                        </div>
                        <span className={`nitro-mod-tools__badge${presencePillClass}`} title={presenceTitle}>
                            <span className={`nitro-mod-tools__dot${presenceDotClass}`} />
                            {presenceLabel}
                        </span>
                        <button type="button" className="nitro-mod-tools__icon-button" onClick={refresh} title={LocalizeText('modtools.userinfo.refresh')}>
                            <FaSync size={12} />
                        </button>
                    </div>

                    {/* Moderation stat strip */}
                    <div className="nitro-mod-tools__tiles">
                        <StatCard
                            icon={<FaExclamationTriangle size={10} />}
                            label={LocalizeText('modtools.userinfo.stat.cfh')}
                            tone="warn"
                            value={userInfo.cfhCount}
                        />
                        <StatCard
                            icon={<FaGavel size={10} />}
                            label={LocalizeText('modtools.userinfo.stat.cautions')}
                            tone="warn"
                            value={userInfo.cautionCount}
                        />
                        <StatCard icon={<FaBan size={10} />} label={LocalizeText('modtools.userinfo.stat.bans')} tone="danger" value={userInfo.banCount} />
                        <StatCard
                            icon={<FaExchangeAlt size={10} />}
                            label={LocalizeText('modtools.userinfo.stat.trade.locks')}
                            tone="danger"
                            value={userInfo.tradingLockCount}
                        />
                    </div>

                    {/* Body sections */}
                    <div className="nitro-mod-tools__scroll">
                        <Section title={LocalizeText('modtools.userinfo.section.account')}>
                            <Field label={LocalizeText('modtools.userinfo.primaryEmailAddress')} value={userInfo.primaryEmailAddress} />
                            <Field
                                label={LocalizeText('modtools.userinfo.registrationAgeInMinutes')}
                                value={FriendlyTime.format(userInfo.registrationAgeInMinutes * 60, '.ago', 2)}
                            />
                            <Field label={LocalizeText('modtools.userinfo.userClassification')} value={userInfo.userClassification} />
                        </Section>
                        <Section title={LocalizeText('modtools.userinfo.section.activity')}>
                            <Field
                                label={LocalizeText('modtools.userinfo.minutesSinceLastLogin')}
                                value={FriendlyTime.format(userInfo.minutesSinceLastLogin * 60, '.ago', 2)}
                            />
                            <Field label={LocalizeText('modtools.userinfo.lastPurchaseDate')} value={userInfo.lastPurchaseDate} />
                        </Section>
                        <Section title={LocalizeText('modtools.userinfo.section.sanctions')}>
                            <Field label={LocalizeText('modtools.userinfo.abusiveCfhCount')} value={userInfo.abusiveCfhCount} />
                            <Field label={LocalizeText('modtools.userinfo.lastSanctionTime')} value={userInfo.lastSanctionTime} />
                            <Field label={LocalizeText('modtools.userinfo.identityRelatedBanCount')} value={userInfo.identityRelatedBanCount} />
                        </Section>
                        <Section title={LocalizeText('modtools.userinfo.section.trading')}>
                            <Field label={LocalizeText('modtools.userinfo.tradingExpiryDate')} value={userInfo.tradingExpiryDate} />
                        </Section>
                    </div>

                    {/* Action bar */}
                    <div className="nitro-mod-tools__actions nitro-mod-tools__actions--rule">
                        <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--primary" onClick={() => CreateLinkEvent(`mod-tools/open-user-chatlog/${userId}`)}>
                            <FaCommentDots size={12} /> <span>{LocalizeText('modtools.userinfo.button.room.chat')}</span>
                        </button>
                        <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--primary" onClick={() => setSendMessageVisible((prev) => !prev)}>
                            <FaEnvelope size={12} /> <span>{LocalizeText('modtools.userinfo.button.send.message')}</span>
                        </button>
                        <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--primary" onClick={() => setRoomVisitsVisible((prev) => !prev)}>
                            <FaDoorOpen size={12} /> <span>{LocalizeText('modtools.userinfo.button.room.visits')}</span>
                        </button>
                        <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--danger" onClick={() => setModActionVisible((prev) => !prev)}>
                            <FaGavel size={12} /> <span>{LocalizeText('modtools.userinfo.button.mod.action')}</span>
                        </button>
                    </div>
                </NitroCardContentView>
            </NitroCardView>
            {sendMessageVisible && (
                <ModToolsUserSendMessageView user={{ userId: userId, username: userInfo.userName }} onCloseClick={() => setSendMessageVisible(false)} />
            )}
            {modActionVisible && (
                <ModToolsUserModActionView user={{ userId: userId, username: userInfo.userName }} onCloseClick={() => setModActionVisible(false)} />
            )}
            {roomVisitsVisible && <ModToolsUserRoomVisitsView userId={userId} onCloseClick={() => setRoomVisitsVisible(false)} />}
        </>
    );
};
