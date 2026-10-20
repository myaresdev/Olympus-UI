import {
    CallForHelpTopicData,
    DefaultSanctionMessageComposer,
    ModAlertMessageComposer,
    ModBanMessageComposer,
    ModKickMessageComposer,
    ModMessageMessageComposer,
    ModMuteMessageComposer,
    ModTradingLockMessageComposer
} from '@olympus/renderer';
import { FC, useMemo, useRef, useState } from 'react';
import { FaBan, FaBolt, FaEnvelope, FaExclamationTriangle, FaGavel, FaHistory, FaUserSlash, FaVolumeMute } from 'react-icons/fa';
import { ISelectedUser, LocalizeText, ModActionDefinition, NotificationAlertType, SendMessageComposer } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useModTools, useNotification } from '../../../../hooks';

interface ModToolsUserModActionViewProps {
    user: ISelectedUser;
    onCloseClick: () => void;
}

const MOD_ACTION_DEFINITIONS = [
    new ModActionDefinition(1, 'Alert', ModActionDefinition.ALERT, 1, 0),
    new ModActionDefinition(2, 'Mute 1h', ModActionDefinition.MUTE, 2, 0),
    new ModActionDefinition(3, 'Ban 18h', ModActionDefinition.BAN, 3, 0),
    new ModActionDefinition(4, 'Ban 7 days', ModActionDefinition.BAN, 4, 0),
    new ModActionDefinition(5, 'Ban 30 days (step 1)', ModActionDefinition.BAN, 5, 0),
    new ModActionDefinition(7, 'Ban 30 days (step 2)', ModActionDefinition.BAN, 7, 0),
    new ModActionDefinition(6, 'Ban 100 years', ModActionDefinition.BAN, 6, 0),
    new ModActionDefinition(106, 'Ban avatar-only 100 years', ModActionDefinition.BAN, 6, 0),
    new ModActionDefinition(101, 'Kick', ModActionDefinition.KICK, 0, 0),
    new ModActionDefinition(102, 'Lock trade 1 week', ModActionDefinition.TRADE_LOCK, 0, 168),
    new ModActionDefinition(104, 'Lock trade permanent', ModActionDefinition.TRADE_LOCK, 0, 876000),
    new ModActionDefinition(105, 'Message', ModActionDefinition.MESSAGE, 0, 0)
];

const ACTION_ICONS: Record<number, React.ReactNode> = {
    [ModActionDefinition.ALERT]: <FaExclamationTriangle size={10} />,
    [ModActionDefinition.MUTE]: <FaVolumeMute size={10} />,
    [ModActionDefinition.BAN]: <FaBan size={10} />,
    [ModActionDefinition.KICK]: <FaUserSlash size={10} />,
    [ModActionDefinition.TRADE_LOCK]: <FaGavel size={10} />,
    [ModActionDefinition.MESSAGE]: <FaEnvelope size={10} />
};

const ACTION_TONE: Record<number, string> = {
    [ModActionDefinition.ALERT]: 'nitro-mod-tools__badge--warn',
    [ModActionDefinition.MUTE]: 'nitro-mod-tools__badge--info',
    [ModActionDefinition.BAN]: 'nitro-mod-tools__badge--danger',
    [ModActionDefinition.KICK]: 'nitro-mod-tools__badge--kick',
    [ModActionDefinition.TRADE_LOCK]: 'nitro-mod-tools__badge--trade',
    [ModActionDefinition.MESSAGE]: ''
};

const formatSanctionTime = (at: number) => {
    try {
        return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
        return '';
    }
};

