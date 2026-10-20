import { FC } from 'react';
import { LocalizeText } from '../../../../api';
import { LayoutTrophyView } from '../../../../common';
import { getBadgeRarityKey, useFurnitureBadgeDisplayWidget } from '../../../../hooks';

export const FurnitureBadgeDisplayView: FC<{}> = (props) => {
    const {
        objectId = -1,
        color = '1',
        badgeName = '',
        badgeDesc = '',
        date = '',
        senderName = '',
        ownerCount = -1,
        rarityId = -1,
        onClose = null
    } = useFurnitureBadgeDisplayWidget();

    if (objectId === -1) return null;

    const note =
        ownerCount >= 0
            ? `${LocalizeText('badge.info.owners', ['count'], [ownerCount.toString()])} · ${LocalizeText(`badge.info.rarity.${getBadgeRarityKey(rarityId)}`)}`
            : null;

    return (
        <LayoutTrophyView color={color} customTitle={badgeName} date={date} message={badgeDesc} note={note} senderName={senderName} onCloseClick={onClose} />
    );
};
