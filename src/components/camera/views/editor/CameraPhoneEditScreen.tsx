import { IRoomCameraWidgetEffect } from '@olympus/renderer';
import { CSSProperties, FC } from 'react';
import { CameraEditorTabs, CameraPicture, localizeWithFallback, LocalizeText } from '../../../../api';
import { Slider } from '../../../../common';
import { PearPhoneIcons as CameraPhoneIcons } from '../../../../common/phone/PearPhoneIcons';
import { CameraPhonePhoto } from '../CameraPhonePhoto';
import { CameraWidgetEffectListView } from './effect-list';
import { CAMERA_EDITOR_TABS, useCameraPhotoEditor } from './useCameraPhotoEditor';
import { useEffectStrip } from './useEffectStrip';

// The external texts only name the tabs by icon: fall back to a word.
const TAB_FALLBACKS: Record<string, string> = { [CameraEditorTabs.COLORMATRIX]: 'Colours', [CameraEditorTabs.COMPOSITE]: 'Stickers' };

export interface CameraPhoneEditScreenProps {
    picture: CameraPicture;
    availableEffects: IRoomCameraWidgetEffect[];
    myLevel: number;
    frameBox: CSSProperties;
    photoStyle: CSSProperties;
    devicePixelRatio: number;
    onBack: () => void;
    onClose: () => void;
    onCheckout: (pictureUrl: string) => void;
}

/** The effect lab drawn inside the phone: strip of effects above the photograph, strength on top of it, checkout below. */
export const CameraPhoneEditScreen: FC<CameraPhoneEditScreenProps> = (props) => {
    const { picture = null, availableEffects = [], myLevel = 1, frameBox, photoStyle, devicePixelRatio = 1, onBack = null, onClose = null, onCheckout = null } = props;
    const editor = useCameraPhotoEditor(picture, availableEffects, myLevel);
    const { currentEffect, currentPictureUrl, isRendering, isZoomed, processAction } = editor;
    const adjustableEffect = currentEffect && currentEffect.effect.type !== 'frame' ? currentEffect : null;
    const strip = useEffectStrip(`${editor.currentTab}:${editor.visibleEffects.length}`);

    return (
        <>
            <div className="nitro-camera-phone__header">
                <button type="button" className="nitro-camera-phone__back" aria-label={LocalizeText('generic.back')} onClick={onBack}>
                    <CameraPhoneIcons.Chevron />
                </button>
                <span className="nitro-camera-phone__heading">{LocalizeText('camera.editor.button.text')}</span>
            </div>
            <div className="nitro-camera-phone__tabs" role="tablist">
                {CAMERA_EDITOR_TABS.map((tab) => (
                    <button
                        type="button"
                        key={tab}
                        role="tab"
                        aria-selected={editor.currentTab === tab}
                        className={`nitro-camera-phone__tab${editor.currentTab === tab ? ' nitro-camera-phone__tab--active' : ''}`}
                        onClick={() => processAction('change_tab', tab)}
                    >
                        {localizeWithFallback(`camera.effect.category.${tab}`, TAB_FALLBACKS[tab] ?? tab)}
                    </button>
                ))}
            </div>
            <div className="nitro-camera-phone__effects">
                <button type="button" className="nitro-camera-phone__effects-arrow" aria-label={LocalizeText('badge_leaderboard.previous')} disabled={!strip.canPrev} onClick={() => strip.page(-1)}>
                    <CameraPhoneIcons.Chevron />
                </button>
                <div ref={strip.scrollerRef} className="nitro-camera-phone__effects-scroller" onScroll={strip.onScroll} onWheel={strip.onWheel}>
                    <CameraWidgetEffectListView
                        myLevel={myLevel}
                        selectedEffectName={editor.selectedEffectName}
                        selectedEffects={editor.selectedEffects}
                        effects={editor.visibleEffects}
                        thumbnails={editor.effectsThumbnails}
                        processAction={processAction}
                    />
                </div>
                <button type="button" className="nitro-camera-phone__effects-arrow nitro-camera-phone__effects-arrow--next" aria-label={LocalizeText('badge_leaderboard.next')} disabled={!strip.canNext} onClick={() => strip.page(1)}>
                    <CameraPhoneIcons.Chevron />
                </button>
            </div>
            <CameraPhonePhoto src={currentPictureUrl} frameBox={frameBox} photoStyle={photoStyle} devicePixelRatio={devicePixelRatio} onClick={() => processAction('deselect')} />
            {adjustableEffect && (
                <div className="nitro-camera-phone__adjust">
                    <span className="nitro-camera-phone__adjust-label">
                        {`${LocalizeText(`camera.effect.name.${adjustableEffect.effect.name}`)} ${Math.round(adjustableEffect.strength * 100)}%`}
                    </span>
                    <Slider
                        disabledButton
                        className="nitro-camera-phone__slider"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(adjustableEffect.strength * 100)}
                        onChange={(value) => editor.setSelectedEffectAlpha(value / 100)}
                        renderThumb={({ key, ...thumbProps }) => (
                            <div key={key} {...thumbProps} aria-label={LocalizeText(`camera.effect.name.${adjustableEffect.effect.name}`)} />
                        )}
                    />
                    <button
                        type="button"
                        className="nitro-camera-phone__adjust-remove"
                        aria-label={LocalizeText('camera.delete.button.text')}
                        onClick={() => processAction('remove_effect', adjustableEffect.effect.name)}
                    >
                        <CameraPhoneIcons.Close />
                    </button>
                </div>
            )}
            <div className="nitro-camera-phone__controls nitro-camera-phone__controls--edit">
                <button type="button" className="nitro-camera-phone__round" aria-label={LocalizeText('generic.close')} onClick={onClose}>
                    <CameraPhoneIcons.Close />
                </button>
                <button
                    type="button"
                    className="nitro-camera-phone__round nitro-camera-phone__round--tool"
                    title={LocalizeText('floor.plan.editor.save')}
                    aria-label={LocalizeText('floor.plan.editor.save')}
                    disabled={!currentPictureUrl}
                    onClick={() => processAction('download')}
                >
                    <CameraPhoneIcons.Download />
                </button>
                <button
                    type="button"
                    className="nitro-camera-phone__checkout"
                    disabled={isRendering || !currentPictureUrl}
                    onClick={() => {
                        if (!isRendering && currentPictureUrl) onCheckout(currentPictureUrl);
                    }}
                >
                    {LocalizeText('catalog.purchase_confirmation.buy')}
                </button>
                <button
                    type="button"
                    className="nitro-camera-phone__round nitro-camera-phone__round--tool"
                    title={LocalizeText('room.zoom.button.text')}
                    aria-label={LocalizeText('room.zoom.button.text')}
                    aria-pressed={isZoomed}
                    onClick={() => processAction('zoom')}
                >
                    <CameraPhoneIcons.Zoom zoomed={isZoomed} />
                </button>
            </div>
        </>
    );
};
