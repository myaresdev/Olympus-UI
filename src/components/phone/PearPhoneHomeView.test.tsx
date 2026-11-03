/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoom } from '../../hooks';
import { closePearPhone, getPearPhoneApp, openPearPhoneApp } from '../../state/pearPhone';
import { PearPhoneHomeView } from './PearPhoneHomeView';

vi.mock('../../hooks', () => ({
    useRoom: vi.fn()
}));

describe('PearPhoneHomeView', () => {
    beforeEach(() => {
        vi.mocked(useRoom).mockReturnValue({ roomSession: null } as unknown as ReturnType<typeof useRoom>);
    });

    afterEach(() => {
        cleanup();
        closePearPhone();
    });

    it('is only on screen while the phone shows the launcher', () => {
        render(<PearPhoneHomeView />);
        expect(document.querySelector('.nitro-pear-phone-home')).toBeNull();

        act(() => openPearPhoneApp('home'));
        expect(document.querySelector('.nitro-camera-phone__body--home')).not.toBeNull();
        expect(document.querySelector('button.nitro-camera-phone__home')).toBeNull();
    });

    it('offers the messenger and gram always and the camera only inside a room', () => {
        act(() => openPearPhoneApp('home'));
        const { rerender } = render(<PearPhoneHomeView />);

        expect(document.querySelector('.nitro-pear-phone-home__app--messenger')).not.toBeDisabled();
        expect(document.querySelector('.nitro-pear-phone-home__app--gram')).not.toBeDisabled();
        expect(document.querySelector('.nitro-pear-phone-home__app--camera')).toBeDisabled();

        vi.mocked(useRoom).mockReturnValue({ roomSession: { roomId: 57 } } as unknown as ReturnType<typeof useRoom>);
        rerender(<PearPhoneHomeView />);
        expect(document.querySelector('.nitro-pear-phone-home__app--camera')).not.toBeDisabled();

        fireEvent.click(document.querySelector('.nitro-pear-phone-home__app--camera'));
        expect(getPearPhoneApp()).toBe('camera');
    });

    it('launches the messenger and puts the phone away with the round close', () => {
        act(() => openPearPhoneApp('home'));
        render(<PearPhoneHomeView />);

        fireEvent.click(document.querySelector('.nitro-pear-phone-home__app--messenger'));
        expect(getPearPhoneApp()).toBe('messenger');

        act(() => openPearPhoneApp('home'));
        fireEvent.click(document.querySelector('.nitro-pear-phone-home__app--gram'));
        expect(getPearPhoneApp()).toBe('gram');

        act(() => openPearPhoneApp('home'));
        fireEvent.click(document.querySelector('.nitro-pear-phone-home__close.nitro-camera-phone__round'));
        expect(getPearPhoneApp()).toBe('none');
    });
});