export const ModToolsUserModActionView: FC<ModToolsUserModActionViewProps> = (props) => {
    const { user = null, onCloseClick = null } = props;
    const [selectedTopic, setSelectedTopic] = useState(-1);
    const [selectedAction, setSelectedAction] = useState(-1);
    const [message, setMessage] = useState<string>('');
    const [pendingSanction, setPendingSanction] = useState<ModActionDefinition>(null);
    const { cfhCategories = null, settings = null, sanctionLog = null, recordSanction = null } = useModTools();
    const { simpleAlert = null } = useNotification();
    const isSendingRef = useRef<boolean>(false);
    const appliedThisSession = sanctionLog?.[user?.userId] ?? [];

    const topics = useMemo(() => {
        const values: CallForHelpTopicData[] = [];

        if (cfhCategories && cfhCategories.length) {
            for (const category of cfhCategories) {
                for (const topic of category.topics) values.push(topic);
            }
        }

        return values;
    }, [cfhCategories]);

    const sendAlert = (m: string) => simpleAlert(m, NotificationAlertType.DEFAULT, null, null, 'Error');

    const sendDefaultSanction = () => {
        if (isSendingRef.current) return;

        if (selectedTopic === -1) return sendAlert(LocalizeText('modtools.user.modaction.error.no.topic'));

        const category = topics[selectedTopic];

        if (!category) return sendAlert(LocalizeText('modtools.user.modaction.error.no.topic'));

        const messageOrDefault = message.trim().length === 0 ? LocalizeText(`help.cfh.topic.${category.id}`) : message;

        isSendingRef.current = true;
        SendMessageComposer(new DefaultSanctionMessageComposer(user.userId, category.id, messageOrDefault));
        onCloseClick();
    };

    // Ban, kick, mute and trade lock cannot be undone from this window, and the panel
    // shows one user while another may be selected behind it. The confirmation names
    // who and what before anything leaves the client.
    const NEEDS_CONFIRMATION = [
        ModActionDefinition.BAN,
        ModActionDefinition.KICK,
        ModActionDefinition.MUTE,
        ModActionDefinition.TRADE_LOCK
    ];

    const requestSanction = () => {
        const sanction = MOD_ACTION_DEFINITIONS[selectedAction];

        if (sanction && NEEDS_CONFIRMATION.includes(sanction.actionType)) {
            setPendingSanction(sanction);
            return;
        }

        sendSanction();
    };

    const sendSanction = () => {
        if (isSendingRef.current) return;

        let errorMessage: string = null;
        const category = topics[selectedTopic];
        const sanction = MOD_ACTION_DEFINITIONS[selectedAction];

        if (selectedTopic === -1 || selectedAction === -1) errorMessage = LocalizeText('modtools.user.modaction.error.no.action');
        else if (!settings || !settings.cfhPermission) errorMessage = LocalizeText('modtools.user.modaction.error.no.permission');
        else if (!category) errorMessage = LocalizeText('modtools.user.modaction.error.no.topic');
        else if (!sanction) errorMessage = LocalizeText('modtools.user.modaction.error.no.action');

        if (errorMessage) return sendAlert(errorMessage);

        const messageOrDefault = message.trim().length === 0 ? LocalizeText(`help.cfh.topic.${category.id}`) : message;

        recordSanction?.(user.userId, sanction.name);

        switch (sanction.actionType) {
            case ModActionDefinition.ALERT: {
                if (!settings.alertPermission) return sendAlert(LocalizeText('modtools.user.modaction.error.no.permission.alert'));
                SendMessageComposer(new ModAlertMessageComposer(user.userId, messageOrDefault, category.id));
                break;
            }
            case ModActionDefinition.MUTE:
                SendMessageComposer(new ModMuteMessageComposer(user.userId, messageOrDefault, category.id));
                break;
            case ModActionDefinition.BAN: {
                if (!settings.banPermission) return sendAlert(LocalizeText('modtools.user.modaction.error.no.permission.alert'));
                SendMessageComposer(new ModBanMessageComposer(user.userId, messageOrDefault, category.id, selectedAction, sanction.actionId === 106));
                break;
            }
            case ModActionDefinition.KICK: {
                if (!settings.kickPermission) return sendAlert(LocalizeText('modtools.user.modaction.error.no.permission.alert'));
                SendMessageComposer(new ModKickMessageComposer(user.userId, messageOrDefault, category.id));
                break;
            }
            case ModActionDefinition.TRADE_LOCK: {
                const numSeconds = sanction.actionLengthHours * 60;
                SendMessageComposer(new ModTradingLockMessageComposer(user.userId, messageOrDefault, numSeconds, category.id));
                break;
            }
            case ModActionDefinition.MESSAGE: {
                if (message.trim().length === 0) return sendAlert(LocalizeText('modtools.user.modaction.error.no.message'));
                SendMessageComposer(new ModMessageMessageComposer(user.userId, message, category.id));
                break;
            }
        }

        isSendingRef.current = true;
        onCloseClick();
    };

    if (!user) return null;

    const selectedSanction = selectedAction >= 0 ? MOD_ACTION_DEFINITIONS[selectedAction] : null;
    const selectedTopicName = selectedTopic >= 0 && topics[selectedTopic] ? LocalizeText('help.cfh.topic.' + topics[selectedTopic].id) : null;
    const sanctionTone = selectedSanction ? ACTION_TONE[selectedSanction.actionType] : '';
    const sanctionIcon = selectedSanction ? ACTION_ICONS[selectedSanction.actionType] : null;
    const canSubmit = selectedTopic !== -1;

    return (
        <NitroCardView
            className="nitro-mod-tools-user-action nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView
                headerText={LocalizeText('modtools.user.modaction.title', ['username'], [user.username])}
                onCloseClick={() => onCloseClick()}
            />
            <NitroCardContentView className="nitro-mod-tools__stack nitro-mod-tools__body--relative" gap={0}>
                {/* Target header */}
                <div className="nitro-mod-tools__hero nitro-mod-tools__hero--danger">
                    <span className="nitro-mod-tools__hero-icon">
                        <FaGavel size={14} />
                    </span>
                    <div className="nitro-mod-tools__hero-copy">
                        <span className="nitro-mod-tools__hero-subtitle">{LocalizeText('modtools.user.modaction.sanctioning')}</span>
                        <span className="nitro-mod-tools__hero-title">{user.username}</span>
                    </div>
                </div>

                {/* CFH topic */}
                <div className="nitro-mod-tools__field">
                    <label className="nitro-mod-tools__section-title">{LocalizeText('modtools.user.modaction.step.topic')}</label>
                    <select value={selectedTopic} onChange={(event) => setSelectedTopic(parseInt(event.target.value))}>
                        <option disabled value={-1}>
                            {LocalizeText('modtools.user.modaction.step.topic.placeholder')}
                        </option>
                        {topics.map((topic, index) => (
                            <option key={index} value={index}>
                                {LocalizeText('help.cfh.topic.' + topic.id)}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Sanction type */}
                <div className="nitro-mod-tools__field">
                    <label className="nitro-mod-tools__section-title">{LocalizeText('modtools.user.modaction.step.sanction')}</label>
                    <select value={selectedAction} onChange={(event) => setSelectedAction(parseInt(event.target.value))}>
                        <option disabled value={-1}>
                            {LocalizeText('modtools.user.modaction.step.sanction.placeholder')}
                        </option>
                        {MOD_ACTION_DEFINITIONS.map((action, index) => (
                            <option key={index} value={index}>
                                {action.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Message */}
                <div className="nitro-mod-tools__field">
                    <label className="nitro-mod-tools__section-title">
                        {LocalizeText('modtools.user.modaction.step.message')}
                        <small>{LocalizeText('modtools.user.modaction.step.message.optional')}</small>
                    </label>
                    <textarea
                        placeholder={LocalizeText('modtools.user.modaction.message.placeholder')}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                    />
                </div>

                {/* Preview */}
                {(selectedSanction || selectedTopicName) && (
                    <div className="nitro-mod-tools__pane">
                        <div className="nitro-mod-tools__section-title">{LocalizeText('modtools.user.modaction.preview')}</div>
                        <div className="nitro-mod-tools__chips">
                            {selectedTopicName && <span className="nitro-mod-tools__badge">{selectedTopicName}</span>}
                            {selectedSanction && (
                                <span className={`nitro-mod-tools__badge ${sanctionTone}`}>
                                    {sanctionIcon} {selectedSanction.name}
                                </span>
                            )}
                        </div>
                    </div>
                )}

                {/* What this moderator has already applied to this person, this session */}
                {!!appliedThisSession.length && (
                    <div className="nitro-mod-tools__pane nitro-mod-tools__pane--warn nitro-mod-tools__pane--history">
                        <span className="nitro-mod-tools__section-title">{LocalizeText('modtools.user.modaction.button.apply')}</span>
                        {appliedThisSession.slice(-3).map((entry, index) => (
                            <span key={index} className="nitro-mod-tools__history-line">
                                <FaHistory size={8} />
                                <strong>{entry.label}</strong>
                                <span className="nitro-mod-tools__history-time">{formatSanctionTime(entry.at)}</span>
                            </span>
                        ))}
                    </div>
                )}

                {/* Action buttons */}
                <div className="nitro-mod-tools__actions nitro-mod-tools__actions--rule">
                    <button type="button" className="nitro-mod-tools__pill nitro-mod-tools__pill--primary" disabled={!canSubmit} onClick={sendDefaultSanction}>
                        <FaBolt size={12} /> <span>{LocalizeText('modtools.user.modaction.button.default')}</span>
                    </button>
                    <button
                        type="button"
                        className="nitro-mod-tools__pill nitro-mod-tools__pill--success"
                        disabled={!canSubmit || selectedAction === -1}
                        onClick={requestSanction}
                    >
                        <FaGavel size={12} /> <span>{LocalizeText('modtools.user.modaction.button.apply')}</span>
                    </button>
                </div>
                {pendingSanction && (
                    <div aria-label="Confirm moderation action" aria-modal="true" className="nitro-mod-tools__confirm" role="dialog">
                        <FaExclamationTriangle size={22} />
                        <div className="nitro-mod-tools__confirm-copy">
                            <strong>{pendingSanction.name}</strong>
                            <span>{user?.username}</span>
                        </div>
                        <div className="nitro-mod-tools__confirm-actions">
                            <button type="button" className="nitro-mod-tools__pill" onClick={() => setPendingSanction(null)}>
                                <span>{LocalizeText('generic.cancel')}</span>
                            </button>
                            <button
                                type="button"
                                className="nitro-mod-tools__pill nitro-mod-tools__pill--danger"
                                onClick={() => {
                                    setPendingSanction(null);
                                    sendSanction();
                                }}
                            >
                                <span>{LocalizeText('modtools.user.modaction.button.apply')}</span>
                            </button>
                        </div>
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
