import { RoomSessionEvent, WiredEnvironmentEvent } from '@olympus/renderer';
import { useState } from 'react';
import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { useMessageEvent, useNitroEvent } from '../events';

export interface WiredEnvironmentState {
    hasClickUserWired: boolean;
    enabledAchievements: string[];
}

const EMPTY_ENVIRONMENT: WiredEnvironmentState = { hasClickUserWired: false, enabledAchievements: [] };

/** What the room's wireds can react to (347, sent on entry); reset when the session ends. */
const useWiredEnvironmentState = () => {
    const [environment, setEnvironment] = useState<WiredEnvironmentState>(EMPTY_ENVIRONMENT);

    useMessageEvent<WiredEnvironmentEvent>(WiredEnvironmentEvent, (event) => {
        const parser = event.getParser();

        setEnvironment({ hasClickUserWired: parser.hasClickUserWired, enabledAchievements: [...parser.enabledAchievements] });
    });

    useNitroEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, () => setEnvironment(EMPTY_ENVIRONMENT));

    return environment;
};

export const useWiredEnvironment = () => useSharedHook(useWiredEnvironmentState);

registerSharedHook(useWiredEnvironmentState);
