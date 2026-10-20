import { GetHotLooksComposer, HotLooksEvent, IHotLookInfo } from '@olympus/renderer';
import { FC, useEffect, useMemo, useState } from 'react';
import { SendMessageComposer } from '../../api';
import { LayoutAvatarImageView } from '../../common';
import { useAvatarEditor, useMessageEvent } from '../../hooks';
import { AvatarEditorGridHeader } from './AvatarEditorGridHeader';
import { AVATAR_EDITOR_HOT_LOOKS_PAGE, AvatarEditorText, GetAvatarEditorLabel } from './AvatarEditorLabels';

const HOT_LOOKS_COUNT = 20;

export const AvatarEditorHotLooksView: FC<{}> = () => {
    const [hotLooks, setHotLooks] = useState<IHotLookInfo[]>([]);
    const { loadAvatarData = null, gender = null } = useAvatarEditor();

    useEffect(() => {
        SendMessageComposer(new GetHotLooksComposer(HOT_LOOKS_COUNT));
    }, []);

    useMessageEvent<HotLooksEvent>(HotLooksEvent, (event) => setHotLooks(event.getParser().hotLooks));

    // The server answers for the account gender; after a gender switch in the
    // editor only the matching looks are shown, unless none is left.
    const visibleLooks = useMemo(() => {
        if (!gender) return hotLooks;

        const matching = hotLooks.filter((look) => look.gender === gender);

        return matching.length ? matching : hotLooks;
    }, [hotLooks, gender]);

    return (
        <div className="nitro-avatar-editor__model nitro-avatar-editor__wardrobe" aria-label={GetAvatarEditorLabel(AVATAR_EDITOR_HOT_LOOKS_PAGE)}>
            <AvatarEditorGridHeader count={visibleLooks.length} label={GetAvatarEditorLabel(AVATAR_EDITOR_HOT_LOOKS_PAGE)} />
            {!visibleLooks.length && (
                <div className="nitro-avatar-editor__empty">{AvatarEditorText('avatareditor.hotlooks.empty', 'Nessun look in evidenza al momento.')}</div>
            )}
            {visibleLooks.length > 0 && (
                <div className="nitro-avatar-editor__wardrobe-grid">
                    {visibleLooks.map((look, index) => (
                        <div key={`hot-look-${index}`} className="nitro-avatar-editor__outfit has-figure">
                            <button
                                type="button"
                                className="nitro-avatar-editor__outfit-figure"
                                title={AvatarEditorText('avatareditor.hotlooks.wear', 'Prova questo look')}
                                onClick={() => loadAvatarData?.(look.figureString, look.gender)}
                            >
                                <LayoutAvatarImageView direction={4} figure={look.figureString} gender={look.gender} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
