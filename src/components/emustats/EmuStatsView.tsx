import { AddLinkEventTracker, GetSessionDataManager, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { CSSProperties, FC, MouseEvent as ReactMouseEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import {
    EMU_STATS_ATTENTION,
    EmuStatsMemoryPoint,
    EmuStatsRoomRow,
    EmuStatsSnapshot,
    EmuStatsUserRow,
    EmuStatsWiredRow,
    EmuStatsWiredTopRoomRow,
    fetchEmuStats,
    getCachedEmuStats,
    localizeWithFallback
} from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';

const t = (key: string, fallback: string) => localizeWithFallback(key, fallback);

type EmuStatsSection = 'overview' | 'system' | 'wiredInsights' | 'users' | 'rooms' | 'wired';

const REFRESH_INTERVAL_MS = 2_500;

const statusLabel = (status: string): string =>
    status === EMU_STATS_ATTENTION ? t('emustats.stato_attenzione', 'Da controllare') : t('emustats.stato_regolare', 'Regolare');

const formatDateTime = (value: number): string => {
    if (!value) return '-';

    return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date(value));
};

const formatUptime = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = Math.floor(totalSeconds % 60);

    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
};

const formatCpu = (value: number): string => `${value.toFixed(1)}%`;
const formatMemory = (used: number, max: number): string => `${used} MB / ${max} MB`;
const formatCompactNumber = (value: number): string => new Intl.NumberFormat().format(value);
const formatThroughput = (value: number, suffix: string): string => `${value.toFixed(1)} ${suffix}`;
const formatMs = (value: number): string => `${value.toFixed(2)} ms`;
const formatBoolean = (value: boolean): string => (value ? 'Sì' : 'No');
const formatRoomLabel = (roomId: number, roomName: string): string => (roomId ? (roomName?.length ? `${roomName} (#${roomId})` : `#${roomId}`) : '-');

