import { GetRoomVisitsMessageComposer, RoomVisitsData, RoomVisitsEvent } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaClock, FaDoorOpen, FaSignInAlt } from 'react-icons/fa';
import { LocalizeText, SendMessageComposer, TryVisitRoom } from '../../../../api';
import { DraggableWindowPosition, InfiniteScroll, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../../common';
import { useMessageEvent } from '../../../../hooks';

interface ModToolsUserRoomVisitsViewProps {
    userId: number;
    onCloseClick: () => void;
}

export const ModToolsUserRoomVisitsView: FC<ModToolsUserRoomVisitsViewProps> = (props) => {
    const { userId = null, onCloseClick = null } = props;
    const [roomVisitData, setRoomVisitData] = useState<RoomVisitsData>(null);

    useMessageEvent<RoomVisitsEvent>(RoomVisitsEvent, (event) => {
        const parser = event.getParser();

        if (parser.data.userId !== userId) return;

        setRoomVisitData(parser.data);
    });

    useEffect(() => {
        SendMessageComposer(new GetRoomVisitsMessageComposer(userId));
    }, [userId]);

    if (!userId) return null;

    const rows = roomVisitData?.rooms ?? [];
    const isEmpty = rows.length === 0;

    const countLabel =
        rows.length === 1
            ? LocalizeText('modtools.user.visits.entries.one', ['count'], [rows.length.toString()])
            : LocalizeText('modtools.user.visits.entries.many', ['count'], [rows.length.toString()]);

    return (
        <NitroCardView
            className="nitro-mod-tools-user-visits nitro-mod-tools-window"
            theme="primary-slim"
            windowPosition={DraggableWindowPosition.TOP_LEFT}
        >
            <NitroCardHeaderView headerText={LocalizeText('modtools.user.visits.title')} onCloseClick={onCloseClick} />
            <NitroCardContentView className="nitro-mod-tools__stack" gap={0}>
                {/* Header strip */}
                <div className="nitro-mod-tools__hero nitro-mod-tools__hero--info">
                    <span className="nitro-mod-tools__hero-icon">
                        <FaDoorOpen size={12} />
                    </span>
                    <div className="nitro-mod-tools__hero-copy">
                        <span className="nitro-mod-tools__hero-title">{LocalizeText('modtools.user.visits.recent')}</span>
                    </div>
                    <span className="nitro-mod-tools__badge">{countLabel}</span>
                </div>

                <div className="nitro-mod-tools__table">
                    {/* Table head */}
                    <div className="nitro-mod-tools__table-head nitro-mod-tools__table--visits">
                        <div>
                            <FaClock size={10} /> {LocalizeText('modtools.user.visits.time')}
                        </div>
                        <div>{LocalizeText('modtools.user.visits.room')}</div>
                        <div>{LocalizeText('modtools.user.visits.action')}</div>
                    </div>

                    {/* Rows */}
                    {isEmpty ? (
                        <div className="nitro-mod-tools__empty">
                            <FaDoorOpen size={22} />
                            <span>{LocalizeText('modtools.user.visits.empty')}</span>
                        </div>
                    ) : (
                        <InfiniteScroll
                            rowRender={(row) => (
                                <div className="nitro-mod-tools__table-row nitro-mod-tools__table-row--center nitro-mod-tools__table--visits">
                                    <span className="nitro-mod-tools__cell-time">
                                        {row.enterHour.toString().padStart(2, '0')}:{row.enterMinute.toString().padStart(2, '0')}
                                    </span>
                                    <span className="nitro-mod-tools__cell-name">{row.roomName}</span>
                                    <button
                                        type="button"
                                        className="nitro-mod-tools__mini-action"
                                        onClick={() => TryVisitRoom(row.roomId)}
                                        title={LocalizeText('modtools.user.visits.visit.title')}
                                    >
                                        <FaSignInAlt size={10} /> {LocalizeText('modtools.user.visits.visit')}
                                    </button>
                                </div>
                            )}
                            rows={rows}
                        />
                    )}
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
