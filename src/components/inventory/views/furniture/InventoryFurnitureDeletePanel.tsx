import { DeleteItemMessageComposer } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import { GroupItem, LocalizeText, SendMessageComposer } from '../../../../api';
import { PearPhoneIcons as CameraPhoneIcons } from '../../../../common/phone/PearPhoneIcons';

const clamp = (value: number, max: number) => Math.min(Math.max(value, 1), max);

export const InventoryFurnitureDeletePanel: FC<{
    groupItem: GroupItem;
    onDone: () => void;
}> = (props) => {
    const { groupItem = null, onDone = null } = props;
    const max = Math.max(groupItem?.getTotalCount() ?? 1, 1);
    const [amount, setAmount] = useState(1);

    useEffect(() => {
        setAmount(1);
    }, [groupItem]);

    const deleteItems = () => {
        const item = groupItem?.getLastItem();

        if (!item) return;

        SendMessageComposer(new DeleteItemMessageComposer(item.id, clamp(amount, max)));
        onDone?.();
    };

    if (!groupItem) return null;

    return (
        <div className="nitro-inventory-delete flex flex-col gap-2 grow">
            <span className="nitro-inventory-delete-name text-sm truncate">
                <FaTrashAlt className="nitro-inventory-delete-name-icon" />
                {groupItem.name}
            </span>
            <div className="nitro-inventory-delete-amount flex items-center gap-1">
                <button
                    aria-label={LocalizeText('badge_leaderboard.previous')}
                    className="nitro-inventory-delete-step"
                    disabled={amount <= 1}
                    type="button"
                    onClick={() => setAmount(clamp(amount - 1, max))}
                >
                    <CameraPhoneIcons.Chevron />
                </button>
                <span className="nitro-inventory-delete-count grow">{LocalizeText('inventory.delete.amount', ['amount', 'max'], [amount.toString(), max.toString()])}</span>
                <button
                    aria-label={LocalizeText('badge_leaderboard.next')}
                    className="nitro-inventory-delete-step nitro-inventory-delete-step--next"
                    disabled={amount >= max}
                    type="button"
                    onClick={() => setAmount(clamp(amount + 1, max))}
                >
                    <CameraPhoneIcons.Chevron />
                </button>
                {max > 1 && (
                    <button
                        className={`nitro-inventory-delete-all${amount === max ? ' is-active' : ''}`}
                        type="button"
                        onClick={() => setAmount(max)}
                    >
                        {LocalizeText('inventory.delete.all')}
                    </button>
                )}
            </div>
            <div className="nitro-inventory-delete-actions flex gap-2">
                <button className="nitro-inventory-delete-cancel grow" type="button" onClick={() => onDone?.()}>
                    {LocalizeText('generic.cancel')}
                </button>
                <button className="nitro-inventory-delete-confirm grow" type="button" onClick={deleteItems}>
                    {LocalizeText('inventory.delete.confirm', ['amount'], [amount.toString()])}
                </button>
            </div>
        </div>
    );
};
