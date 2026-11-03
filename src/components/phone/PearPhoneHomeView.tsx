import { FC, useRef } from 'react';
import { HotelAppName, localizeWithFallback, LocalizeText } from '../../api';
import { useRoom } from '../../hooks';
import { closePearPhone, openPearPhoneApp, PEAR_PHONE_WINDOW_KEY, usePearPhoneStore } from '../../state/pearPhone';
import { DraggableWindow, DraggableWindowPosition } from '../../common';
import { useWindowFitZoom } from '../../common/card/useWindowFitZoom';
import { PearPhoneIcons } from '../../common/phone/PearPhoneIcons';
import { PearPhoneShell } from '../../common/phone/PearPhoneShell';

/**
 * The phone launcher: the screen the home bar of every app goes back to, where the
 * next app is picked. The messenger and the gram always run; the camera needs a room to shoot in.
 */
export const PearPhoneHomeView: FC = () => {
    const isVisible = usePearPhoneStore((state) => state.app === 'home');
    const { roomSession = null } = useRoom();
    const phoneRef = useRef<HTMLDivElement>(null);
    const zoom = useWindowFitZoom(phoneRef, isVisible);

    if (!isVisible) return null;

    const cameraTitle = localizeWithFallback('camera.phone.title', HotelAppName('camera'));
    const messengerTitle = localizeWithFallback('messenger.phone.title', HotelAppName('messenger'));
    const gramTitle = localizeWithFallback('gram.phone.title', HotelAppName('gram'));
    const cameraHint = roomSession ? cameraTitle : localizeWithFallback('phone.home.camera_needs_room', 'Entra in una stanza per usare la fotocamera');

    return (
        <DraggableWindow uniqueKey={PEAR_PHONE_WINDOW_KEY} windowPosition={DraggableWindowPosition.TOP_CENTER} offsetTop={8}>
            <PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="home" className="nitro-pear-phone-home">
                <div className="nitro-pear-phone-home__title">{localizeWithFallback('phone.home.pick_app', 'Scegli un\'app')}</div>
                <div className="nitro-pear-phone-home__apps">
                    <button type="button" className="nitro-pear-phone-home__app nitro-pear-phone-home__app--messenger" title={messengerTitle} onClick={() => openPearPhoneApp('messenger')}>
                        <span className="nitro-pear-phone-home__icon">
                            <PearPhoneIcons.Chat />
                        </span>
                        <span className="nitro-pear-phone-home__label">{messengerTitle}</span>
                    </button>
                    <button type="button" className="nitro-pear-phone-home__app nitro-pear-phone-home__app--camera" title={cameraHint} disabled={!roomSession} onClick={() => openPearPhoneApp('camera')}>
                        <span className="nitro-pear-phone-home__icon">
                            <PearPhoneIcons.Camera />
                        </span>
                        <span className="nitro-pear-phone-home__label">{cameraTitle}</span>
                    </button>
                    <button type="button" className="nitro-pear-phone-home__app nitro-pear-phone-home__app--gram" title={gramTitle} onClick={() => openPearPhoneApp('gram')}>
                        <span className="nitro-pear-phone-home__icon">
                            <PearPhoneIcons.Gram />
                        </span>
                        <span className="nitro-pear-phone-home__label">{gramTitle}</span>
                    </button>
                </div>
                <div className="nitro-pear-phone-home__bottom">
                    <button type="button" className="nitro-camera-phone__round nitro-pear-phone-home__close" aria-label={LocalizeText('generic.close')} title={LocalizeText('generic.close')} onClick={() => closePearPhone()}>
                        <PearPhoneIcons.Close />
                    </button>
                </div>
            </PearPhoneShell>
        </DraggableWindow>
    );
};
