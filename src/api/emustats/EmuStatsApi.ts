import { EmuStatsData, EmuStatsEvent, EmuStatsRequestComposer } from '@olympus/renderer';
import { awaitNitroResponse } from '../nitro-query/createNitroQuery';
import { localizeWithFallback } from '../utils/localizeWithFallback';

export const EMU_STATS_HEALTHY = 'healthy';
export const EMU_STATS_ATTENTION = 'attention-needed';

export interface EmuStatsOverview {
    uptimeSeconds: number;
    lastRefreshEpochMs: number;
    guiStatus: string;
    memoryUsedMb: number;
    memoryMaxMb: number;
    memoryAllocatedMb: number;
    memoryUsagePercent: number;
    cpuLoadPercent: number;
    activeOsThreads: number;
    connectedPlayers: number;
    loadedRooms: number;
    wiredTickables: number;
    peakPlayers: number;
    activeWebSocketSessions: number;
    peakWebSocketSessions: number;
    averageRoomCycleMs: number;
    worstRoomCycleMs: number;
    worstRoomCycleRoomId: number;
    worstRoomCycleRoomName: string;
    delayedEventsPending: number;
    overloadedWiredRooms: number;
    heavyWiredRooms: number;
    wiredActivityPerSecond: number;
}

export interface EmuStatsMemoryPoint {
    timestamp: number;
    usedMb: number;
    maxMb: number;
    usagePercent: number;
}

export interface EmuStatsUserRow {
    id: number;
    username: string;
    rank: string;
    credits: number;
    roomId: number;
}

export interface EmuStatsRoomRow {
    roomId: number;
    name: string;
    players: number;
    items: number;
    tickables: number;
    cpuMs: number;
    estimatedRamKb: number;
    thread: string;
}

export interface EmuStatsWiredRow {
    roomId: number;
    averageTickMs: number;
    peakTickMs: number;
    usagePercent: number;
    delayedEventsPending: number;
    overloaded: boolean;
    heavy: boolean;
}

export interface EmuStatsWiredTopRoomRow {
    roomId: number;
    name: string;
    usagePercent: number;
    averageTickMs: number;
    peakTickMs: number;
    delayedEventsPending: number;
    activityPerSecond: number;
    heavy: boolean;
}

export interface EmuStatsDatabasePool {
    activeConnections: number;
    idleConnections: number;
    totalConnections: number;
    waitingThreads: number;
    maxConnections: number;
}

export interface EmuStatsScheduler {
    queuedTasks: number;
    activeThreads: number;
    poolSize: number;
    completedTasks: number;
    running: boolean;
}

export interface EmuStatsNetwork {
    incomingPacketsPerSecond: number;
    outgoingPacketsPerSecond: number;
    incomingKilobytesPerSecond: number;
    outgoingKilobytesPerSecond: number;
    totalIncomingPackets: number;
    totalOutgoingPackets: number;
}

export interface EmuStatsGarbageCollector {
    totalCollections: number;
    totalCollectionTimeMs: number;
    collectionsSinceLastSample: number;
    lastObservedPauseMs: number;
    sampledAtEpochMs: number;
}

export interface EmuStatsSnapshot {
    overview: EmuStatsOverview;
    memoryHistory: EmuStatsMemoryPoint[];
    users: EmuStatsUserRow[];
    rooms: EmuStatsRoomRow[];
    wired: EmuStatsWiredRow[];
    wiredTopRooms: EmuStatsWiredTopRoomRow[];
    databasePool: EmuStatsDatabasePool;
    scheduler: EmuStatsScheduler;
    network: EmuStatsNetwork;
    garbageCollector: EmuStatsGarbageCollector;
}

const REPLY_TIMEOUT_MS = 5000;
const MEMORY_ATTENTION_PERCENT = 90;

let cacheValue: EmuStatsSnapshot = null;
let pending: Promise<EmuStatsSnapshot> = null;

const percent = (value: number, total: number): number => (total > 0 ? Math.round((value * 1000) / total) / 10 : 0);

/* Arcturus times neither wired stacks nor room cycles and counts no packets:
   those fields stay 0, everything else is what the plugin measured. */
