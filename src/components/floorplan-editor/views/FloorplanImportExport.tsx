import { Dispatch, FC, useState } from 'react';
import { LocalizeText } from '../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { parseTilemap, serializeTilemap } from '../state/encoding';
import { FloorplanAction, FloorplanState } from '../state/types';
import { floorplanText as text } from './floorplanText';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    onClose: () => void;
    onSaveFromText: (raw: string) => void;
    onRevertText: () => string;
};

export const FloorplanImportExport: FC<Props> = ({ state, dispatch, onClose, onSaveFromText, onRevertText }) => {
    const [raw, setRaw] = useState(() => serializeTilemap(state.tiles));

    const load = () => {
        dispatch({ type: 'IMPORT_STRING', raw, source: 'local' });
        onClose();
    };

    const save = () => {
        // A textarea hands its rows back split by \n; the server splits on \r only.
        onSaveFromText(serializeTilemap(parseTilemap(raw)));
        onClose();
    };

    const revert = () => {
        setRaw(onRevertText());
    };

    return (
        <NitroCardView uniqueKey="floorplan-import-export" className="nitro-floorplan-editor nitro-floorplan-editor--import min-w-0 w-[640px]" isResizable={false}>
            <NitroCardHeaderView headerText="" onCloseClick={onClose}>
                <div className="nitro-floorplan-editor__brand">
                    <div className="nitro-floorplan-editor__brand-copy">
                        <span className="nitro-floorplan-editor__brand-title">{LocalizeText('floor.plan.editor.import.export')}</span>
                        <span className="nitro-floorplan-editor__brand-subtitle">{LocalizeText('floor.plan.editor.title')}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-floorplan-editor__content">
                <textarea className="nitro-floorplan-editor__textarea" value={raw} onChange={(e) => setRaw(e.target.value)} />
                <div className="nitro-floorplan-editor__actions">
                    <button type="button" className="nitro-floorplan-editor__pill" data-testid="import-revert" onClick={revert}>
                        <span>{text('import.revert', 'Revert')}</span>
                    </button>
                    <div className="nitro-floorplan-editor__actions-end">
                        <button type="button" className="nitro-floorplan-editor__pill" data-testid="import-load" onClick={load}>
                            <span>{text('import.load', 'Load')}</span>
                        </button>
                        <button type="button" className="nitro-floorplan-editor__pill nitro-floorplan-editor__pill--accent" data-testid="import-save" onClick={save}>
                            <span>{LocalizeText('floor.plan.editor.save')}</span>
                        </button>
                    </div>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
