import {
    BattlePassAdminParser,
    IBattlePassAdminSeason,
    IBattlePassSeasonEdit,
    IBattlePassTaskEdit,
    IBattlePassTierEdit,
    RequestBattlePassAdminComposer,
    SaveBattlePassSeasonComposer,
    SaveBattlePassTasksComposer,
    SaveBattlePassTiersComposer
} from '@olympus/renderer';
import { FC, useEffect, useRef, useState } from 'react';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { localizeWithFallback, SendMessageComposer } from '../../api';
import { formatBattlePassNumber } from './BattlePassTasksView';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';

export interface BattlePassAdminData {
    result: number;
    seasons: IBattlePassAdminSeason[];
}

export interface BattlePassEditorViewProps {
    admin: BattlePassAdminData | null;
    onClose: () => void;
}

type EditorTab = 'season' | 'rewards' | 'tasks';

interface TextRow {
    key: string;
    fallback: string;
    parameters?: string[];
    replacements?: string[];
}

interface Notice extends TextRow {
    kind: 'success' | 'error';
}

interface SeasonDraft {
    name: string;
    description: string;
    startsAt: string;
    endsAt: string;
}

interface TierRow extends IBattlePassTierEdit {
    key: number;
}

interface LevelRow {
    key: number;
    goal: number;
    points: number;
}

interface TaskRow extends Omit<IBattlePassTaskEdit, 'levels'> {
    key: number;
    levels: LevelRow[];
}

// Same limits as BattlePassEdits in the plugin, which rejects a save that breaks them.
const MAX_TIERS = 200;
const MAX_TASKS = 40;
const MAX_TASK_LEVELS = 10;
const MAX_NUMBER = 1_000_000;
const MAX_FURNI_AMOUNT = 50;
const NAME_LENGTH = 64;
const TEXT_LENGTH = 255;
const NEW_SEASON_DAYS = 30;

const TABS: ({ id: EditorTab } & TextRow)[] = [
    { id: 'season', key: 'battlepass.editor.tab.season', fallback: 'Stagione' },
    { id: 'rewards', key: 'battlepass.editor.tab.rewards', fallback: 'Premi' },
    { id: 'tasks', key: 'battlepass.editor.tab.tasks', fallback: 'Compiti' }
];

const REWARD_TYPES: ({ value: string } & TextRow)[] = [
    { key: 'battlepass.editor.reward.type.credits', fallback: 'Crediti', value: 'credits' },
    { key: 'battlepass.editor.reward.type.pixels', fallback: 'Duckets', value: 'pixels' },
    { key: 'battlepass.editor.reward.type.points', fallback: 'Altra valuta', value: 'points' },
    { key: 'battlepass.editor.reward.type.badge', fallback: 'Badge', value: 'badge' },
    { key: 'battlepass.editor.reward.type.furni', fallback: 'Furni', value: 'furni' }
];

const GOAL: TextRow = { key: 'battlepass.editor.task.goal', fallback: 'Obiettivo' };