export const toEmuStatsSnapshot = (data: EmuStatsData): EmuStatsSnapshot => {
    const cap = Math.max(1, data.wiredCapPerSecond);
    const sampledAt = data.serverTimeSeconds * 1000;
    const memoryUsagePercent = percent(data.memoryUsedMb, data.memoryMaxMb);
    const heavyWiredRooms = data.wired.filter((room) => room.heavy).length;
    const needsAttention = memoryUsagePercent >= MEMORY_ATTENTION_PERCENT || data.poolWaiting > 0 || !data.schedulerRunning || heavyWiredRooms > 0;

    return {
        overview: {
            uptimeSeconds: data.uptimeSeconds,
            lastRefreshEpochMs: sampledAt,
            guiStatus: needsAttention ? EMU_STATS_ATTENTION : EMU_STATS_HEALTHY,
            memoryUsedMb: data.memoryUsedMb,
            memoryMaxMb: data.memoryMaxMb,
            memoryAllocatedMb: data.memoryAllocatedMb,
            memoryUsagePercent,
            cpuLoadPercent: data.cpuLoadPermille / 10,
            activeOsThreads: data.threads,
            connectedPlayers: data.players,
            loadedRooms: data.loadedRooms,
            wiredTickables: 0,
            peakPlayers: data.peakPlayers,
            activeWebSocketSessions: data.sessions,
            peakWebSocketSessions: data.peakSessions,
            averageRoomCycleMs: 0,
            worstRoomCycleMs: 0,
            worstRoomCycleRoomId: 0,
            worstRoomCycleRoomName: '-',
            delayedEventsPending: 0,
            overloadedWiredRooms: data.wired.filter((room) => room.stacksPerSecond >= cap).length,
            heavyWiredRooms,
            wiredActivityPerSecond: data.wired.reduce((total, room) => total + room.stacksPerSecond, 0)
        },
        memoryHistory: data.memoryHistory.map((point) => ({
            timestamp: point.timestampSeconds * 1000,
            usedMb: point.usedMb,
            maxMb: point.maxMb,
            usagePercent: percent(point.usedMb, point.maxMb)
        })),
        users: data.users,
        rooms: data.rooms.map((room) => ({ ...room, tickables: 0, cpuMs: 0, estimatedRamKb: 0, thread: '-' })),
        wired: data.wired.map((room) => ({
            roomId: room.roomId,
            averageTickMs: 0,
            peakTickMs: 0,
            usagePercent: Math.round(percent(room.stacksPerSecond, cap)),
            delayedEventsPending: 0,
            overloaded: room.stacksPerSecond >= cap,
            heavy: room.heavy
        })),
        wiredTopRooms: data.wired.map((room) => ({
            roomId: room.roomId,
            name: room.name,
            usagePercent: Math.round(percent(room.stacksPerSecond, cap)),
            averageTickMs: 0,
            peakTickMs: 0,
            delayedEventsPending: 0,
            activityPerSecond: room.stacksPerSecond,
            heavy: room.heavy
        })),
        databasePool: {
            activeConnections: data.poolActive,
            idleConnections: data.poolIdle,
            totalConnections: data.poolTotal,
            waitingThreads: data.poolWaiting,
            maxConnections: data.poolMax
        },
        scheduler: {
            queuedTasks: data.schedulerQueued,
            activeThreads: data.schedulerActive,
            poolSize: data.schedulerPoolSize,
            completedTasks: data.schedulerCompleted,
            running: data.schedulerRunning
        },
        network: {
            incomingPacketsPerSecond: 0,
            outgoingPacketsPerSecond: 0,
            incomingKilobytesPerSecond: 0,
            outgoingKilobytesPerSecond: 0,
            totalIncomingPackets: 0,
            totalOutgoingPackets: 0
        },
        garbageCollector: {
            totalCollections: data.gcCollections,
            totalCollectionTimeMs: data.gcTimeMs,
            collectionsSinceLastSample: data.gcCollectionsSinceLastSample,
            lastObservedPauseMs: data.gcTimeSinceLastSampleMs,
            sampledAtEpochMs: sampledAt
        }
    };
};

const request = async (): Promise<EmuStatsSnapshot> => {
    let data: EmuStatsData = null;

    try {
        data = await awaitNitroResponse<EmuStatsEvent, EmuStatsData>({
            request: () => new EmuStatsRequestComposer(),
            parser: EmuStatsEvent,
            select: (event) => event.getParser().data,
            timeoutMs: REPLY_TIMEOUT_MS
        });
    } catch {
        throw new Error(localizeWithFallback('emustats.senza_risposta', "L'emulatore non ha risposto alla richiesta delle statistiche."));
    }

    if (!data) throw new Error(localizeWithFallback('emustats.non_autorizzato', 'Non hai i permessi per vedere le statistiche.'));

    cacheValue = toEmuStatsSnapshot(data);

    return cacheValue;
};

/* Served by the Olympus plugin over the game socket (header 9470): the window polls,
   so a request still waiting for its reply is shared instead of doubled. */
export const fetchEmuStats = async (force = false): Promise<EmuStatsSnapshot> => {
    if (!force && cacheValue) return cacheValue;
    if (pending) return pending;

    pending = request();

    try {
        return await pending;
    } finally {
        pending = null;
    }
};

export const getCachedEmuStats = (): EmuStatsSnapshot => {
    return cacheValue;
};
