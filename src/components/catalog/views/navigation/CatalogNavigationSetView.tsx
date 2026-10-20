import { FC } from 'react';
import { ICatalogNode } from '../../../../api';
import { CatalogNavigationItemView } from './CatalogNavigationItemView';
import { CatalogNavigationRuntime } from './CatalogNavigationRuntime';

export interface CatalogNavigationSetViewProps {
    node: ICatalogNode;
    runtime: CatalogNavigationRuntime;
    child?: boolean;
}

export const CatalogNavigationSetView: FC<CatalogNavigationSetViewProps> = (props) => {
    const { node = null, runtime, child = false } = props;

    return (
        <>
            {node &&
                node.children.length > 0 &&
                node.children.map((n, index) => {
                    if (!n.isVisible) return null;

                    // Disabled pages all arrive with pageId -1, so the id alone is not a unique key.
                    return <CatalogNavigationItemView key={`${n.pageId}-${n.pageName}-${index}`} child={child} node={n} runtime={runtime} />;
                })}
        </>
    );
};
