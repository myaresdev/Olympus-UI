/* @vitest-environment jsdom */

import { AddLinkEventTracker, GetRoomEngine, RoomGeometry } from '@olympus/renderer';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAchievements, useCamera, useNitroEvent, useNotification, useRoom } from '../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../state/pearPhone';
import { CameraWidgetView } from './CameraWidgetView';

vi.mock('../../hooks', () => ({
    useAchievements: vi.fn(),
    useCamera: vi.fn(),
    useNitroEvent: vi.fn(),
    useNotification: vi.fn(),
    useRoom: vi.fn()
}));

vi.mock('./views/CameraWidgetCaptureView', () => ({
    CameraWidgetCaptureView: (props: { onClose: () => void; onHome: () => void }) => (
        <div className="camera-stub">
            <button type="button" className="camera-stub__home" onClick={props.onHome} />
            <button type="button" className="camera-stub__close" onClick={props.onClose} />
        </div>
    )
}));

const toggleCamera = () => act(() => vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0].linkReceived('camera/toggle'));

describe('CameraWidgetView on the shared pear phone', () => {
    const simpleAlert = vi.fn();

    beforeEach(() => {
        vi.mocked(AddLinkEventTracker).mockClear();
        simpleAlert.mockClear();
        vi.mocked(GetRoomEngine).mockReturnValue({
            getRoomInstanceRenderingCanvasScale: () => 1,
            getRoomInstanceGeometry: () => ({ scale: RoomGeometry.SCALE_ZOOMED_IN })
        } as unknown as ReturnType<typeof GetRoomEngine>);
        vi.mocked(useAchievements).mockReturnValue({ achievementCategories: [] } as unknown as ReturnType<typeof useAchievements>);
        vi.mocked(useCamera).mockReturnValue({
            availableEffects: [],
            selectedPictureIndex: -1,
            setSelectedPictureIndex: vi.fn(),
            setActivePictureSlotIndex: vi.fn(),
            cameraRoll: Array(5).fill(null),
            setCameraRoll: vi.fn(),
            price: { credits: 0, duckets: 0, publishDucketPrice: 0 }
        } as unknown as ReturnType<typeof useCamera>);
        vi.mocked(useNitroEvent).mockImplementation(() => undefined);
        vi.mocked(useNotification).mockReturnValue({ simpleAlert } as unknown as ReturnType<typeof useNotification>);
        vi.mocked(useRoom).mockReturnValue({ roomSession: { roomId: 57 } } as unknown as ReturnType<typeof useRoom>);
    });

    afterEach(() => {
        cleanup();
        closePearPhone();
    });

    it('takes the phone when opened from the toolbar and lets the messenger take it away', () => {
        render(<CameraWidgetView />);
        expect(document.querySelector('.camera-stub')).toBeNull();

        toggleCamera();
        expect(document.querySelector('.camera-stub')).not.toBeNull();
        expect(getPearPhoneApp()).toBe('camera');

        act(() => openPearPhoneApp('messenger'));
        expect(document.querySelector('.camera-stub')).toBeNull();
        expect(getPearPhoneApp()).toBe('messenger');
    });

    it('starts from the launcher and falls back to it when there is no room to shoot in', () => {
        render(<CameraWidgetView />);

        act(() => openPearPhoneApp('camera'));
        expect(document.querySelector('.camera-stub')).not.toBeNull();

        act(() => openPearPhoneApp('home'));
        expect(document.querySelector('.camera-stub')).toBeNull();

        cleanup();
        vi.mocked(useRoom).mockReturnValue({ roomSession: null } as unknown as ReturnType<typeof useRoom>);
        render(<CameraWidgetView />);

        act(() => openPearPhoneApp('camera'));
        expect(document.querySelector('.camera-stub')).toBeNull();
        expect(getPearPhoneApp()).toBe('home');
    });

    it('hands the phone back through the home bar and puts it away with close', () => {
        render(<CameraWidgetView />);

        toggleCamera();
        fireEvent.click(document.querySelector('.camera-stub__home'));
        expect(getPearPhoneApp()).toBe('home');
        expect(document.querySelector('.camera-stub')).toBeNull();

        toggleCamera();
        expect(getPearPhoneApp()).toBe('camera');
        fireEvent.click(document.querySelector('.camera-stub__close'));
        expect(getPearPhoneApp()).toBe('none');
        expect(document.querySelector('.camera-stub')).toBeNull();
    });
});
