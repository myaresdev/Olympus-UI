import { FC, useMemo } from 'react';
import { IAvatarEditorCategoryPartItem } from '../../api';
import { useAvatarEditor } from '../../hooks';
import { InfiniteGrid } from '../../layout';
import { AvatarEditorGridHeader } from './AvatarEditorGridHeader';
import { AVATAR_EDITOR_FAVOURITES_PAGE, AvatarEditorText, GetAvatarEditorLabel } from './AvatarEditorLabels';
import { AVATAR_EDITOR_TILE_GAP, AVATAR_EDITOR_TILE_HEIGHT, AVATAR_EDITOR_TILE_MIN_WIDTH, AvatarEditorFigureSetItemView } from './figure-set';

type FavouriteEntry = { modelKey: string; setType: string; item: IAvatarEditorCategoryPartItem };

export const AvatarEditorFavouritesView: FC<{}> = () => {
    const { avatarModels = {}, favouriteParts = [], selectedParts = null, selectEditorPart = null } = useAvatarEditor();

    // A favourite saved for the other gender has no part in the current models
    // and is simply not listed until the gender comes back.
    const entries = useMemo<FavouriteEntry[]>(() => {
        const next: FavouriteEntry[] = [];

        for (const key of favouriteParts) {
            const [modelKey, setType, partId] = key.split(':');
            const item = avatarModels[modelKey]?.find((category) => category.setType === setType)?.partItems.find((partItem) => partItem.id === Number(partId));

            if (item && !item.isClear) next.push({ modelKey, setType, item });
        }

        return next;
    }, [avatarModels, favouriteParts]);

    return (
        <div className="nitro-avatar-editor__model">
            <AvatarEditorGridHeader count={entries.length} label={GetAvatarEditorLabel(AVATAR_EDITOR_FAVOURITES_PAGE)} />
            <div className="nitro-avatar-editor__grid">
                {!entries.length && (
                    <div className="nitro-avatar-editor__empty">
                        {AvatarEditorText('avatareditor.favourites.empty', 'Nessun preferito: tocca la stella su un articolo per salvarlo qui.')}
                    </div>
                )}
                {entries.length > 0 && (
                    <InfiniteGrid<FavouriteEntry>
                        classicScrollbar
                        columnCount={6}
                        columnGap={AVATAR_EDITOR_TILE_GAP}
                        estimateSize={AVATAR_EDITOR_TILE_HEIGHT + AVATAR_EDITOR_TILE_GAP}
                        itemMinWidth={AVATAR_EDITOR_TILE_MIN_WIDTH}
                        itemRender={(entry: FavouriteEntry) => {
                            if (!entry) return null;

                            return (
                                <AvatarEditorFigureSetItemView
                                    isSelected={selectedParts?.[entry.setType] === entry.item.id}
                                    modelKey={entry.modelKey}
                                    partItem={entry.item}
                                    setType={entry.setType}
                                    onClick={() => selectEditorPart?.(entry.setType, entry.item.id, entry.modelKey)}
                                />
                            );
                        }}
                        items={entries}
                        overscan={6}
                        rowGap={AVATAR_EDITOR_TILE_GAP}
                    />
                )}
            </div>
        </div>
    );
};
