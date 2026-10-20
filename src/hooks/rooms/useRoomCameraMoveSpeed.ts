import { GetConfiguration } from '@olympus/renderer';
import { useEffect } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { LocalStorageKeys } from '../../api';
import { useLocalStorage } from '../useLocalStorage';

export const CAMERA_MOVE_SPEED_CONFIG_KEY = 'room.camera.move.speed';

/** Divisor of the camera travel: the renderer default is 12, lower is faster. */
export const CAMERA_MOVE_SPEED_OPTIONS: { key: 'slow' | 'normal' | 'fast' | 'instant'; value: number }[] = [
    { key: 'slow', value: 24 },
    { key: 'normal', value: 12 },
    { key: 'fast', value: 6 },
    { key: 'instant', value: 2 }
];

const readConfiguredSpeed = (): number => {
    const value = Number(GetConfiguration().getValue<number>(CAMERA_MOVE_SPEED_CONFIG_KEY, 12));

    return Number.isFinite(value) && value > 0 ? value : 12;
};

const useRoomCameraMoveSpeedState = () => {
    const [speed, setSpeed] = useLocalStorage<number>(LocalStorageKeys.CAMERA_MOVE_SPEED, readConfiguredSpeed());

    // The renderer reads the key when a room instance is created, so the new
    // speed applies from the next room entered.
    useEffect(() => {
        GetConfiguration().setValue(CAMERA_MOVE_SPEED_CONFIG_KEY, speed);
    }, [speed]);

    return { speed, setSpeed };
};

export const useRoomCameraMoveSpeed = () => useSharedHook(useRoomCameraMoveSpeedState);

registerSharedHook(useRoomCameraMoveSpeedState);