// The goal is a plain count, except for the types that measure days or minutes.
const TASK_TYPES: ({ value: string; goal?: TextRow } & TextRow)[] = [
    { key: 'battlepass.editor.task.type.visit_rooms', fallback: 'Visitare stanze', value: 'visit_rooms' },
    { key: 'battlepass.editor.task.type.chat', fallback: 'Scrivere in chat', value: 'chat' },
    { key: 'battlepass.editor.task.type.dance', fallback: 'Ballare', value: 'dance' },
    { key: 'battlepass.editor.task.type.wave', fallback: 'Salutare', value: 'wave' },
    { key: 'battlepass.editor.task.type.respect', fallback: 'Dare rispetto', value: 'respect' },
    { key: 'battlepass.editor.task.type.purchase', fallback: 'Comprare dal catalogo', value: 'purchase' },
    {
        key: 'battlepass.editor.task.type.login_days',
        fallback: 'Accedere in giorni diversi',
        value: 'login_days',
        goal: { key: 'battlepass.editor.task.goal.days', fallback: 'Giorni' }
    },
    {
        key: 'battlepass.editor.task.type.online_time',
        fallback: 'Restare online',
        value: 'online_time',
        goal: { key: 'battlepass.editor.task.goal.minutes', fallback: 'Minuti' }
    },
    { key: 'battlepass.editor.task.type.add_friend', fallback: 'Accettare amicizie', value: 'add_friend' },
    { key: 'battlepass.editor.task.type.trade', fallback: 'Scambiare furni', value: 'trade' },
    { key: 'battlepass.editor.task.type.photo', fallback: 'Comprare foto', value: 'photo' },
    { key: 'battlepass.editor.task.type.vote_room', fallback: 'Votare stanze', value: 'vote_room' },
    { key: 'battlepass.editor.task.type.achievement', fallback: 'Raggiungere traguardi', value: 'achievement' }
];

const goalLabel = (type: string): string => label(TASK_TYPES.find((entry) => entry.value === type)?.goal ?? GOAL);

const SEASON_PLANNED: TextRow = { key: 'battlepass.editor.season.planned', fallback: 'in programma' };
const SEASON_RUNNING: TextRow = { key: 'battlepass.editor.season.running', fallback: 'in corso' };
const SEASON_ENDED: TextRow = { key: 'battlepass.editor.season.ended', fallback: 'conclusa' };

const SAVED: Notice = { kind: 'success', key: 'battlepass.editor.result.saved', fallback: 'Modifiche salvate.' };
const REJECTED: Notice = {
    kind: 'error',
    key: 'battlepass.editor.result.rejected',
    fallback: 'Il server ha rifiutato il salvataggio: nessuna modifica applicata. Controlla i dati e riprova.'
};

const TOO_BIG: TextRow = {
    key: 'battlepass.editor.problem.max',
    fallback: 'XP, quantità, obiettivi e punti non possono superare %max%.',
    parameters: ['max'],
    replacements: [formatBattlePassNumber(MAX_NUMBER)]
};

const TOO_MANY_FURNI: TextRow = {
    key: 'battlepass.editor.problem.furni_amount',
    fallback: 'Un premio furni può dare al massimo %max% copie.',
    parameters: ['max'],
    replacements: [String(MAX_FURNI_AMOUNT)]
};

const label = (row: TextRow): string => localizeWithFallback(row.key, row.fallback, row.parameters, row.replacements);

const pad = (value: number): string => String(value).padStart(2, '0');

