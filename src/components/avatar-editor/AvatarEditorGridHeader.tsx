import { FC, PropsWithChildren } from 'react';
import { AvatarEditorText } from './AvatarEditorLabels';

export const AvatarEditorGridHeader: FC<PropsWithChildren<{ label: string; count: number }>> = (props) => {
    const { label = '', count = 0, children = null } = props;

    return (
        <header className="nitro-avatar-editor__grid-header">
            <span className="nitro-avatar-editor__section-title">
                {label} · {count} {AvatarEditorText('avatareditor.articles', 'articoli')}
            </span>
            {children && <div className="nitro-avatar-editor__filters">{children}</div>}
        </header>
    );
};
