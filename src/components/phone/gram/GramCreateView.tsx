import { ChangeEvent, FC, useEffect, useState } from 'react';
import { fetchGramPhotos, GramFeedPage, GramPhoto, GRAM_TEXT_MAX_LENGTH, publishGramPhoto, publishGramText } from '../../../api';
import { PearPhoneIcons } from '../../../common/phone/PearPhoneIcons';
import { formatGramAge, gramText } from './gramTexts';

export type GramCreateStep = 'pick' | 'photo' | 'text';

export interface GramCreateViewProps {
    step: GramCreateStep;
    onStep: (step: GramCreateStep) => void;
    /** The plugin answers a publish with the fresh first page: the parent swaps its feed and leaves the screen. */
    onPublished: (feed: GramFeedPage) => void;
}

/** The "+" screen: choose between a camera photo the player owns and a short text, then publish. */
export const GramCreateView: FC<GramCreateViewProps> = ({ step, onStep, onPublished }) => {
    const [photos, setPhotos] = useState<GramPhoto[]>(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (step !== 'photo') return;

        let disposed = false;

        setPhotos(null);
        setFailed(false);
        fetchGramPhotos()
            .then((list) => { if (!disposed) setPhotos(list); })
            .catch(() => { if (!disposed) setFailed(true); });

        return () => { disposed = true; };
    }, [step]);

    const publish = async (run: () => Promise<GramFeedPage>) => {
        if (busy) return;

        setBusy(true);
        setFailed(false);

        try {
            onPublished(await run());
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    if (step === 'pick') {
        return (
            <div className="nitro-gram__create">
                <button type="button" className="nitro-gram__choice" onClick={() => onStep('photo')}>
                    <span className="nitro-gram__choice-icon"><PearPhoneIcons.Picture /></span>
                    <span className="nitro-gram__choice-text">
                        <span className="nitro-gram__choice-title">{gramText.createPhoto()}</span>
                        <span className="nitro-gram__choice-hint">{gramText.createPhotoHint()}</span>
                    </span>
                </button>
                <button type="button" className="nitro-gram__choice" onClick={() => onStep('text')}>
                    <span className="nitro-gram__choice-icon"><PearPhoneIcons.Pencil /></span>
                    <span className="nitro-gram__choice-text">
                        <span className="nitro-gram__choice-title">{gramText.createText()}</span>
                        <span className="nitro-gram__choice-hint">{gramText.createTextHint()}</span>
                    </span>
                </button>
            </div>
        );
    }

    if (step === 'photo') {
        return (
            <div className="nitro-gram__create nitro-gram__create--photos">
                {failed && <div className="nitro-gram__notice">{gramText.publishFailed()}</div>}
                {!failed && photos === null && <div className="nitro-gram__notice">{gramText.loading()}</div>}
                {photos !== null && photos.length === 0 && <div className="nitro-gram__notice">{gramText.noPhotos()}</div>}
                {photos !== null && photos.length > 0 && (
                    <div className="nitro-gram__grid has-classic-scrollbar">
                        {photos.map((photo) => (
                            <button key={photo.itemId} type="button" className="nitro-gram__thumb" data-item-id={photo.itemId} title={formatGramAge(photo.timestamp)} disabled={busy} onClick={() => void publish(() => publishGramPhoto(photo.itemId))}>
                                <img src={photo.url} alt="" loading="lazy" draggable={false} />
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    const onChange = (event: ChangeEvent<HTMLTextAreaElement>) => setText(event.target.value.slice(0, GRAM_TEXT_MAX_LENGTH));
    const canPublish = text.trim().length > 0 && !busy;

    return (
        <div className="nitro-gram__create nitro-gram__create--text">
            <textarea
                className="nitro-gram__textarea"
                placeholder={gramText.textPlaceholder()}
                aria-label={gramText.textPlaceholder()}
                maxLength={GRAM_TEXT_MAX_LENGTH}
                value={text}
                disabled={busy}
                onChange={onChange}
                data-no-drag="true"
            />
            <div className="nitro-gram__text-foot">
                <span className="nitro-gram__counter">{text.length}/{GRAM_TEXT_MAX_LENGTH}</span>
                <button type="button" className="nitro-gram__publish" disabled={!canPublish} onClick={() => void publish(() => publishGramText(text))}>{gramText.publish()}</button>
            </div>
            {failed && <div className="nitro-gram__notice">{gramText.publishFailed()}</div>}
        </div>
    );
};