const MemoryChart: FC<{ history: EmuStatsMemoryPoint[] }> = ({ history }) => {
    const [hoveredIndex, setHoveredIndex] = useState<number>(-1);

    const chart = useMemo(() => {
        if (!history?.length) {
            return {
                linePoints: '',
                areaPoints: '',
                peak: 0,
                latest: 0,
                plotPoints: [],
                gridValues: [0, 0, 0, 0]
            };
        }

        const width = 100;
        const height = 100;
        const maxMb = Math.max(...history.map((point) => point.maxMb || 1), 1);
        const lastIndex = Math.max(history.length - 1, 1);

        const plotPoints = history.map((point, index) => {
            const x = (index / lastIndex) * width;
            const y = height - (point.usedMb / maxMb) * (height - 8) - 4;

            return {
                x,
                y,
                usedMb: point.usedMb,
                usagePercent: point.usagePercent,
                timestamp: point.timestamp
            };
        });

        const points = plotPoints.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`);
        const latest = history[history.length - 1]?.usedMb || 0;
        const peak = Math.max(...history.map((point) => point.usedMb), 0);
        const gridValues = [1, 0.75, 0.5, 0.25].map((value) => Math.round(maxMb * value));

        return {
            linePoints: points.join(' '),
            areaPoints: `0,100 ${points.join(' ')} 100,100`,
            peak,
            latest,
            plotPoints,
            gridValues
        };
    }, [history]);

    const hoveredPoint = hoveredIndex >= 0 ? chart.plotPoints[hoveredIndex] : null;

    const onMouseMove = (event: ReactMouseEvent<SVGSVGElement>) => {
        if (!chart.plotPoints.length) return;

        const bounds = event.currentTarget.getBoundingClientRect();
        const relativeX = Math.min(Math.max(event.clientX - bounds.left, 0), bounds.width);
        const ratio = bounds.width > 0 ? relativeX / bounds.width : 0;
        const nextIndex = Math.min(chart.plotPoints.length - 1, Math.max(0, Math.round(ratio * (chart.plotPoints.length - 1))));

        setHoveredIndex(nextIndex);
    };

    return (
        <div className="nitro-emustats__chart-card">
            <div className="nitro-emustats__section-header">
                <div>
                    <h3>{t('emustats.memoria_in_tempo_reale', 'Memoria in tempo reale')}</h3>
                    <p>{t('emustats.storico_recente_del_processo_dell', "Storico recente del processo dell'emulatore.")}</p>
                </div>
                <div className="nitro-emustats__chart-meta">
                    <span>{localizeWithFallback('emustats.picco_mb', 'Picco %peak% MB', ['peak'], [String(chart.peak)])}</span>
                    <strong>{chart.latest} MB</strong>
                </div>
            </div>
            <div className="nitro-emustats__chart-shell">
                <div className="nitro-emustats__chart-axis">
                    {chart.gridValues.map((value, index) => (
                        <span key={`${value}-${index}`}>{value} MB</span>
                    ))}
                    <span>0 MB</span>
                </div>
                <div className="nitro-emustats__chart-canvas">
                    <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="nitro-emustats__chart"
                        onMouseLeave={() => setHoveredIndex(-1)}
                        onMouseMove={onMouseMove}
                    >
                        <defs>
                            <linearGradient id="emuStatsArea" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor="rgba(99,102,241,0.45)" />
                                <stop offset="100%" stopColor="rgba(99,102,241,0.02)" />
                            </linearGradient>
                        </defs>
                        <line x1="0" y1="20" x2="100" y2="20" className="nitro-emustats__chart-grid" />
                        <line x1="0" y1="40" x2="100" y2="40" className="nitro-emustats__chart-grid" />
                        <line x1="0" y1="60" x2="100" y2="60" className="nitro-emustats__chart-grid" />
                        <line x1="0" y1="80" x2="100" y2="80" className="nitro-emustats__chart-grid" />
                        {!!chart.areaPoints.length && <polygon points={chart.areaPoints} fill="url(#emuStatsArea)" />}
                        {!!chart.linePoints.length && <polyline points={chart.linePoints} className="nitro-emustats__chart-line" />}
                        {hoveredPoint && (
                            <>
                                <line x1={hoveredPoint.x} y1="0" x2={hoveredPoint.x} y2="100" className="nitro-emustats__chart-hover-line" />
                                <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="1.8" className="nitro-emustats__chart-hover-point" />
                            </>
                        )}
                    </svg>
                    {hoveredPoint && (
                        <div
                            className="nitro-emustats__chart-tooltip"
                            style={{
                                left: `${Math.min(88, Math.max(6, hoveredPoint.x))}%`,
                                top: `${Math.min(72, Math.max(6, hoveredPoint.y - 10))}%`
                            }}
                        >
                            <strong>{hoveredPoint.usedMb} MB</strong>
                            <span>{hoveredPoint.usagePercent.toFixed(1)}%</span>
                            <small>{formatDateTime(hoveredPoint.timestamp)}</small>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const StatsTable = <TRow extends object>({
    columns,
    rows,
    rowKey
}: {
    columns: { key: keyof TRow; label: string; className?: string; render?: (row: TRow) => ReactNode }[];
    rows: TRow[];
    rowKey: (row: TRow, index: number) => string;
}) => {
    return (
        <div className="nitro-emustats__table-shell">
            <table className="nitro-emustats__table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={String(column.key)} className={column.className}>
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <tr>
                            <td colSpan={columns.length} className="nitro-emustats__table-empty">
                                {t('emustats.nessun_dato_al_momento', 'Nessun dato al momento.')}
                            </td>
                        </tr>
                    )}
                    {rows.map((row, index) => (
                        <tr key={rowKey(row, index)}>
                            {columns.map((column) => (
                                <td key={String(column.key)} className={column.className}>
                                    {column.render ? column.render(row) : (row[column.key] as ReactNode)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

const DetailPanel: FC<{ title: string; description?: string; children: ReactNode }> = ({ title, description = '', children }) => {
    return (
        <div className="nitro-emustats__detail-panel">
            <div className="nitro-emustats__detail-panel-header">
                <h3>{title}</h3>
                {!!description.length && <p>{description}</p>}
            </div>
            {children}
        </div>
    );
};

const KeyValueGrid: FC<{ items: { label: string; value: string; tone?: 'default' | 'good' | 'warn' }[]; columns?: 1 | 2 }> = ({ items, columns = 2 }) => {
    return (
        <div className={`nitro-emustats__kv-grid is-${columns}col`}>
            {items.map((item) => (
                <div key={item.label} className="nitro-emustats__kv-item">
                    <span>{item.label}</span>
                    <strong data-tone={item.tone || 'default'}>{item.value}</strong>
                </div>
            ))}
        </div>
    );
};

const SystemSection: FC<{ snapshot: EmuStatsSnapshot }> = ({ snapshot }) => {
    const { databasePool, garbageCollector, network, overview, scheduler } = snapshot;

    return (
        <div className="nitro-emustats__detail-layout">
            <DetailPanel title={t('emustats.pool_database', 'Pool database')} description={t('emustats.pressione_attuale_del_pool_hikari', 'Pressione attuale del pool Hikari e connessioni disponibili.')}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.attive', 'Attive'), value: formatCompactNumber(databasePool.activeConnections) },
                        { label: t('emustats.inattive', 'Inattive'), value: formatCompactNumber(databasePool.idleConnections) },
                        { label: t('emustats.totali', 'Totali'), value: formatCompactNumber(databasePool.totalConnections) },
                        { label: t('emustats.massimo', 'Massimo'), value: formatCompactNumber(databasePool.maxConnections) },
                        {
                            label: t('emustats.thread_in_attesa', 'Thread in attesa'),
                            value: formatCompactNumber(databasePool.waitingThreads),
                            tone: databasePool.waitingThreads > 0 ? 'warn' : 'good'
                        }
                    ]}
                />
            </DetailPanel>
            <DetailPanel title={t('emustats.traffico_di_rete', 'Traffico di rete')} description={t('emustats.velocita_in_tempo_reale_dei', 'Velocità in tempo reale dei pacchetti in entrata e in uscita.')}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.pacchetti_in_entrata_s', 'Pacchetti in entrata/s'), value: formatThroughput(network.incomingPacketsPerSecond, 'pkt') },
                        { label: t('emustats.pacchetti_in_uscita_s', 'Pacchetti in uscita/s'), value: formatThroughput(network.outgoingPacketsPerSecond, 'pkt') },
                        { label: t('emustats.kb_in_entrata_s', 'KB in entrata/s'), value: formatThroughput(network.incomingKilobytesPerSecond, 'KB') },
                        { label: t('emustats.kb_in_uscita_s', 'KB in uscita/s'), value: formatThroughput(network.outgoingKilobytesPerSecond, 'KB') },
                        { label: t('emustats.totale_in_entrata', 'Totale in entrata'), value: formatCompactNumber(network.totalIncomingPackets) },
                        { label: t('emustats.totale_in_uscita', 'Totale in uscita'), value: formatCompactNumber(network.totalOutgoingPackets) }
                    ]}
                />
            </DetailPanel>
            <DetailPanel title={t('emustats.scheduler', 'Scheduler')} description={t('emustats.carico_dell_executor_per_attivita', "Carico dell'executor per attività ritardate e servizi interni.")}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.attivita_in_coda', 'Attività in coda'), value: formatCompactNumber(scheduler.queuedTasks), tone: scheduler.queuedTasks > 0 ? 'warn' : 'good' },
                        { label: t('emustats.thread_attivi', 'Thread attivi'), value: formatCompactNumber(scheduler.activeThreads) },
                        { label: t('emustats.dimensione_pool', 'Dimensione pool'), value: formatCompactNumber(scheduler.poolSize) },
                        { label: t('emustats.attivita_completate', 'Attività completate'), value: formatCompactNumber(scheduler.completedTasks) },
                        { label: t('emustats.in_esecuzione', 'In esecuzione'), value: formatBoolean(scheduler.running), tone: scheduler.running ? 'good' : 'warn' }
                    ]}
                />
            </DetailPanel>
            <DetailPanel title={t('emustats.garbage_collection', 'Garbage collection')} description={t('emustats.attivita_di_raccolta_della_jvm', "Attività di raccolta della JVM dall'avvio dell'emulatore.")}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.raccolte_totali', 'Raccolte totali'), value: formatCompactNumber(garbageCollector.totalCollections) },
                        { label: t('emustats.raccolte_nel_campione', 'Raccolte nel campione'), value: formatCompactNumber(garbageCollector.collectionsSinceLastSample) },
                        { label: t('emustats.tempo_totale_di_pausa', 'Tempo totale di pausa'), value: `${formatCompactNumber(garbageCollector.totalCollectionTimeMs)} ms` },
                        {
                            label: t('emustats.ultima_pausa_rilevata', 'Ultima pausa rilevata'),
                            value: `${formatCompactNumber(garbageCollector.lastObservedPauseMs)} ms`,
                            tone: garbageCollector.lastObservedPauseMs > 250 ? 'warn' : 'default'
                        },
                        { label: t('emustats.campionato_alle', 'Campionato alle'), value: formatDateTime(garbageCollector.sampledAtEpochMs) }
                    ]}
                />
            </DetailPanel>
            <DetailPanel title={t('emustats.ciclo_stanze', 'Ciclo stanze')} description={t('emustats.tempi_aggregati_del_ciclo_di', 'Tempi aggregati del ciclo di aggiornamento delle stanze attive.')}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.ciclo_medio', 'Ciclo medio'), value: formatMs(overview.averageRoomCycleMs) },
                        { label: t('emustats.ciclo_peggiore', 'Ciclo peggiore'), value: formatMs(overview.worstRoomCycleMs), tone: overview.worstRoomCycleMs > 20 ? 'warn' : 'default' },
                        { label: t('emustats.stanza_peggiore', 'Stanza peggiore'), value: formatRoomLabel(overview.worstRoomCycleRoomId, overview.worstRoomCycleRoomName) },
                        {
                            label: t('emustats.sessioni_websocket', 'Sessioni WebSocket'),
                            value: localizeWithFallback(
                                'emustats.sessioni_picco',
                                '%active% / %peak% picco',
                                ['active', 'peak'],
                                [formatCompactNumber(overview.activeWebSocketSessions), formatCompactNumber(overview.peakWebSocketSessions)]
                            )
                        }
                    ]}
                    columns={1}
                />
            </DetailPanel>
        </div>
    );
};

const WiredInsightsSection: FC<{ snapshot: EmuStatsSnapshot }> = ({ snapshot }) => {
    const { overview } = snapshot;

    return (
        <div className="nitro-emustats__detail-layout">
            <DetailPanel title={t('emustats.carico_wired', 'Carico Wired')} description={t('emustats.sintesi_in_tempo_reale_di', 'Sintesi in tempo reale di tick, azioni ritardate e stanze pesanti.')}>
                <KeyValueGrid
                    items={[
                        { label: t('emustats.tickables', 'Tickables'), value: formatCompactNumber(overview.wiredTickables) },
                        {
                            label: t('emustats.eventi_ritardati', 'Eventi ritardati'),
                            value: formatCompactNumber(overview.delayedEventsPending),
                            tone: overview.delayedEventsPending > 0 ? 'warn' : 'good'
                        },
                        { label: t('emustats.stanze_pesanti', 'Stanze pesanti'), value: formatCompactNumber(overview.heavyWiredRooms), tone: overview.heavyWiredRooms > 0 ? 'warn' : 'good' },
                        {
                            label: t('emustats.stanze_sovraccariche', 'Stanze sovraccariche'),
                            value: formatCompactNumber(overview.overloadedWiredRooms),
                            tone: overview.overloadedWiredRooms > 0 ? 'warn' : 'good'
                        },
                        { label: t('emustats.attivita_al_secondo', 'Attività al secondo'), value: formatThroughput(overview.wiredActivityPerSecond, 'ops') }
                    ]}
                />
            </DetailPanel>
            <DetailPanel title={t('emustats.stanze_wired_principali', 'Stanze Wired principali')} description={t('emustats.stanze_con_l_uso_piu', "Stanze con l'uso più alto nella finestra di diagnostica corrente.")}>
                <StatsTable<EmuStatsWiredTopRoomRow>
                    columns={[
                        { key: 'roomId', label: t('emustats.stanza', 'Stanza'), className: 'is-xs' },
                        { key: 'name', label: t('emustats.nome', 'Nome') },
                        { key: 'usagePercent', label: t('emustats.uso', 'Uso'), className: 'is-xs', render: (row) => `${row.usagePercent}%` },
                        { key: 'averageTickMs', label: t('emustats.tick_medio', 'Tick medio'), className: 'is-sm', render: (row) => `${row.averageTickMs} ms` },
                        { key: 'peakTickMs', label: t('emustats.tick_picco', 'Tick picco'), className: 'is-sm', render: (row) => `${row.peakTickMs} ms` },
                        { key: 'delayedEventsPending', label: t('emustats.ritardati', 'Ritardati'), className: 'is-xs' },
                        { key: 'activityPerSecond', label: 'Op/s', className: 'is-sm', render: (row) => row.activityPerSecond.toFixed(1) },
                        { key: 'heavy', label: t('emustats.pesante', 'Pesante'), className: 'is-sm', render: (row) => formatBoolean(row.heavy) }
                    ]}
                    rowKey={(row) => `wired-top-${row.roomId}`}
                    rows={snapshot.wiredTopRooms}
                />
            </DetailPanel>
        </div>
    );
};

const MetricCard: FC<{ title: string; value: string; subtitle?: string; accent?: string }> = ({ title, value, subtitle = '', accent }) => {
    return (
        <div className="nitro-emustats__metric-card" style={accent ? ({ '--emustats-accent': accent } as CSSProperties) : undefined}>
            <span>{title}</span>
            <strong>{value}</strong>
            {!!subtitle.length && <small>{subtitle}</small>}
        </div>
    );
};

export const EmuStatsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string>(null);
    const [section, setSection] = useState<EmuStatsSection>('overview');
    const [version, setVersion] = useState(0);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            eventUrlPrefix: 'emustats/',
            linkReceived: (url) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((value) => !value);
                        return;
                    case 'refresh':
                        setVersion((value) => value + 1);
                        return;
                }
            }
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible) return;

        let cancelled = false;

        const load = async (force = false) => {
            try {
                setIsLoading(true);
                const payload = await fetchEmuStats(force);

                if (cancelled) return;

                if (payload) setError(null);
            } catch (err) {
                if (cancelled) return;

                setError(String((err as Error)?.message || err));
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        };

        void load(version > 0);

        const interval = window.setInterval(() => void load(true), REFRESH_INTERVAL_MS);

        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [isVisible, version]);

    const snapshot = getCachedEmuStats();
    const overview = snapshot?.overview;
    const session = GetSessionDataManager();

    const navItems: { key: EmuStatsSection; label: string; count?: number }[] = [
        { key: 'overview', label: t('emustats.panoramica', 'Panoramica') },
        { key: 'system', label: t('emustats.stato_sistema', 'Stato sistema') },
        { key: 'wiredInsights', label: t('emustats.analisi_wired', 'Analisi Wired'), count: snapshot?.wiredTopRooms?.length || 0 },
        { key: 'wired', label: t('emustats.diagnostica_wired', 'Diagnostica Wired'), count: snapshot?.wired?.length || 0 },
        { key: 'users', label: t('emustats.utenti_online', 'Utenti online'), count: snapshot?.users?.length || 0 },
        { key: 'rooms', label: t('emustats.stanze_attive', 'Stanze attive'), count: snapshot?.rooms?.length || 0 }
    ];

    const content = useMemo(() => {
        if (!snapshot || !overview) return null;

        switch (section) {
            case 'system':
                return <SystemSection snapshot={snapshot} />;
            case 'wiredInsights':
                return <WiredInsightsSection snapshot={snapshot} />;
            case 'users':
                return (
                    <StatsTable<EmuStatsUserRow>
                        columns={[
                            { key: 'id', label: 'ID', className: 'is-xs' },
                            { key: 'username', label: t('emustats.nome_utente', 'Nome utente') },
                            { key: 'rank', label: t('emustats.rango', 'Rango') },
                            { key: 'credits', label: t('emustats.crediti', 'Crediti'), className: 'is-sm' },
                            { key: 'roomId', label: t('emustats.id_stanza', 'ID stanza'), className: 'is-sm' }
                        ]}
                        rowKey={(row) => `user-${row.id}`}
                        rows={snapshot.users}
                    />
                );
            case 'rooms':
                return (
                    <StatsTable<EmuStatsRoomRow>
                        columns={[
                            { key: 'roomId', label: t('emustats.stanza', 'Stanza'), className: 'is-xs' },
                            { key: 'name', label: t('emustats.nome', 'Nome') },
                            { key: 'players', label: t('emustats.giocatori', 'Giocatori'), className: 'is-xs' },
                            { key: 'items', label: t('emustats.oggetti', 'Oggetti'), className: 'is-xs' },
                            { key: 'tickables', label: t('emustats.tickables', 'Tickables'), className: 'is-xs' },
                            { key: 'cpuMs', label: t('emustats.cpu_ms', 'CPU (ms)'), className: 'is-sm', render: (row) => row.cpuMs.toFixed(2) },
                            { key: 'estimatedRamKb', label: t('emustats.ram_kb', 'RAM (KB)'), className: 'is-sm' },
                            { key: 'thread', label: t('emustats.thread', 'Thread'), className: 'is-md' }
                        ]}
                        rowKey={(row) => `room-${row.roomId}`}
                        rows={snapshot.rooms}
                    />
                );
            case 'wired':
                return (
                    <StatsTable<EmuStatsWiredRow>
                        columns={[
                            { key: 'roomId', label: t('emustats.stanza', 'Stanza'), className: 'is-xs' },
                            { key: 'averageTickMs', label: t('emustats.tick_medio', 'Tick medio'), className: 'is-sm', render: (row) => `${row.averageTickMs} ms` },
                            { key: 'peakTickMs', label: t('emustats.tick_picco', 'Tick picco'), className: 'is-sm', render: (row) => `${row.peakTickMs} ms` },
                            { key: 'usagePercent', label: t('emustats.uso', 'Uso'), className: 'is-xs', render: (row) => `${row.usagePercent}%` },
                            { key: 'delayedEventsPending', label: t('emustats.ritardati', 'Ritardati'), className: 'is-xs' },
                            { key: 'overloaded', label: t('emustats.sovraccarica', 'Sovraccarica'), className: 'is-sm', render: (row) => formatBoolean(row.overloaded) },
                            { key: 'heavy', label: t('emustats.pesante', 'Pesante'), className: 'is-sm', render: (row) => formatBoolean(row.heavy) }
                        ]}
                        rowKey={(row) => `wired-${row.roomId}`}
                        rows={snapshot.wired}
                    />
                );
            case 'overview':
            default:
                return (
                    <div className="nitro-emustats__overview">
                        <div className="nitro-emustats__overview-cards">
                            <MetricCard title={t('emustats.tempo_di_attivita', 'Tempo di attività')} accent="var(--ui-primary)" value={formatUptime(overview.uptimeSeconds)} />
                            <MetricCard title={t('emustats.ultimo_aggiornamento', 'Ultimo aggiornamento')} accent="var(--ui-success)" value={formatDateTime(overview.lastRefreshEpochMs)} />
                            <MetricCard title={t('emustats.stato_gui', 'Stato GUI')} accent="var(--ui-accent-strong)" value={statusLabel(overview.guiStatus)} />
                            <MetricCard
                                title={t('emustats.memoria', 'Memoria')}
                                value={formatMemory(overview.memoryUsedMb, overview.memoryMaxMb)}
                                subtitle={localizeWithFallback('emustats.mb_allocati', '%mb% MB allocati', ['mb'], [String(overview.memoryAllocatedMb)])}
                            />
                            <MetricCard title={t('emustats.carico_cpu', 'Carico CPU')} value={formatCpu(overview.cpuLoadPercent)} />
                            <MetricCard title={t('emustats.thread_di_sistema_attivi', 'Thread di sistema attivi')} value={String(overview.activeOsThreads)} />
                            <MetricCard title={t('emustats.giocatori_connessi', 'Giocatori connessi')} value={String(overview.connectedPlayers)} />
                            <MetricCard title={t('emustats.picco_giocatori', 'Picco giocatori')} value={String(overview.peakPlayers)} />
                            <MetricCard title={t('emustats.stanze_caricate', 'Stanze caricate')} value={String(overview.loadedRooms)} />
                            <MetricCard title={t('emustats.tickable_wired', 'Tickable Wired')} value={String(overview.wiredTickables)} />
                            <MetricCard
                                title={t('emustats.sessioni_ws', 'Sessioni WS')}
                                value={`${overview.activeWebSocketSessions} / ${overview.peakWebSocketSessions}`}
                                subtitle={t('emustats.attuali_picco', 'attuali / picco')}
                            />
                            <MetricCard title={t('emustats.ciclo_medio_stanze', 'Ciclo medio stanze')} value={formatMs(overview.averageRoomCycleMs)} />
                        </div>
                        <MemoryChart history={snapshot.memoryHistory} />
                    </div>
                );
        }
    }, [overview, section, snapshot]);

    if (!isVisible) return null;

    return (
        <NitroCardView className="nitro-emustats-window ui-flat w-[980px] h-[640px]" isResizable={false} theme="primary-slim" uniqueKey="emu-stats">
            <NitroCardHeaderView headerText={t('emustats.statistiche_emulatore', 'Statistiche emulatore')} onCloseClick={() => setIsVisible(false)} />
            <NitroCardContentView classNames={['nitro-emustats-window__content']}>
                <div className="nitro-emustats">
                    <aside className="nitro-emustats__sidebar">
                        <div className="nitro-emustats__sidebar-brand">
                            <h2>Arcturus</h2>
                            <p>{session?.userName || 'Operatore'}</p>
                        </div>
                        <nav className="nitro-emustats__nav">
                            {navItems.map((item) => (
                                <button
                                    key={item.key}
                                    className={`nitro-emustats__nav-button ${section === item.key ? 'is-active' : ''}`}
                                    onClick={() => setSection(item.key)}
                                    type="button"
                                >
                                    <span>{item.label}</span>
                                    {typeof item.count === 'number' && <strong>{item.count}</strong>}
                                </button>
                            ))}
                        </nav>
                        <div className="nitro-emustats__sidebar-footer">
                            <button className="ui-pill ui-pill--accent ui-pill--wide" onClick={() => setVersion((value) => value + 1)} type="button">
                                {t('emustats.aggiorna_ora', 'Aggiorna ora')}
                            </button>
                            <p>{localizeWithFallback('emustats.aggiornamento_automatico', 'Aggiornamento automatico ogni %seconds% s', ['seconds'], [String(REFRESH_INTERVAL_MS / 1000)])}</p>
                        </div>
                    </aside>
                    <section className="nitro-emustats__main">
                        <div className="nitro-emustats__header">
                            <div>
                                <h1>{navItems.find((item) => item.key === section)?.label || 'Panoramica'}</h1>
                                <p>{t('emustats.vista_in_tempo_reale_su', "Vista in tempo reale su salute, attività e prestazioni Wired dell'emulatore.")}</p>
                            </div>
                            {overview && (
                                <div className="nitro-emustats__status-pill" data-status={overview.guiStatus}>
                                    {statusLabel(overview.guiStatus)}
                                </div>
                            )}
                        </div>
                        {error && <div className="ui-alert ui-alert--error">{error}</div>}
                        {isLoading && !snapshot && <div className="nitro-emustats__empty">{t('emustats.caricamento_statistiche', 'Caricamento statistiche…')}</div>}
                        {!isLoading && !snapshot && !error && <div className="nitro-emustats__empty">{t('emustats.nessuna_statistica_disponibile_al_momento', 'Nessuna statistica disponibile al momento.')}</div>}
                        {snapshot && (
                            <div className="nitro-emustats__body" style={{ '--emustats-section': `"${section}"` } as CSSProperties}>
                                {content}
                            </div>
                        )}
                    </section>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
