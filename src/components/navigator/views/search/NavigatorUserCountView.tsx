import { FC } from 'react';
import { FaUser } from 'react-icons/fa';
import { getNavigatorUserCountColor } from '../../../../api';

interface NavigatorUserCountViewProps {
    userCount: number;
    maxUserCount: number;
}

export const NavigatorUserCountView: FC<NavigatorUserCountViewProps> = (props) => {
    const { userCount, maxUserCount } = props;

    return (
        <span className="nitro-navigator-usercount" style={{ backgroundColor: getNavigatorUserCountColor(userCount, maxUserCount) }}>
            <FaUser />
            <span>{userCount}</span>
        </span>
    );
};
