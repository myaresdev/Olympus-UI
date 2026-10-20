import { NitroEventType } from '@olympus/renderer';
import { FC, useEffect, useRef, useState } from 'react';
import { FaCheck, FaLock, FaStar, FaTimes } from 'react-icons/fa';
import { AvatarEditorThumbnailsHelper, GetClubMemberLevel, GetConfigurationValue, IAvatarEditorCategoryPartItem } from '../../../api';
import { LayoutCurrencyIcon, LayoutGridItemProps } from '../../../common';
import { useAvatarEditor } from '../../../hooks';
import { useNitroEvent } from '../../../hooks/events';
import { InfiniteGrid } from '../../../layout';
import { AVATAR_EDITOR_FAVOURITES_PAGE, AvatarEditorText, GetAvatarEditorLabel } from '../AvatarEditorLabels';

const THUMBNAIL_RECOLOR_DELAY_MS = 300;

export const AvatarEditorFigureSetItemView: FC<
    {
        setType: string;
        modelKey: string;
        partItem: IAvatarEditorCategoryPartItem;
        isSelected: boolean;
    } & LayoutGridItemProps
> = (props) => {
    const { setType = null, modelKey = '', partItem = null, isSelected = false, ...rest } = props;
    const partKey = `${setType}:${partItem?.id ?? -1}`;
    const [thumbnail, setThumbnail] = useState<{ partKey: string; url: string }>(null);
    const [loadingState, setLoadingState] = useState<{ partKey: string; isLoading: boolean }>(null);
    const { selectedColorParts = null, getFigureStringWithFace = null, favouriteParts = [], toggleFavouritePart = null } = useAvatarEditor();
    const selectedColors = selectedColorParts?.[setType] ?? null;
    const favouriteKey = `${modelKey}:${setType}:${partItem?.id ?? -1}`;
    const isFavourite = favouriteParts.includes(favouriteKey);

    const clubLevel = partItem.partSet?.clubLevel ?? 0;
    const isHC = !GetConfigurationValue<boolean>('hc.disabled', false) && clubLevel > 0;
    const isSellableNotOwned = partItem.isSellableNotOwned ?? false;
    const isHead = setType === 'hd';
    const isPartLocked = (isHC && GetClubMemberLevel() < clubLevel) || isSellableNotOwned;
    const faceFigureString = isHead && partItem ? getFigureStringWithFace?.(partItem.id) : null;
    const [retryId, setRetryId] = useState(0);
    const requestIdRef = useRef(0);
    const assetUrl = thumbnail?.partKey === partKey ? thumbnail.url : '';
    const isLoading = loadingState?.partKey === partKey ? loadingState.isLoading : true;
    const assetUrlRef = useRef(assetUrl);
    const retryTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

    assetUrlRef.current = assetUrl;

    useNitroEvent(NitroEventType.AVATAR_ASSET_LOADED, () => {
        if (!isHead || assetUrlRef.current || retryTimeoutRef.current) return;

        // Avatar libraries notify after their download callbacks. Give the
        // renderer a tick to publish the aliases before making a fresh face.
        retryTimeoutRef.current = setTimeout(() => {
            retryTimeoutRef.current = null;

            if (!assetUrlRef.current) setRetryId((previous) => previous + 1);
        }, 250);
    });

    useEffect(
        () => () => {
            if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
        },
        []
    );

    useEffect(() => {
        const requestId = ++requestIdRef.current;

        if (!setType || !setType.length || !partItem || partItem.isClear) {
            setLoadingState({ partKey, isLoading: false });

            return;
        }

        // A recolour of a part that already has a thumbnail keeps the old one on
        // screen and waits for the picker to settle: every colour step would
        // otherwise re-render each visible tile through the imager.
        const isRecolor = !!assetUrlRef.current;

        if (!isRecolor) setLoadingState({ partKey, isLoading: true });

        let disposed = false;
        const loadingTimeout = setTimeout(() => {
            if (!disposed && requestIdRef.current === requestId) setLoadingState({ partKey, isLoading: false });
        }, 6000);

        const loadImage = async () => {
            const partClubLevel = partItem.partSet?.clubLevel ?? 0;
            const partIsHC = !GetConfigurationValue<boolean>('hc.disabled', false) && partClubLevel > 0;
            const partIsLocked = partIsHC && GetClubMemberLevel() < partClubLevel;

            let url: string = null;

            if (isHead) {
                url = await AvatarEditorThumbnailsHelper.buildForFace(faceFigureString, partIsLocked || isSellableNotOwned);
            } else {
                url = await AvatarEditorThumbnailsHelper.build(setType, partItem, partItem.usesColor, selectedColors, partIsLocked || isSellableNotOwned);
            }

            if (disposed || requestIdRef.current !== requestId) return;

            if (url && url.length) {
                setThumbnail({ partKey, url });
            }

            setLoadingState({ partKey, isLoading: false });
        };

        const startTimeout = setTimeout(loadImage, isRecolor ? THUMBNAIL_RECOLOR_DELAY_MS : 0);

        return () => {
            disposed = true;
            clearTimeout(startTimeout);
            clearTimeout(loadingTimeout);
        };
    }, [setType, partItem, partKey, selectedColors, faceFigureString, isHead, isSellableNotOwned, retryId]);

    if (!partItem) return null;

    const showLoading = !partItem.isClear && isLoading && (!assetUrl || !assetUrl.length);

    return (
        <InfiniteGrid.Item
            itemActive={isSelected}
            className={`nitro-avatar-editor__tile${isHead ? ' is-head' : ''}${showLoading ? ' is-loading' : ''}${isSelected ? ' is-selected' : ''}${
                isPartLocked ? ' is-locked' : ''
            }${partItem.isClear ? ' is-clear' : ''}`}
            {...rest}
        >
            {!partItem.isClear && assetUrl && (
                <img
                    src={assetUrl}
                    alt=""
                    className={`nitro-avatar-editor__tile-image${isHead ? ' is-face' : ''}`}
                    draggable={false}
                />
            )}
            {partItem.isClear && (
                <>
                    <FaTimes className="nitro-avatar-editor__tile-clear-icon" />
                    <span className="nitro-avatar-editor__tile-label">{AvatarEditorText('generic.none', 'Nessuno')}</span>
                </>
            )}
            {isSelected && (
                <span className="nitro-avatar-editor__tile-check">
                    <FaCheck />
                </span>
            )}
            {!partItem.isClear && isHC && <span className="nitro-avatar-editor__tile-tag">HC</span>}
            {!partItem.isClear && isPartLocked && (
                <span className="nitro-avatar-editor__tile-lock">
                    <FaLock />
                </span>
            )}
            {!partItem.isClear && partItem.partSet.isSellable && !isSellableNotOwned && <span className="nitro-avatar-editor__tile-tag is-sellable">$</span>}
            {!partItem.isClear && isSellableNotOwned && (
                <div className="nitro-avatar-editor__tile-price">
                    <LayoutCurrencyIcon type={-1} />
                </div>
            )}
            {!partItem.isClear && (
                <button
                    type="button"
                    className={`nitro-avatar-editor__tile-star${isFavourite ? ' is-active' : ''}`}
                    aria-pressed={isFavourite}
                    aria-label={GetAvatarEditorLabel(AVATAR_EDITOR_FAVOURITES_PAGE)}
                    onClick={(event) => {
                        event.stopPropagation();
                        toggleFavouritePart?.(modelKey, setType, partItem.id);
                    }}
                >
                    <FaStar />
                </button>
            )}
        </InfiniteGrid.Item>
    );
};
