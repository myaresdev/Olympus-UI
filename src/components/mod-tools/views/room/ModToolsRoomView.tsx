import {
    CreateLinkEvent,
    GetModeratorRoomInfoMessageComposer,
    ModerateRoomMessageComposer,
    ModeratorActionMessageComposer,
    ModeratorRoomInfoEvent
} from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaBullhorn, FaCommentDots, FaDoorOpen, FaExclamationTriangle, FaSignInAlt, FaSync, FaUserShield, FaUsers } from 'react-icons/fa';
import { LocalizeText, SendMessageComposer, TryVisitRoom } from '../../../../api';
import { DraggableWindowPosition, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';

interface ModToolsRoomViewProps {
    roomId: number;
    onCloseClick: () => void;
}

export const ModToolsRoomView: FC<ModToolsRoomViewProps> = (props) => {
    const { roomId = null, onCloseClick = null } = props;
    const [infoRequested, setInfoRequested] = useState(false);
    const [loadedRoomId, setLoadedRoomId] = useState(null);
    const [name, setName] = useState(null);
    const [ownerId, setOwnerId] = useState(null);
    const [ownerName, setOwnerName] = useState(null);
    const [ownerInRoom, setOwnerInRoom] = useState(false);
    const [usersInRoom, setUsersInRoom] = useState(0);
    const [kickUsers, setKickUsers] = useState(false);
    const [lockRoom, setLockRoom] = useState(false);
    const [changeRoomName, setChangeRoomName] = useState(false);
    const [message, setMessage] = useState('');

    const refresh = () => SendMessageComposer(new GetModeratorRoomInfoMessageComposer(roomId));

    const handleClick = (action: string) => {
        if (!action) return;

        switch (action) {
            case 'alert_only':
                if (message.trim().length === 0) return;

                SendMessageComposer(new ModeratorActionMessageComposer(ModeratorActionMessageComposer.ACTION_ALERT, message, ''));
                SendMessageComposer(new ModerateRoomMessageComposer(roomId, lockRoom ? 1 : 0, changeRoomName ? 1 : 0, kickUsers ? 1 : 0));
                return;
            case 'send_message':
                if (message.trim().length === 0) return;

                SendMessageComposer(new ModeratorActionMessageComposer(ModeratorActionMessageComposer.ACTION_MESSAGE, message, ''));
                SendMessageComposer(new ModerateRoomMessageComposer(roomId, lockRoom ? 1 : 0, changeRoomName ? 1 : 0, kickUsers ? 1 : 0));
                return;
        }
    };

    useMessageEvent<ModeratorRoomInfoEvent>(ModeratorRoomInfoEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.flatId !== roomId) return;

        setLoadedRoomId(parser.data.flatId);
        setName(parser.data.room.name);
        setOwnerId(parser.data.ownerId);
        setOwnerName(parser.data.ownerName);
        setOwnerInRoom(parser.data.ownerInRoom);
        setUsersInRoom(parser.data.userCount);
    });

    useEffect(() => {
        if (infoRequested) return;

        SendMessageComposer(new GetModeratorRoomInfoMessageComposer(roomId));
        setInfoRequested(true);
    }, [roomId, infoRequested]);

    const isLoaded = loadedRoomId !== null;
    const hasMessage = message.trim().length > 0;
    const ownerTone = ownerInRoom ? ' nitro-mod-tools__badge--ok' : '';
    const ownerDot = ownerInRoom ? ' nitro-mod-tools__dot--ok' : '';

    return (
        <NitroCardView
            className="nitro-mod-tools-room nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView headerText={LocalizeText('modtools.roominfo.title')} onCloseClick={() => onCloseClick()} />
            <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                {/* Identity header */}
                <div className="nitro-mod-tools__hero nitro-mod-tools__hero--info">
                    <span className="nitro-mod-tools__hero-icon">
                        <FaDoorOpen size={14} />
                    </span>
                    <div className="nitro-mod-tools__hero-copy">
                        <span className="nitro-mod-tools__hero-title">{name || LocalizeText('modtools.roominfo.loading')}</span>
                        <span className="nitro-mod-tools__hero-subtitle">#{roomId}</span>
                    </div>
                    <span
                        className={`nitro-mod-tools__badge${ownerTone}`}
                        title={ownerInRoom ? LocalizeText('modtools.roominfo.owner.title.here') : LocalizeText('modtools.roominfo.owner.title.away')}
                    >
                        <span className={`nitro-mod-tools__dot${ownerDot}`} />
                        {ownerInRoom ? LocalizeText('modtools.roominfo.owner.here') : LocalizeText('modtools.roominfo.owner.away')}
                    </span>
                    <button type="button" className="nitro-mod-tools__icon-button" onClick={refresh} title={LocalizeText('modtools.roominfo.refresh')}>
                        <FaSync size={12} />
                    </button>
                </div>

                {/* Stat strip */}
                <div className="nitro-mod-tools__tiles">
                    <div className="nitro-mod-tools__tile nitro-mod-tools__tile--info">
                        <div className="nitro-mod-tools__tile-label">
                            <FaUsers size={10} />
                            <span>{LocalizeText('modtools.roominfo.stat.users')}</span>
                        </div>
                        <div className="nitro-mod-tools__tile-value">{usersInRoom}</div>
                    </div>
                    <div className="nitro-mod-tools__tile">
                        <div className="nitro-mod-tools__tile-label">
                            <FaUserShield size={10} />
                            <span>{LocalizeText('modtools.roominfo.stat.owner')}</span>
                        </div>
                        <div
                            className="nitro-mod-tools__tile-value nitro-mod-tools__tile-value--link"
                            onClick={() => ownerId && CreateLinkEvent(`mod-tools/open-user-info/${ownerId}`)}
                            title={ownerName ? LocalizeText('modtools.roominfo.owner.open', ['username'], [ownerName]) : ''}
                        >
                            {ownerName || '-'}
                        </div>
                    </div>
                </div>

                {/* Quick actions */}
                <div className="nitro-mod-tools__actions">
                    <button type="button" className="nitro-mod-tools__pill" onClick={() => TryVisitRoom(roomId)}>
                        <FaSignInAlt size={12} /> <span>{LocalizeText('modtools.roominfo.button.visit')}</span>
                    </button>
                    <button type="button" className="nitro-mod-tools__pill" onClick={() => CreateLinkEvent(`mod-tools/open-room-chatlog/${roomId}`)}>
                        <FaCommentDots size={12} /> <span>{LocalizeText('modtools.roominfo.button.chatlog')}</span>
                    </button>
                </div>

                {/* Moderate panel */}
                <div className="nitro-mod-tools__pane nitro-mod-tools__pane--warn">
                    <div className="nitro-mod-tools__section-title nitro-mod-tools__section-title--warn">
                        <FaExclamationTriangle size={10} /> {LocalizeText('modtools.roominfo.moderate.title')}
                    </div>
                    <label className="nitro-mod-tools__check">
                        <input checked={kickUsers} className="form-check-input" type="checkbox" onChange={(event) => setKickUsers(event.target.checked)} />
                        <span>{LocalizeText('modtools.roominfo.moderate.kick')}</span>
                    </label>
                    <label className="nitro-mod-tools__check">
                        <input checked={lockRoom} className="form-check-input" type="checkbox" onChange={(event) => setLockRoom(event.target.checked)} />
                        <span>{LocalizeText('modtools.roominfo.moderate.doorbell')}</span>
                    </label>
                    <label className="nitro-mod-tools__check">
                        <input
                            checked={changeRoomName}
                            className="form-check-input"
                            type="checkbox"
                            onChange={(event) => setChangeRoomName(event.target.checked)}
                        />
                        <span>{LocalizeText('modtools.roominfo.moderate.rename')}</span>
                    </label>
                    <textarea
                        placeholder={LocalizeText('modtools.roominfo.moderate.message.placeholder')}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                    />
                    <div className="nitro-mod-tools__actions">
                        <button
                            type="button"
                            className="nitro-mod-tools__pill nitro-mod-tools__pill--danger"
                            disabled={!hasMessage || !isLoaded}
                            onClick={() => handleClick('send_message')}
                        >
                            <FaBullhorn size={12} /> <span>{LocalizeText('modtools.roominfo.moderate.send.caution')}</span>
                        </button>
                        <button
                            type="button"
                            className="nitro-mod-tools__pill nitro-mod-tools__pill--warn"
                            disabled={!hasMessage || !isLoaded}
                            onClick={() => handleClick('alert_only')}
                        >
                            <FaExclamationTriangle size={12} /> <span>{LocalizeText('modtools.roominfo.moderate.send.alert')}</span>
                        </button>
                    </div>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
