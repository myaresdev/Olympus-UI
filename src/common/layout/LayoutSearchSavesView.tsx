import { FC } from 'react';
import { FaBookmark } from 'react-icons/fa';

export interface LayoutSearchSavesViewProps {
    title: string;
    onClick?: () => void;
}

export const LayoutSearchSavesView: FC<LayoutSearchSavesViewProps> = (props) => {
    const { title = null, onClick = null } = props;

    return (
        <button type="button" className="nitro-navigator-search-save nitro-navigator-icon-button" title={title} aria-label={title} onClick={onClick}>
            <FaBookmark />
        </button>
    );
};
