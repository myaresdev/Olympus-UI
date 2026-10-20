import { FC } from 'react';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { LocalizeText } from '../../api';
import { LayoutAvatarImageView } from '../../common';
import { useAvatarEditor } from '../../hooks';
import { AvatarEditorGridHeader } from './AvatarEditorGridHeader';
import { AvatarEditorText } from './AvatarEditorLabels';

/**
 * Open-ended wardrobe: the first card stores the current look in a new slot,
 * every saved outfit can be worn or deleted.
 */
export const AvatarEditorWardrobeView: FC<{}> = () => {
    const { savedFigures = [], saveWardrobeOutfit = null, deleteWardrobeOutfit = null, loadAvatarData = null, getFigureString = null, gender = null } = useAvatarEditor();
    const outfits = savedFigures ?? [];

    return (
        <div className="nitro-avatar-editor__model nitro-avatar-editor__wardrobe" aria-label={LocalizeText('avatareditor.wardrobe.title')}>
            <AvatarEditorGridHeader count={outfits.length} label={LocalizeText('avatareditor.wardrobe.title')} />
            <div className="nitro-avatar-editor__wardrobe-grid">
                <div className="nitro-avatar-editor__outfit is-new">
                    <button
                        type="button"
                        className="nitro-avatar-editor__outfit-figure"
                        title={AvatarEditorText('avatareditor.wardrobe.store', 'Salva il look attuale')}
                        onClick={() => saveWardrobeOutfit?.()}
                    >
                        {getFigureString && <LayoutAvatarImageView direction={4} figure={getFigureString} gender={gender} />}
                    </button>
                    <button type="button" className="nitro-avatar-editor__pill is-button nitro-avatar-editor__outfit-save" onClick={() => saveWardrobeOutfit?.()}>
                        <FaPlus />
                        {AvatarEditorText('avatareditor.wardrobe.save.new', 'Salva look')}
                    </button>
                </div>
                {outfits.map((outfit) => (
                    <div key={`wardrobe-slot-${outfit.slotId}`} className="nitro-avatar-editor__outfit has-figure">
                        <button
                            type="button"
                            className="nitro-avatar-editor__outfit-figure"
                            aria-label={LocalizeText('avatareditor.wardrobe.wear')}
                            title={LocalizeText('avatareditor.wardrobe.wear')}
                            onClick={() => loadAvatarData?.(outfit.figure.getFigureString(), outfit.gender)}
                        >
                            <LayoutAvatarImageView direction={4} figure={outfit.figure.getFigureString()} gender={outfit.gender} />
                        </button>
                        <div className="nitro-avatar-editor__outfit-actions">
                            <button
                                type="button"
                                className="nitro-avatar-editor__pill is-button is-active nitro-avatar-editor__outfit-wear"
                                onClick={() => loadAvatarData?.(outfit.figure.getFigureString(), outfit.gender)}
                            >
                                {AvatarEditorText('avatareditor.wardrobe.wear', 'Indossa')}
                            </button>
                            <button
                                type="button"
                                className="nitro-avatar-editor__outfit-remove"
                                aria-label={AvatarEditorText('generic.delete', 'Elimina')}
                                title={AvatarEditorText('generic.delete', 'Elimina')}
                                onClick={() => deleteWardrobeOutfit?.(outfit.slotId)}
                            >
                                <FaTrash />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
