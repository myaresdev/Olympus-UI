import { EmuStatsData, EmuStatsRequestComposer } from '@olympus/renderer';
import { describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../olympus-renderer.mock';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { EMU_STATS_ATTENTION, EMU_STATS_HEALTHY, fetchEmuStats, getCachedEmuStats, toEmuStatsSnapshot } from './EmuStatsApi';

vi.mock('../nitro/SendMessageComposer', () => ({ SendMessageComposer: vi.fn() }));

const send = vi.mocked(SendMessageComposer);

const payload = (): EmuStatsData => ({
    serverTimeSeconds: 1_800_000_000,
    uptimeSeconds: 3600,
    memoryUsedMb: 256,
    memoryMaxMb: 1024,
    memoryAllocatedMb: 512,
    cpuLoadPermille: 125,
    threads: 40,
    players: 3,
    peakPlayers: 5,
    loadedRooms: 2,
    sessions: 4,
    peakSessions: 6,
    poolActive: 1,
    poolIdle: 9,
    poolTotal: 10,
    poolWaiting: 0,
    poolMax: 50,
    schedulerQueued: 7,
    schedulerActive: 2,
    schedulerPoolSize: 8,
    schedulerCompleted: 900,
    schedulerRunning: true,
    gcCollections: 12,
    gcTimeMs: 340,
    gcCollectionsSinceLastSample: 1,
    gcTimeSinceLastSampleMs: 15,
    memoryHistory: [ { timestampSeconds: 1_799_999_998, usedMb: 128, maxMb: 1024 } ],
    users: [ { id: 1, username: 'TestUser', rank: 'Owner', credits: 500, roomId: 12 } ],
    rooms: [ { roomId: 12, name: 'Caffè', players: 3, items: 80 } ],
    wiredCapPerSecond: 500,
    wired: [ { roomId: 12, name: 'Caffè', stacksPerSecond: 125, heavy: false } ]
});

const reply = (data: EmuStatsData) => mockEventDispatcher.dispatchEvent({ type: 'EmuStatsEvent', getParser: () => ({ data }) } as any);

describe('EmuStatsApi', () => {
    it('turns what the plugin measured into the snapshot of the window', () => {
        const snapshot = toEmuStatsSnapshot(payload());

        expect(snapshot.overview).toMatchObject({
            uptimeSeconds: 3600,
            lastRefreshEpochMs: 1_800_000_000_000,
            guiStatus: EMU_STATS_HEALTHY,
            memoryUsagePercent: 25,
            cpuLoadPercent: 12.5,
            activeOsThreads: 40,
            connectedPlayers: 3,
            activeWebSocketSessions: 4,
            wiredActivityPerSecond: 125,
            heavyWiredRooms: 0,
            overloadedWiredRooms: 0
        });
        expect(snapshot.memoryHistory).toEqual([ { timestamp: 1_799_999_998_000, usedMb: 128, maxMb: 1024, usagePercent: 12.5 } ]);
        expect(snapshot.users).toEqual([ { id: 1, username: 'TestUser', rank: 'Owner', credits: 500, roomId: 12 } ]);
        expect(snapshot.rooms).toEqual([ { roomId: 12, name: 'Caffè', players: 3, items: 80, tickables: 0, cpuMs: 0, estimatedRamKb: 0, thread: '-' } ]);
        expect(snapshot.wiredTopRooms).toEqual([ { roomId: 12, name: 'Caffè', usagePercent: 25, averageTickMs: 0, peakTickMs: 0, delayedEventsPending: 0, activityPerSecond: 125, heavy: false } ]);
        expect(snapshot.wired[0]).toMatchObject({ roomId: 12, usagePercent: 25, overloaded: false, heavy: false });
        expect(snapshot.databasePool).toEqual({ activeConnections: 1, idleConnections: 9, totalConnections: 10, waitingThreads: 0, maxConnections: 50 });
        expect(snapshot.scheduler).toEqual({ queuedTasks: 7, activeThreads: 2, poolSize: 8, completedTasks: 900, running: true });
        expect(snapshot.garbageCollector).toEqual({ totalCollections: 12, totalCollectionTimeMs: 340, collectionsSinceLastSample: 1, lastObservedPauseMs: 15, sampledAtEpochMs: 1_800_000_000_000 });
    });

    it.each([
        [ 'memory is almost full', (data: EmuStatsData) => { data.memoryUsedMb = 950; } ],
        [ 'threads wait for a database connection', (data: EmuStatsData) => { data.poolWaiting = 1; } ],
        [ 'the scheduler has stopped', (data: EmuStatsData) => { data.schedulerRunning = false; } ],
        [ 'a room runs heavy wired', (data: EmuStatsData) => { data.wired[0].heavy = true; } ]
    ])('asks for attention when %s', (_, change) => {
        const data = payload();

        change(data);

        expect(toEmuStatsSnapshot(data).overview.guiStatus).toBe(EMU_STATS_ATTENTION);
    });

    it('marks a room at the wired cap as overloaded', () => {
        const data = payload();

        data.wired[0].stacksPerSecond = 500;

        const snapshot = toEmuStatsSnapshot(data);

        expect(snapshot.wired[0]).toMatchObject({ usagePercent: 100, overloaded: true });
        expect(snapshot.overview.overloadedWiredRooms).toBe(1);
    });

    it('asks over the socket, shares the request still waiting and caches the reply', async () => {
        send.mockClear();

        const first = fetchEmuStats(true);
        const second = fetchEmuStats(true);

        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toBeInstanceOf(EmuStatsRequestComposer);

        reply(payload());

        const snapshot = await first;

        await expect(second).resolves.toBe(snapshot);
        expect(snapshot.overview.connectedPlayers).toBe(3);
        expect(getCachedEmuStats()).toBe(snapshot);

        await expect(fetchEmuStats()).resolves.toBe(snapshot);
        expect(send).toHaveBeenCalledTimes(1);
    });

    it('rejects when the emulator refuses the account', async () => {
        const pending = fetchEmuStats(true);

        reply(null);

        await expect(pending).rejects.toThrow('Non hai i permessi per vedere le statistiche.');
    });

    it('rejects when no reply arrives', async () => {
        vi.useFakeTimers();

        try {
            const pending = fetchEmuStats(true);
            const outcome = expect(pending).rejects.toThrow("L'emulatore non ha risposto alla richiesta delle statistiche.");

            await vi.advanceTimersByTimeAsync(5000);
            await outcome;
        } finally {
            vi.useRealTimers();
        }
    });
});
