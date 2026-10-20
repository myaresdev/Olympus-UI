import { GetOfficialRoomsMessageComposer, OfficialRoomEntryData, OfficialRoomsEvent } from '@olympus/renderer';
import { useEffect, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';
import { useNavigatorUiStore } from './navigatorUiStore';

export const OFFICIAL_ROOMS_TAB = 'official_view';

export const pickGuestRooms = (entries: OfficialRoomEntryData[]) =>
    (entries || []).filter((entry) => entry.type === OfficialRoomEntryData.TYPE_GUEST_ROOM && !!entry.guestRoomData);

/**
 * Official rooms (1229 -> 438), refetched every time the navigator opens on the official tab.
 * Only guest-room entries are kept: the server sends neither folders nor tags.
 */
export const useOfficialRooms = () => {
    const tabCode = useNavigatorUiStore((s) => s.currentTabCode);
    const isVisible = useNavigatorUiStore((s) => s.isVisible);
    const [entries, setEntries] = useState<OfficialRoomEntryData[]>([]);
    const isOfficialTab = tabCode === OFFICIAL_ROOMS_TAB;

    useEffect(() => {
        if (!isVisible || !isOfficialTab) return;

        SendMessageComposer(new GetOfficialRoomsMessageComposer());
    }, [isVisible, isOfficialTab]);

    useMessageEvent<OfficialRoomsEvent>(OfficialRoomsEvent, (event) => {
        setEntries(pickGuestRooms(event.getParser().data.entries));
    });

    return { isOfficialTab, entries };
};
