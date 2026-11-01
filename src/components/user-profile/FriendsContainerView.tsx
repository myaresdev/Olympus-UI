import { RelationshipStatusInfoMessageParser } from '@olympus/renderer';
import { FC } from 'react';
import { LocalizeText, SanitizeHtml } from '../../api';
import { RelationshipsContainerView } from './RelationshipsContainerView';

interface FriendsContainerViewProps {
    relationships: RelationshipStatusInfoMessageParser;
    friendsCount: number;
}

export const FriendsContainerView: FC<FriendsContainerViewProps> = (props) => {
    const { relationships = null, friendsCount = null } = props;

    return (
        <div className="flex flex-col gap-1">
            <p className="text-sm" dangerouslySetInnerHTML={{ __html: SanitizeHtml(LocalizeText('extendedprofile.friends.count', ['count'], [friendsCount.toString()])) }} />
            <div className="flex flex-col gap-1">
                <p className="text-sm font-bold">{LocalizeText('extendedprofile.relstatus')}</p>
                <RelationshipsContainerView relationships={relationships} />
            </div>
        </div>
    );
};
