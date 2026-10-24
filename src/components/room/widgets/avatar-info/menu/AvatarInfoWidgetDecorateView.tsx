import { RoomObjectCategory } from '@olympus/renderer';
import { Dispatch, FC, SetStateAction } from 'react';
import { LocalizeText } from '../../../../../api';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { BezelIcon } from './AvatarBezelIcons';

interface AvatarInfoWidgetDecorateViewProps {
    userId: number;
    userName: string;
    roomIndex: number;
    setIsDecorating: Dispatch<SetStateAction<boolean>>;
}

/* Decorating hides the bezel; what is left over the head is one pill like its crown. */
export const AvatarInfoWidgetDecorateView: FC<AvatarInfoWidgetDecorateViewProps> = (props) => {
    const { userId = -1, userName = '', roomIndex = -1, setIsDecorating = null } = props;

    return (
        <ContextMenuView category={RoomObjectCategory.UNIT} classNames={['bezel-decorate']} objectId={roomIndex} showCaretIcon={false} onClose={null}>
            <button type="button" className="bezel-decorate__pill" onClick={() => setIsDecorating(false)}>
                <BezelIcon icon="armchair" size={14} />
                <span className="bezel-decorate__text">{LocalizeText('widget.avatar.stop_decorating')}</span>
            </button>
        </ContextMenuView>
    );
};
