import { RoomObjectVariable, RoomSessionDanceEvent } from '@olympus/renderer';
import { FC, useState } from 'react';
import { GetOwnRoomObject, GetSessionDataManager } from '../../../api';
import { useNitroEvent, useRoom } from '../../../hooks';
import { BezelIcon } from '../../room/widgets/avatar-info/menu/AvatarBezelIcons';
import { AvatarOwnMenuSubject, isSignItem, useAvatarOwnMenu } from '../../room/widgets/avatar-info/menu/useAvatarOwnMenu';

/* The bezel's seven slices: a disc each, in a row; the "more" entries follow as rows. */
const QUICK_IDS = ['expressions', 'wave', 'dance_menu', 'dance', 'dance_stop', 'signs', 'change_looks', 'avatar_effect', 'hand_items'];

/* The own avatar's menu laid out like the contact card of another user: the
   bezel's slices as a row of discs, the rest as rows; a sub-menu puts its title
   above as a back button, the signs as a grid of discs, the others as rows. */
export const MobileSheetOwnActions: FC<{ onClose: () => void }> = ({ onClose }) => {
    const { roomSession = null } = useRoom();
    const [isDancing, setIsDancing] = useState(() => (GetOwnRoomObject()?.model.getValue<number>(RoomObjectVariable.FIGURE_DANCE) ?? 0) > 0);
    const session = GetSessionDataManager();
    const subject: AvatarOwnMenuSubject = {
        name: session.userName,
        webID: session.userId,
        roomIndex: roomSession?.ownRoomIndex ?? -1,
        amIOwner: roomSession?.isRoomOwner ?? false,
        amIAnyRoomController: session.isModerator,
        roomControllerLevel: roomSession?.controllerLevel ?? 0
    };
    const { items, title, isSubMenu, back } = useAvatarOwnMenu(subject, isDancing, onClose, { inlineMore: true, allSigns: true });

    useNitroEvent<RoomSessionDanceEvent>(RoomSessionDanceEvent.RSDE_DANCE, (event) => {
        if (event.roomIndex !== roomSession?.ownRoomIndex) return;

        setIsDancing(event.danceId !== 0);
    });

    const entries = items.filter((entry) => entry.variant !== 'back');
    const quick = entries.filter((entry) => (isSubMenu ? isSignItem(entry.id) : QUICK_IDS.includes(entry.id)));
    const rows = entries.filter((entry) => !quick.includes(entry));

    return (
        <div className="mobile-sheet__peer mobile-sheet__own">
            {isSubMenu && (
                <button type="button" className="mobile-sheet__peer-title" onClick={back}>
                    <BezelIcon icon="chevron-left" size={18} />
                    <span>{title}</span>
                </button>
            )}
            {quick.length > 0 && (
                <div className={`mobile-sheet__peer-quick ${isSubMenu ? 'is-grid' : ''}`}>
                    {quick.map((entry) => (
                        <button key={entry.id} type="button" className="mobile-sheet__peer-quick-btn" disabled={entry.disabled} onClick={entry.onClick}>
                            <span className="mobile-sheet__peer-quick-disc">
                                <BezelIcon icon={entry.icon} size={24} />
                            </span>
                            <span className="mobile-sheet__peer-quick-label">
                                {entry.label}
                                {entry.hasSub && <BezelIcon icon="chevron-right" size={12} className="mobile-sheet__peer-quick-sub" />}
                            </span>
                        </button>
                    ))}
                </div>
            )}
            {rows.length > 0 && (
                <div className="mobile-sheet__peer-list">
                    {rows.map((entry) => (
                        <button key={entry.id} type="button" className="mobile-sheet__peer-row" disabled={entry.disabled} onClick={entry.onClick}>
                            <span className="mobile-sheet__peer-row-icon">
                                <BezelIcon icon={entry.icon} size={20} />
                            </span>
                            <span className="mobile-sheet__peer-row-label">{entry.label}</span>
                            {entry.hasSub && <BezelIcon icon="chevron-right" size={16} className="mobile-sheet__peer-row-sub" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
