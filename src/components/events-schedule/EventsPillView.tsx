import { CreateLinkEvent } from '@olympus/renderer';
import { FC } from 'react';
import { FaCalendarAlt, FaGamepad } from 'react-icons/fa';
import { localizeWithFallback, TryVisitRoom } from '../../api';
import { useUpcomingEvents } from '../../hooks';

/* Under the purse: the running event, one click from its room, and the way into the calendar. */
export const EventsPillView: FC<{}> = () => {
    const { live } = useUpcomingEvents();
    const scheduleLabel = localizeWithFallback('events.schedule.title', 'Events Schedule');

    return (
        <div className="side-pills">
            {live && (
                <button
                    type="button"
                    className="ui-pill ui-pill--sm side-pills__pill side-pills__pill--grow"
                    onClick={() => (live.roomId > 0 ? TryVisitRoom(live.roomId) : CreateLinkEvent('events-schedule/show'))}
                    title={live.title}
                >
                    <FaGamepad className="side-pills__icon" />
                    <span className="side-pills__label">{localizeWithFallback('events.pill.live', '%host% is hosting events!', ['host'], [live.hostName])}</span>
                </button>
            )}
            <button
                type="button"
                className="ui-pill ui-pill--sm side-pills__pill"
                onClick={() => CreateLinkEvent('events-schedule/toggle')}
                title={scheduleLabel}
                aria-label={scheduleLabel}
            >
                <FaCalendarAlt className="side-pills__icon" />
                {!live && <span className="side-pills__label">{localizeWithFallback('events.pill.schedule', 'Events')}</span>}
            </button>
        </div>
    );
};
