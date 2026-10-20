import { NavigatorSearchComposer, NavigatorSearchEvent, RoomDataParser } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { LocalizeText, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../../hooks';
import { NavigatorSearchResultItemView } from '../navigator/views/search/NavigatorSearchResultItemView';
import { profileText } from './userProfile.helpers';

interface RoomsContainerViewProps {
    username: string;
}

/* The user's rooms, listed inside the profile: the same owner: search the
   navigator runs, answered here and matched on its query so the two never
   swap results. */
export const RoomsContainerView: FC<RoomsContainerViewProps> = ({ username }) => {
    const [rooms, setRooms] = useState<RoomDataParser[]>(null);
    const query = `owner:${username}`;

    useEffect(() => {
        setRooms(null);
        SendMessageComposer(new NavigatorSearchComposer('hotel_view', query));
    }, [query]);

    useMessageEvent<NavigatorSearchEvent>(NavigatorSearchEvent, (event) => {
        const result = event.getParser()?.result;

        if (!result || result.data !== query) return;

        const byId = new Map<number, RoomDataParser>();

        for (const list of result.results) for (const room of list.rooms) byId.set(room.roomId, room);

        setRooms(Array.from(byId.values()));
    });

    if (!rooms) return <p className="nitro-extended-profile__loading">{LocalizeText('generic.loading')}</p>;

    if (!rooms.length) return <p className="nitro-extended-profile__loading">{profileText('extendedprofile.rooms.none', 'Nessuna stanza')}</p>;

    return (
        <div className="nitro-extended-profile-rooms">
            {rooms.map((room) => <NavigatorSearchResultItemView key={room.roomId} roomData={room} thumbnail />)}
        </div>
    );
};