// Seconds since the epoch <-> the local time string of <input type="datetime-local">.
export const battlePassDateInput = (seconds: number): string => {
    if (seconds <= 0) return '';

    const date = new Date(seconds * 1000);

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const battlePassDateSeconds = (value: string): number => {
    const time = new Date(value).getTime();

    return Number.isFinite(time) ? Math.floor(time / 1000) : 0;
};

// The season to open on: the running one, else the first of the list, else a new one (0).
export const battlePassEditorSeason = (seasons: IBattlePassAdminSeason[], now: number = Date.now()): number => {
    const seconds = Math.floor(now / 1000);

    return (seasons.find((season) => season.startsAt <= seconds && season.endsAt > seconds) ?? seasons[0])?.id ?? 0;
};

// The checks below repeat the server's: it only answers "rejected", here the reason can be named.
export const battlePassSeasonProblem = (season: IBattlePassSeasonEdit): TextRow | null => {
    if (!season.name) return { key: 'battlepass.editor.problem.name', fallback: 'Dai un nome alla stagione.' };

    if (season.startsAt <= 0 || season.endsAt <= season.startsAt) {
        return { key: 'battlepass.editor.problem.dates', fallback: 'La fine della stagione deve venire dopo il suo inizio.' };
    }

    return null;
};

export const battlePassTiersProblem = (tiers: IBattlePassTierEdit[]): TextRow | null => {
    const slots = new Set<string>();

    for (const tier of tiers) {
        if (tier.level < 1) return { key: 'battlepass.editor.problem.level', fallback: 'Ogni premio deve stare su un livello da 1 in su.' };
        if (tier.xpRequired > MAX_NUMBER || tier.amount > MAX_NUMBER) return TOO_BIG;
        if (tier.rewardType === 'furni' && tier.amount > MAX_FURNI_AMOUNT) return TOO_MANY_FURNI;

        const named = tier.rewardType === 'badge' || tier.rewardType === 'furni';

        if (named && !tier.data.trim()) return { key: 'battlepass.editor.problem.code', fallback: 'Scrivi il codice del badge o il nome del furni.' };
        if (!named && tier.amount < 1) return { key: 'battlepass.editor.problem.amount', fallback: 'La quantità di ogni premio deve essere almeno 1.' };

        const slot = `${tier.level}/${tier.premium}`;

        if (slots.has(slot)) return { key: 'battlepass.editor.problem.slot', fallback: 'Due premi occupano lo stesso livello dello stesso binario.' };

        slots.add(slot);
    }

    return null;
};

export const battlePassTasksProblem = (tasks: IBattlePassTaskEdit[]): TextRow | null => {
    for (const task of tasks) {
        if (!task.title.trim()) return { key: 'battlepass.editor.problem.title', fallback: 'Ogni compito deve avere un titolo.' };

        const goals = task.levels.map((level) => level.goal);

        if (!goals.length || goals.some((goal) => goal < 1) || new Set(goals).size !== goals.length) {
            return { key: 'battlepass.editor.problem.goals', fallback: 'In ogni compito gli obiettivi devono essere almeno 1 e diversi tra loro.' };
        }

        if (task.levels.some((level) => level.goal > MAX_NUMBER || level.points > MAX_NUMBER)) return TOO_BIG;
    }

    return null;
};

const seasonStatus = (season: IBattlePassAdminSeason, seconds: number): TextRow =>
    seconds < season.startsAt ? SEASON_PLANNED : seconds >= season.endsAt ? SEASON_ENDED : SEASON_RUNNING;

const seasonDraft = (season: IBattlePassAdminSeason | undefined, seconds: number): SeasonDraft =>
    season
        ? { name: season.name, description: season.description, startsAt: battlePassDateInput(season.startsAt), endsAt: battlePassDateInput(season.endsAt) }
        : { name: '', description: '', startsAt: battlePassDateInput(seconds), endsAt: battlePassDateInput(seconds + NEW_SEASON_DAYS * 86400) };

const toInt = (value: string): number => Math.max(0, Math.floor(Number(value)) || 0);

interface NumberInputProps {
    label?: string;
    value: number;
    max?: number;
    disabled?: boolean;
    onChange: (value: number) => void;
}

const NumberInput: FC<NumberInputProps> = ({ label: name, value, max, disabled = false, onChange }) => (
    <input
        type="number"
        className="ui-input"
        min={0}
        max={max}
        aria-label={name}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(toInt(event.target.value))}
    />
);

interface RowsTabProps<Row> {
    rows: Row[];
    newKey: () => number;
    onChange: (rows: Row[]) => void;
    onSave: () => void;
}

const RemoveButton: FC<{ disabled?: boolean; onClick: () => void }> = ({ disabled = false, onClick }) => {
    const name = localizeWithFallback('battlepass.editor.remove', 'Elimina');

    return (
        <button type="button" className="battlepass-editor__remove" aria-label={name} title={name} disabled={disabled} onClick={onClick}>
            <FaTrash />
        </button>
    );
};

