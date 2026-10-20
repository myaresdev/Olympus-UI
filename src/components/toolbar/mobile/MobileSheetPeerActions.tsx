import { FC } from 'react';
import { AvatarInfoUser } from '../../../api';
import { BezelIcon } from '../../room/widgets/avatar-info/menu/AvatarBezelIcons';
import { useAvatarPeerMenu } from '../../room/widgets/avatar-info/menu/useAvatarPeerMenu';

/* The actions a contact card leads with: a disc each, in a row under the name. */
const QUICK_IDS = ['friend', 'relationship', 'trade', 'whisper', 'respect', 'moderate'];
/* Moderation and reporting read as what they are: red in the list. */
const DANGER_PATTERN = /^(ignore|report|kick|perm_ban|ban|mute)/;

/* "Dai Rispetto (3)": the count becomes a badge on the disc, the label stays short. */
const splitCount = (label: string): { text: string; count: string | null } => {
    const match = label.match(/^(.*?)\s*\((\d+)\)$/);

    return match ? { text: match[1], count: match[2] } : { text: label, count: null };
};

/* The avatar menu of another user laid out like a contact card: the primary
   actions as a row of discs, everything else as a list of rows; a sub-menu puts
   its title above the list as a back button and shows only rows. */
export const MobileSheetPeerActions: FC<{ peer: AvatarInfoUser; onClose: () => void }> = ({ peer, onClose }) => {
    const { items, title, isSubMenu, back } = useAvatarPeerMenu(peer, onClose, { inlineMore: true });
    const entries = items.filter((entry) => entry.variant !== 'back');
    const quick = isSubMenu ? [] : entries.filter((entry) => QUICK_IDS.includes(entry.id));
    const rows = entries.filter((entry) => !quick.includes(entry));

    return (
        <div className="mobile-sheet__peer">
            {isSubMenu && (
                <button type="button" className="mobile-sheet__peer-title" onClick={back}>
                    <BezelIcon icon="chevron-left" size={18} />
                    <span>{title}</span>
                </button>
            )}
            {quick.length > 0 && (
                <div className="mobile-sheet__peer-quick">
                    {quick.map((entry) => {
                        const { text, count } = splitCount(entry.label);

                        return (
                            <button key={entry.id} type="button" className="mobile-sheet__peer-quick-btn" disabled={entry.disabled} onClick={entry.onClick}>
                                <span className="mobile-sheet__peer-quick-disc">
                                    <BezelIcon icon={entry.icon} size={24} />
                                    {count && <span className="mobile-sheet__peer-quick-count">{count}</span>}
                                </span>
                                <span className="mobile-sheet__peer-quick-label">
                                    {text}
                                    {entry.hasSub && <BezelIcon icon="chevron-right" size={12} className="mobile-sheet__peer-quick-sub" />}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
            {rows.length > 0 && (
                <div className="mobile-sheet__peer-list">
                    {rows.map((entry) => (
                        <button
                            key={entry.id}
                            type="button"
                            className={`mobile-sheet__peer-row ${DANGER_PATTERN.test(entry.id) ? 'is-danger' : ''}`}
                            disabled={entry.disabled}
                            onClick={entry.onClick}
                        >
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
