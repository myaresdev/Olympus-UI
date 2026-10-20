import { FC, ReactNode } from 'react';

interface NavigatorRoomSettingsSectionViewProps {
    title?: string;
    className?: string;
    children: ReactNode;
}

export const NavigatorRoomSettingsSectionView: FC<NavigatorRoomSettingsSectionViewProps> = (props) => {
    const { title = null, className = '', children = null } = props;

    return (
        <div className={`nitro-room-settings__section ${className}`.trim()}>
            {title && <span className="nitro-room-settings__section-title">{title}</span>}
            {children}
        </div>
    );
};
