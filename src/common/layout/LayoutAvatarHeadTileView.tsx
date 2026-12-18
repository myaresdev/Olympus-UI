import { FC } from 'react';
import { LayoutAvatarImageView } from './LayoutAvatarImageView';

interface LayoutAvatarHeadTileViewProps {
    figure: string;
    size?: number;
    className?: string;
}

/* A square tile with the avatar's head centred in it, for list rows. */
export const LayoutAvatarHeadTileView: FC<LayoutAvatarHeadTileViewProps> = (props) => {
    const { figure = '', size = 36, className = '' } = props;

    return (
        <div className={`relative shrink-0 overflow-hidden rounded-lg bg-black/5 ${className}`} style={{ width: size, height: size }}>
            {figure && (
                <LayoutAvatarImageView
                    figure={figure}
                    headOnly
                    direction={2}
                    compactHead
                    compactHeadSize={size - 6}
                    compactHeadPadding={0}
                    classNames={['!absolute', '!inset-0', '!h-full', '!w-full']}
                />
            )}
        </div>
    );
};