const RewardsTab: FC<RowsTabProps<TierRow>> = ({ rows, newKey, onChange, onSave }) => {
    const levelLabel = localizeWithFallback('battlepass.editor.reward.level', 'Livello');
    const trackLabel = localizeWithFallback('battlepass.editor.reward.track', 'Binario');
    const xpLabel = localizeWithFallback('battlepass.editor.reward.xp', 'XP richiesti');
    const typeLabel = localizeWithFallback('battlepass.editor.reward.type', 'Premio');
    const amountLabel = localizeWithFallback('battlepass.editor.reward.amount', 'Quantità');
    const detailLabel = localizeWithFallback('battlepass.editor.reward.detail', 'Dettaglio');
    const currencyLabel = localizeWithFallback('battlepass.editor.reward.currency', 'Tipo valuta');
    const badgeLabel = localizeWithFallback('battlepass.editor.reward.code.badge', 'Codice badge');
    const furniLabel = localizeWithFallback('battlepass.editor.reward.code.furni', 'Nome furni');

    const update = (key: number, patch: Partial<TierRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

    // A new reward continues the track: one level above the highest, at the same XP until edited.
    const add = () => {
        const last = rows.reduce<{ level: number; xpRequired: number }>((top, row) => (row.level > top.level ? row : top), { level: 0, xpRequired: 0 });

        onChange([
            ...rows,
            { key: newKey(), id: 0, level: last.level + 1, premium: false, xpRequired: last.xpRequired, rewardType: 'credits', amount: 100, pointsType: 0, data: '' }
        ]);
    };

    return (
        <>
            <div className="ui-pane battlepass-editor__list">
                <div className="battlepass-editor__tier battlepass-editor__tier--head" aria-hidden="true">
                    <span>{levelLabel}</span>
                    <span>{trackLabel}</span>
                    <span>{xpLabel}</span>
                    <span>{typeLabel}</span>
                    <span>{amountLabel}</span>
                    <span>{detailLabel}</span>
                    <span />
                </div>
                <div className="battlepass-editor__rows has-classic-scrollbar">
                    {rows.length === 0 && (
                        <div className="battlepass-empty">{localizeWithFallback('battlepass.editor.rewards.empty', 'Questa stagione non ha premi.')}</div>
                    )}
                    {rows.map((row) => {
                        const codeLabel = row.rewardType === 'badge' ? badgeLabel : furniLabel;

                        return (
                            <div key={row.key} className="battlepass-editor__tier" data-testid="battlepass-editor-tier">
                                <NumberInput label={levelLabel} value={row.level} onChange={(level) => update(row.key, { level })} />
                                <select
                                    className="ui-select"
                                    aria-label={trackLabel}
                                    value={row.premium ? 'premium' : 'free'}
                                    onChange={(event) => update(row.key, { premium: event.target.value === 'premium' })}
                                >
                                    <option value="free">{localizeWithFallback('battlepass.track.free', 'Gratis')}</option>
                                    <option value="premium">{localizeWithFallback('battlepass.track.premium', 'Premium')}</option>
                                </select>
                                <NumberInput label={xpLabel} value={row.xpRequired} max={MAX_NUMBER} onChange={(xpRequired) => update(row.key, { xpRequired })} />
                                <select
                                    className="ui-select"
                                    aria-label={typeLabel}
                                    value={row.rewardType}
                                    onChange={(event) => {
                                        const rewardType = event.target.value;

                                        // A furni reward has a cap of its own: the amount follows the type back into range.
                                        update(row.key, rewardType === 'furni' ? { rewardType, amount: Math.min(row.amount, MAX_FURNI_AMOUNT) } : { rewardType });
                                    }}
                                >
                                    {REWARD_TYPES.map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {label(type)}
                                        </option>
                                    ))}
                                </select>
                                <NumberInput
                                    label={amountLabel}
                                    value={row.amount}
                                    max={row.rewardType === 'furni' ? MAX_FURNI_AMOUNT : MAX_NUMBER}
                                    disabled={row.rewardType === 'badge'}
                                    onChange={(amount) => update(row.key, { amount })}
                                />
                                {row.rewardType === 'points' && (
                                    <NumberInput label={currencyLabel} value={row.pointsType} onChange={(pointsType) => update(row.key, { pointsType })} />
                                )}
                                {(row.rewardType === 'badge' || row.rewardType === 'furni') && (
                                    <input
                                        type="text"
                                        className="ui-input"
                                        maxLength={NAME_LENGTH}
                                        aria-label={codeLabel}
                                        placeholder={codeLabel}
                                        value={row.data}
                                        onChange={(event) => update(row.key, { data: event.target.value })}
                                    />
                                )}
                                {(row.rewardType === 'credits' || row.rewardType === 'pixels') && <span />}
                                <RemoveButton onClick={() => onChange(rows.filter((entry) => entry.key !== row.key))} />
                            </div>
                        );
                    })}
                </div>
            </div>
            <p className="ui-note">
                {localizeWithFallback(
                    'battlepass.editor.rewards.note',
                    "Al salvataggio i premi tolti dall'elenco vengono eliminati insieme ai riscatti già fatti. Tipo valuta: il numero della valuta nell'emulatore (5 = diamanti)."
                )}
            </p>
            <div className="battlepass-editor__actions">
                <button type="button" className="ui-pill" disabled={rows.length >= MAX_TIERS} onClick={add}>
                    <FaPlus />
                    {localizeWithFallback('battlepass.editor.reward.add', 'Aggiungi premio')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" onClick={onSave}>
                    {localizeWithFallback('battlepass.editor.rewards.save', 'Salva premi')}
                </button>
            </div>
        </>
    );
};

