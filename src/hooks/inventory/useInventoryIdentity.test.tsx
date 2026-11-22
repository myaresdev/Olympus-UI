/* @vitest-environment jsdom */

import { ActivePrefixUpdatedEvent, UserNickIconsEvent } from '@olympus/renderer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useInventoryNickIcons } from './useInventoryNickIcons';
import { useInventoryPrefixes } from './useInventoryPrefixes';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: any) => void>(),
    sendMessage: vi.fn()
}));

vi.mock('@olympus/renderer', () => {
    class ActivePrefixUpdatedEvent {}
    class PrefixReceivedEvent {}
    class UserNickIconsEvent {}
    class UserPrefixesEvent {}
    class RequestNickIconsComposer {}
    class RequestPrefixesComposer {}
    class DeletePrefixComposer {
        constructor(public id: number) {}
    }
    class SetActiveNickIconComposer {
        constructor(public id: number) {}
    }
    class SetActivePrefixComposer {
        constructor(public id: number) {}
    }

    return {
        ActivePrefixUpdatedEvent,
        PrefixReceivedEvent,
        UserNickIconsEvent,
        UserPrefixesEvent,
        RequestNickIconsComposer,
        RequestPrefixesComposer,
        DeletePrefixComposer,
        SetActiveNickIconComposer,
        SetActivePrefixComposer
    };
});
vi.mock('@/state/useSharedHook', () => ({
    registerSharedHook: () => {},
    useSharedHook: (hook: () => unknown) => hook()
}));
vi.mock('../../api', () => ({ SendMessageComposer: mocks.sendMessage, UnseenItemCategory: { PREFIX: 6 } }));
// Handlers are re-registered on every render: the map keeps the latest closure per event.
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: any) => void) => mocks.handlers.set(type, handler)
}));
vi.mock('../useSharedVisibility', () => ({
    useSharedVisibility: () => ({ isVisible: false, activate: () => 1, deactivate: () => {} })
}));
vi.mock('./useInventoryUnseenTracker', () => ({
    useInventoryUnseenTracker: () => ({ isUnseen: () => false, resetCategory: () => {} })
}));

const fire = (type: unknown, parser: Record<string, unknown>) => act(() => mocks.handlers.get(type)({ getParser: () => parser }));
const ownedPrefix = (id: number, active: boolean) => ({
    id,
    displayName: '',
    text: `P${id}`,
    color: '#D62828',
    icon: '',
    effect: '',
    font: '',
    active,
    isCustom: true,
    points: 0,
    pointsType: 0,
    catalogPrefixId: 0
});
const nickIcon = (id: number, active: boolean) => ({ id, iconKey: `icon${id}`, displayName: `Icon ${id}`, points: 0, pointsType: 0, owned: true, active });

describe('inventory identity selection', () => {
    beforeEach(() => mocks.handlers.clear());

    it('re-reads the selected prefix when the server confirms it is worn', () => {
        const { result } = renderHook(() => useInventoryPrefixes());

        fire(UserNickIconsEvent, { ownedPrefixes: [ownedPrefix(4, false), ownedPrefix(5, false)] });
        expect(result.current.selectedPrefix).toMatchObject({ id: 4, active: false });

        // The button reads `selectedPrefix.active`: held from before, it kept saying "Attiva".
        fire(ActivePrefixUpdatedEvent, { prefixId: 4, text: 'P4', color: '#D62828', icon: '', effect: '', font: '' });
        expect(result.current.selectedPrefix).toMatchObject({ id: 4, active: true });
        expect(result.current.activePrefix).toMatchObject({ id: 4, active: true });

        fire(ActivePrefixUpdatedEvent, { prefixId: 0, text: '', color: '', icon: '', effect: '', font: '' });
        expect(result.current.selectedPrefix).toMatchObject({ id: 4, active: false });
        expect(result.current.activePrefix).toBeNull();
    });

    it('moves the selection off a deleted prefix and clears it with the last one', () => {
        const { result } = renderHook(() => useInventoryPrefixes());

        fire(UserNickIconsEvent, { ownedPrefixes: [ownedPrefix(4, false), ownedPrefix(5, false)] });
        fire(UserNickIconsEvent, { ownedPrefixes: [ownedPrefix(5, false)] });
        expect(result.current.selectedPrefix).toMatchObject({ id: 5 });

        fire(UserNickIconsEvent, { ownedPrefixes: [] });
        expect(result.current.selectedPrefix).toBeNull();
    });

    it('re-reads the selected icon when the server confirms it is worn', () => {
        const { result } = renderHook(() => useInventoryNickIcons());

        fire(UserNickIconsEvent, { nickIcons: [nickIcon(1, false), { ...nickIcon(2, false), owned: false }] });
        expect(result.current.nickIcons).toHaveLength(1);
        expect(result.current.selectedNickIcon).toMatchObject({ id: 1, active: false });

        fire(UserNickIconsEvent, { nickIcons: [nickIcon(1, true)] });
        expect(result.current.selectedNickIcon).toMatchObject({ id: 1, active: true });
        expect(result.current.activeNickIcon).toMatchObject({ id: 1 });

        fire(UserNickIconsEvent, { nickIcons: [] });
        expect(result.current.selectedNickIcon).toBeNull();
    });
});
