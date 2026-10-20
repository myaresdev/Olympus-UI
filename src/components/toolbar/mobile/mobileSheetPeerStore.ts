import { useSyncExternalStore } from 'react';
import { AvatarInfoUser } from '../../../api';

/* The avatar tapped in the room on a touch layout. The room widget owns the
   selection and keeps this copy fresh; the sheet only reads it. */
let peer: AvatarInfoUser | null = null;
const listeners = new Set<() => void>();

export const setMobileSheetPeer = (next: AvatarInfoUser | null): void => {
    if (next === peer) return;

    peer = next;

    for (const listener of listeners) listener();
};

const subscribe = (onChange: () => void) => {
    listeners.add(onChange);

    return () => {
        listeners.delete(onChange);
    };
};

export const useMobileSheetPeer = (): AvatarInfoUser | null => useSyncExternalStore(subscribe, () => peer);