const TasksTab: FC<RowsTabProps<TaskRow>> = ({ rows, newKey, onChange, onSave }) => {
    const typeLabel = localizeWithFallback('battlepass.editor.task.type', 'Tipo di compito');
    const titleLabel = localizeWithFallback('battlepass.editor.task.title', 'Titolo');
    const descriptionLabel = localizeWithFallback('battlepass.editor.task.description', 'Descrizione');
    const pointsLabel = localizeWithFallback('battlepass.editor.task.points', 'XP');

    const update = (key: number, patch: Partial<TaskRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

    const updateLevel = (task: TaskRow, levelKey: number, patch: Partial<LevelRow>) =>
        update(task.key, { levels: task.levels.map((level) => (level.key === levelKey ? { ...level, ...patch } : level)) });

    const addLevel = (task: TaskRow) => {
        const last = task.levels[task.levels.length - 1];

        update(task.key, { levels: [...task.levels, { key: newKey(), goal: last ? last.goal * 2 : 1, points: last?.points ?? 50 }] });
    };

    const add = () =>
        onChange([
            ...rows,
            { key: newKey(), id: 0, type: TASK_TYPES[0].value, title: '', description: '', levels: [{ key: newKey(), goal: 1, points: 50 }] }
        ]);

    return (
        <>
            <div className="ui-pane battlepass-editor__list">
                <div className="battlepass-editor__rows has-classic-scrollbar">
                    {rows.length === 0 && (
                        <div className="battlepass-empty">{localizeWithFallback('battlepass.editor.tasks.empty', 'Questa stagione non ha compiti.')}</div>
                    )}
                    {rows.map((task) => (
                        <div key={task.key} className="battlepass-editor__task" data-testid="battlepass-editor-task">
                            <div className="battlepass-editor__task-head">
                                <select
                                    className="ui-select"
                                    aria-label={typeLabel}
                                    value={task.type}
                                    onChange={(event) => update(task.key, { type: event.target.value })}
                                >
                                    {TASK_TYPES.map((type) => (
                                        <option key={type.value} value={type.value}>
                                            {label(type)}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    className="ui-input"
                                    maxLength={NAME_LENGTH}
                                    aria-label={titleLabel}
                                    placeholder={titleLabel}
                                    value={task.title}
                                    onChange={(event) => update(task.key, { title: event.target.value })}
                                />
                                <RemoveButton onClick={() => onChange(rows.filter((entry) => entry.key !== task.key))} />
                            </div>
                            <input
                                type="text"
                                className="ui-input"
                                maxLength={TEXT_LENGTH}
                                aria-label={descriptionLabel}
                                placeholder={descriptionLabel}
                                value={task.description}
                                onChange={(event) => update(task.key, { description: event.target.value })}
                            />
                            {task.levels.map((level, index) => (
                                <div key={level.key} className="battlepass-editor__level">
                                    <span className="battlepass-editor__level-name">
                                        {localizeWithFallback('battlepass.task.level', 'Livello %level%', ['level'], [String(index + 1)])}
                                    </span>
                                    <label className="battlepass-editor__inline">
                                        <span>{goalLabel(task.type)}</span>
                                        <NumberInput value={level.goal} max={MAX_NUMBER} onChange={(goal) => updateLevel(task, level.key, { goal })} />
                                    </label>
                                    <label className="battlepass-editor__inline">
                                        <span>{pointsLabel}</span>
                                        <NumberInput value={level.points} max={MAX_NUMBER} onChange={(points) => updateLevel(task, level.key, { points })} />
                                    </label>
                                    <RemoveButton
                                        disabled={task.levels.length === 1}
                                        onClick={() => update(task.key, { levels: task.levels.filter((entry) => entry.key !== level.key) })}
                                    />
                                </div>
                            ))}
                            <button
                                type="button"
                                className="ui-pill ui-pill--sm battlepass-editor__add-level"
                                disabled={task.levels.length >= MAX_TASK_LEVELS}
                                onClick={() => addLevel(task)}
                            >
                                <FaPlus />
                                {localizeWithFallback('battlepass.editor.task.level.add', 'Aggiungi livello')}
                            </button>
                        </div>
                    ))}
                </div>
            </div>
            <p className="ui-note">
                {localizeWithFallback(
                    'battlepass.editor.tasks.note',
                    "Al salvataggio i compiti tolti dall'elenco vengono eliminati insieme ai progressi. Cambiare obiettivi o XP ricalcola subito il totale di chi li ha già raggiunti."
                )}
            </p>
            <div className="battlepass-editor__actions">
                <button type="button" className="ui-pill" disabled={rows.length >= MAX_TASKS} onClick={add}>
                    <FaPlus />
                    {localizeWithFallback('battlepass.editor.task.add', 'Aggiungi compito')}
                </button>
                <button type="button" className="ui-pill ui-pill--accent" onClick={onSave}>
                    {localizeWithFallback('battlepass.editor.tasks.save', 'Salva compiti')}
                </button>
            </div>
        </>
    );
};

export const BattlePassEditorView: FC<BattlePassEditorViewProps> = ({ admin, onClose }) => {
    const [seasonId, setSeasonId] = useState(0);
    const [tab, setTab] = useState<EditorTab>('season');
    const [season, setSeason] = useState<SeasonDraft>(() => seasonDraft(undefined, Math.floor(Date.now() / 1000)));
    const [tiers, setTiers] = useState<TierRow[]>([]);
    const [tasks, setTasks] = useState<TaskRow[]>([]);
    const [notice, setNotice] = useState<Notice | null>(null);

    const seasonIdRef = useRef(0);
    const loadedRef = useRef(false);
    const pendingSaveRef = useRef<EditorTab | null>(null);
    const keyRef = useRef(0);

    const newKey = () => ++keyRef.current;

    const chooseSeason = (id: number) => {
        seasonIdRef.current = id;
        setSeasonId(id);
    };

    const load = (seasons: IBattlePassAdminSeason[], id: number, only: EditorTab | null) => {
        const source = seasons.find((entry) => entry.id === id);

        if (!only || only === 'season') setSeason(seasonDraft(source, Math.floor(Date.now() / 1000)));
        if (!only || only === 'rewards') setTiers((source?.tiers ?? []).map((tier) => ({ ...tier, key: newKey() })));

        if (!only || only === 'tasks') {
            setTasks((source?.tasks ?? []).map((task) => ({ ...task, key: newKey(), levels: task.levels.map((level) => ({ ...level, key: newKey() })) })));
        }
    };

    useEffect(() => {
        SendMessageComposer(new RequestBattlePassAdminComposer());
    }, []);

    // Once per server answer: the season on screen and the tab being saved are read from refs, so picking a season does not replay it.
    useEffect(() => {
        if (!admin) return;

        const saved = pendingSaveRef.current;

        pendingSaveRef.current = null;

        // A rejected save changed nothing on the server: the drafts stay as typed, to be fixed and sent again.
        if (admin.result === BattlePassAdminParser.REJECTED) {
            setNotice(REJECTED);
            return;
        }

        let id = seasonIdRef.current;
        // After a save only the saved tab is reloaded: the other two may hold edits not sent yet.
        let only = admin.result === BattlePassAdminParser.SAVED ? saved : null;

        if (!loadedRef.current) {
            id = battlePassEditorSeason(admin.seasons);
        } else if (saved === 'season' && id === 0) {
            id = Math.max(0, ...admin.seasons.map((entry) => entry.id));
            only = null;
        }

        loadedRef.current = true;
        chooseSeason(id);
        load(admin.seasons, id, only);
        setNotice(admin.result === BattlePassAdminParser.SAVED ? SAVED : null);
    }, [admin]);

    const selectSeason = (id: number) => {
        chooseSeason(id);
        setNotice(null);
        if (id === 0) setTab('season');
        load(admin?.seasons ?? [], id, null);
    };

    // Returns whether the save may go out; a problem found here never reaches the server.
    const check = (problem: TextRow | null, saving: EditorTab): boolean => {
        if (problem) {
            setNotice({ kind: 'error', ...problem });
            return false;
        }

        pendingSaveRef.current = saving;
        setNotice(null);

        return true;
    };

    const saveSeason = () => {
        const edit: IBattlePassSeasonEdit = {
            id: seasonId,
            name: season.name.trim(),
            description: season.description.trim(),
            startsAt: battlePassDateSeconds(season.startsAt),
            endsAt: battlePassDateSeconds(season.endsAt)
        };

        if (check(battlePassSeasonProblem(edit), 'season')) SendMessageComposer(new SaveBattlePassSeasonComposer(edit));
    };

    const saveTiers = () => {
        const edits: IBattlePassTierEdit[] = tiers.map((row) => ({
            id: row.id,
            level: row.level,
            premium: row.premium,
            xpRequired: row.xpRequired,
            rewardType: row.rewardType,
            amount: row.amount,
            pointsType: row.pointsType,
            data: row.data.trim()
        }));

        if (check(battlePassTiersProblem(edits), 'rewards')) SendMessageComposer(new SaveBattlePassTiersComposer(seasonId, edits));
    };

    const saveTasks = () => {
        const edits: IBattlePassTaskEdit[] = tasks.map((row) => ({
            id: row.id,
            type: row.type,
            title: row.title.trim(),
            description: row.description.trim(),
            levels: row.levels.map((level) => ({ goal: level.goal, points: level.points }))
        }));

        if (check(battlePassTasksProblem(edits), 'tasks')) SendMessageComposer(new SaveBattlePassTasksComposer(seasonId, edits));
    };

    const seconds = Math.floor(Date.now() / 1000);

    return (
        <NitroCardView className="battlepass-editor-window ui-flat min-w-0" theme="primary-slim" uniqueKey="battlepass-editor">
            <NitroCardHeaderView headerText={localizeWithFallback('battlepass.editor.title', 'Gestione Battle Pass')} onCloseClick={onClose} />
            <NitroCardContentView gap={1}>
                {!admin ? (
                    <div className="battlepass-empty">{localizeWithFallback('battlepass.loading', 'Caricamento…')}</div>
                ) : (
                    <>
                        <label className="ui-field">
                            <span className="ui-field__label">{localizeWithFallback('battlepass.editor.season', 'Stagione')}</span>
                            <select
                                className="ui-select"
                                data-testid="battlepass-editor-season"
                                value={seasonId}
                                onChange={(event) => selectSeason(Number(event.target.value))}
                            >
                                {admin.seasons.map((entry) => (
                                    <option key={entry.id} value={entry.id}>
                                        {entry.name} · {label(seasonStatus(entry, seconds))}
                                    </option>
                                ))}
                                <option value={0}>{localizeWithFallback('battlepass.editor.season.new', 'Nuova stagione')}</option>
                            </select>
                        </label>

                        <div className="ui-pill-row">
                            {TABS.map((entry) => (
                                <button
                                    key={entry.id}
                                    type="button"
                                    className={`ui-pill ui-pill--sm${tab === entry.id ? ' is-active' : ''}`}
                                    aria-pressed={tab === entry.id}
                                    disabled={seasonId === 0 && entry.id !== 'season'}
                                    onClick={() => setTab(entry.id)}
                                >
                                    {label(entry)}
                                </button>
                            ))}
                        </div>

                        {notice && (
                            <div className={`ui-alert ui-alert--${notice.kind}`} role="status">
                                {label(notice)}
                            </div>
                        )}

                        {tab === 'season' && (
                            <div className="ui-pane battlepass-editor__season">
                                <label className="ui-field">
                                    <span className="ui-field__label">{localizeWithFallback('battlepass.editor.field.name', 'Nome')}</span>
                                    <input
                                        type="text"
                                        className="ui-input"
                                        maxLength={NAME_LENGTH}
                                        value={season.name}
                                        onChange={(event) => setSeason({ ...season, name: event.target.value })}
                                    />
                                </label>
                                <label className="ui-field">
                                    <span className="ui-field__label">{localizeWithFallback('battlepass.editor.field.description', 'Descrizione')}</span>
                                    <textarea
                                        className="ui-input"
                                        rows={2}
                                        maxLength={TEXT_LENGTH}
                                        value={season.description}
                                        onChange={(event) => setSeason({ ...season, description: event.target.value })}
                                    />
                                </label>
                                <div className="battlepass-editor__dates">
                                    <label className="ui-field">
                                        <span className="ui-field__label">{localizeWithFallback('battlepass.editor.field.starts', 'Inizio')}</span>
                                        <input
                                            type="datetime-local"
                                            className="ui-input"
                                            value={season.startsAt}
                                            onChange={(event) => setSeason({ ...season, startsAt: event.target.value })}
                                        />
                                    </label>
                                    <label className="ui-field">
                                        <span className="ui-field__label">{localizeWithFallback('battlepass.editor.field.ends', 'Fine')}</span>
                                        <input
                                            type="datetime-local"
                                            className="ui-input"
                                            value={season.endsAt}
                                            onChange={(event) => setSeason({ ...season, endsAt: event.target.value })}
                                        />
                                    </label>
                                </div>
                                {seasonId === 0 && (
                                    <p className="ui-note">
                                        {localizeWithFallback('battlepass.editor.season.hint', 'Premi e compiti si aggiungono dopo aver creato la stagione.')}
                                    </p>
                                )}
                                <button type="button" className="ui-pill ui-pill--accent battlepass-editor__save" onClick={saveSeason}>
                                    {seasonId === 0
                                        ? localizeWithFallback('battlepass.editor.season.create', 'Crea stagione')
                                        : localizeWithFallback('battlepass.editor.season.save', 'Salva stagione')}
                                </button>
                            </div>
                        )}

                        {tab === 'rewards' && <RewardsTab rows={tiers} newKey={newKey} onChange={setTiers} onSave={saveTiers} />}
                        {tab === 'tasks' && <TasksTab rows={tasks} newKey={newKey} onChange={setTasks} onSave={saveTasks} />}
                    </>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
