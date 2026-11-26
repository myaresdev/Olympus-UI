import { IBattlePassTask } from '@olympus/renderer';
import { FC, useState } from 'react';
import { IconType } from 'react-icons';
import {
    FaCalendarCheck,
    FaCamera,
    FaCheck,
    FaClipboardList,
    FaClock,
    FaCommentDots,
    FaCrown,
    FaDoorOpen,
    FaExchangeAlt,
    FaHandPaper,
    FaHeart,
    FaMusic,
    FaShoppingBag,
    FaStar,
    FaThumbsUp,
    FaTrophy,
    FaUserPlus
} from 'react-icons/fa';
import { localizeWithFallback } from '../../api';
import frankImage from '../../assets/images/notifications/frank.gif';

export interface BattlePassTasksViewProps {
    tasks: IBattlePassTask[];
    premium: boolean;
    hasPremiumTrack: boolean;
    onLink: (link: string) => void;
}

// Italian groups thousands only from five digits unless asked: 1000 next to 10.000.
export const formatBattlePassNumber = (value: number): string => value.toLocaleString('it-IT', { useGrouping: true });

type TaskFilter = 'all' | 'progress' | 'done';

interface TaskKind {
    icon: IconType;
    tip: { key: string; fallback: string };
    action: { key: string; fallback: string } | null;
    link: string;
    unit?: { key: string; fallback: string };
}

const NAVIGATOR = { key: 'battlepass.task.action.navigator', fallback: 'Apri il navigatore' };
const NAVIGATOR_LINK = 'navigator/show';

const TASK_KINDS: Record<string, TaskKind> = {
    visit_rooms: {
        icon: FaDoorOpen,
        tip: { key: 'battlepass.task.tip.visit_rooms', fallback: 'Conta ogni stanza diversa in cui entri: la stessa stanza vale una volta per sessione.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    chat: {
        icon: FaCommentDots,
        tip: { key: 'battlepass.task.tip.chat', fallback: 'Conta ogni messaggio detto o urlato in una stanza. Sussurri e comandi non contano.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    dance: {
        icon: FaMusic,
        tip: { key: 'battlepass.task.tip.dance', fallback: 'In una stanza clicca sul tuo avatar e scegli un ballo.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    wave: {
        icon: FaHandPaper,
        tip: { key: 'battlepass.task.tip.wave', fallback: 'In una stanza clicca sul tuo avatar e scegli Saluta.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    respect: {
        icon: FaHeart,
        tip: { key: 'battlepass.task.tip.respect', fallback: 'In una stanza clicca su un altro utente e dagli rispetto.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    purchase: {
        icon: FaShoppingBag,
        tip: { key: 'battlepass.task.tip.purchase', fallback: 'Conta ogni acquisto fatto dal catalogo.' },
        action: { key: 'battlepass.task.action.catalog', fallback: 'Apri il catalogo' },
        link: 'catalog/show'
    },
    login_days: {
        icon: FaCalendarCheck,
        tip: { key: 'battlepass.task.tip.login_days', fallback: "Conta ogni giorno in cui entri in hotel, dall'inizio della stagione." },
        action: null,
        link: ''
    },
    online_time: {
        icon: FaClock,
        tip: { key: 'battlepass.task.tip.online_time', fallback: "Conta i minuti passati in hotel dall'inizio della stagione." },
        action: null,
        link: '',
        unit: { key: 'battlepass.task.unit.minutes', fallback: 'min' }
    },
    add_friend: {
        icon: FaUserPlus,
        tip: { key: 'battlepass.task.tip.add_friend', fallback: "Conta ogni richiesta di amicizia che accetti mentre l'altro utente è online." },
        action: { key: 'battlepass.task.action.friends', fallback: 'Apri gli amici' },
        link: 'friends/show'
    },
    trade: {
        icon: FaExchangeAlt,
        tip: { key: 'battlepass.task.tip.trade', fallback: 'Conta ogni scambio concluso in cui passa di mano almeno un furni.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    photo: {
        icon: FaCamera,
        tip: { key: 'battlepass.task.tip.photo', fallback: 'Conta ogni foto comprata dalla fotocamera.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    vote_room: {
        icon: FaThumbsUp,
        tip: { key: 'battlepass.task.tip.vote_room', fallback: 'Conta ogni stanza a cui dai un voto: ogni stanza si vota una volta sola.' },
        action: NAVIGATOR,
        link: NAVIGATOR_LINK
    },
    achievement: {
        icon: FaTrophy,
        tip: { key: 'battlepass.task.tip.achievement', fallback: 'Conta ogni livello di traguardo che raggiungi.' },
        action: { key: 'battlepass.task.action.achievements', fallback: 'Apri i traguardi' },
        link: 'achievements/show'
    }
};

// The editor offers these same types: its test compares the two lists.
export const battlePassTaskKinds = Object.keys(TASK_KINDS);

const UNKNOWN_KIND: TaskKind = {
    icon: FaStar,
    tip: { key: 'battlepass.task.tip.unknown', fallback: 'Completa il compito per ottenere XP.' },
    action: null,
    link: ''
};

export const battlePassTaskDone = (task: IBattlePassTask): boolean => task.levels.length > 0 && task.progress >= task.levels[task.levels.length - 1].goal;

// The level being worked on: the first goal not reached yet, the last one when all are.
export const battlePassTaskLevelIndex = (task: IBattlePassTask): number => {
    const index = task.levels.findIndex((level) => task.progress < level.goal);

    return index < 0 ? task.levels.length - 1 : index;
};

const percent = (progress: number, goal: number): number => (goal > 0 ? Math.round(Math.min(1, progress / goal) * 100) : 0);

const progressText = (progress: number, goal: number, kind: TaskKind): string => {
    const text = `${formatBattlePassNumber(Math.min(progress, goal))} / ${formatBattlePassNumber(goal)}`;

    return kind.unit ? `${text} ${localizeWithFallback(kind.unit.key, kind.unit.fallback)}` : text;
};

const TaskPoints: FC<{ points: number; done: boolean }> = ({ points, done }) => (
    <span className="battlepass-task__points">
        {done ? (
            <FaCheck />
        ) : (
            <>
                +{formatBattlePassNumber(points)} <small>XP</small>
            </>
        )}
    </span>
);

export const BattlePassTasksView: FC<BattlePassTasksViewProps> = ({ tasks, premium, hasPremiumTrack, onLink }) => {
    const [filter, setFilter] = useState<TaskFilter>('all');
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const doneCount = tasks.filter(battlePassTaskDone).length;
    const shown = tasks.filter((task) => filter === 'all' || (filter === 'done') === battlePassTaskDone(task));
    const selected = shown.find((task) => task.id === selectedId) ?? shown[0] ?? null;
    const selectedKind = selected ? (TASK_KINDS[selected.type] ?? UNKNOWN_KIND) : null;
    const selectedLevel = selected ? battlePassTaskLevelIndex(selected) : -1;
    const SelectedIcon = selectedKind?.icon;

    const filters: { id: TaskFilter; label: string }[] = [
        { id: 'all', label: localizeWithFallback('battlepass.tasks.filter.all', 'Tutti') },
        { id: 'progress', label: localizeWithFallback('battlepass.tasks.filter.progress', 'In corso') },
        { id: 'done', label: localizeWithFallback('battlepass.tasks.filter.done', 'Completati') }
    ];

    return (
        <div className="battlepass-bottom">
            <section className="battlepass-tasks">
                <div className="battlepass-tasks__head">
                    <span className="battlepass-tasks__emblem">
                        <FaClipboardList />
                    </span>
                    <div className="battlepass-tasks__heading">
                        <span className="battlepass-tasks__title">{localizeWithFallback('battlepass.tasks.title', 'Compiti')}</span>
                        <span className="battlepass-tasks__count">
                            {localizeWithFallback(
                                'battlepass.tasks.completed',
                                '%count% / %total% completati',
                                ['count', 'total'],
                                [String(doneCount), String(tasks.length)]
                            )}
                        </span>
                    </div>
                    <div className="ui-pill-row">
                        {filters.map((entry) => (
                            <button
                                key={entry.id}
                                type="button"
                                className={`ui-pill ui-pill--sm${filter === entry.id ? ' is-active' : ''}`}
                                aria-pressed={filter === entry.id}
                                onClick={() => setFilter(entry.id)}
                            >
                                {entry.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="battlepass-tasks__list has-classic-scrollbar" data-testid="battlepass-tasks">
                    {shown.length === 0 && (
                        <div className="battlepass-empty">
                            {tasks.length === 0
                                ? localizeWithFallback('battlepass.tasks.none', 'Questa stagione non ha compiti.')
                                : localizeWithFallback('battlepass.tasks.empty', 'Nessun compito in questo elenco.')}
                        </div>
                    )}
                    {shown.map((task) => {
                        const kind = TASK_KINDS[task.type] ?? UNKNOWN_KIND;
                        const Icon = kind.icon;
                        const done = battlePassTaskDone(task);
                        const level = task.levels[battlePassTaskLevelIndex(task)];
                        const goal = level?.goal ?? 0;

                        return (
                            <button
                                key={task.id}
                                type="button"
                                className={`battlepass-task${selected?.id === task.id ? ' is-active' : ''}${done ? ' is-done' : ''}`}
                                aria-pressed={selected?.id === task.id}
                                onClick={() => setSelectedId(task.id)}
                            >
                                <span className="battlepass-task__icon">
                                    <Icon />
                                </span>
                                <span className="battlepass-task__copy">
                                    <span className="battlepass-task__title">{task.title}</span>
                                    {task.description && <span className="battlepass-task__desc">{task.description}</span>}
                                    <span className="battlepass-task__meter">
                                        <span className="battlepass-bar battlepass-bar--sm">
                                            <span className="battlepass-bar__fill" style={{ width: `${percent(task.progress, goal)}%` }} />
                                        </span>
                                        <span className="battlepass-task__progress">{progressText(task.progress, goal, kind)}</span>
                                    </span>
                                </span>
                                <TaskPoints points={level?.points ?? 0} done={done} />
                            </button>
                        );
                    })}
                </div>
                {hasPremiumTrack && (
                    <div className={`battlepass-premium${premium ? ' is-active' : ''}`}>
                        <span className="battlepass-premium__icon">
                            <FaCrown />
                        </span>
                        <span className="battlepass-premium__text">
                            {premium
                                ? localizeWithFallback('battlepass.premium.active', 'Premium attivo: puoi riscattare anche i premi extra.')
                                : localizeWithFallback('battlepass.premium.upsell', 'Con Habbo Club riscatti anche i premi del binario Premium.')}
                        </span>
                        {!premium && (
                            <button type="button" className="battlepass-premium__cta" onClick={() => onLink('habboUI/open/hccenter')}>
                                {localizeWithFallback('battlepass.premium.get', 'Ottieni Premium')}
                            </button>
                        )}
                    </div>
                )}
            </section>

            <section className="battlepass-detail" data-testid="battlepass-task-detail">
                {selected && selectedKind && SelectedIcon && (
                    <>
                        <div className="battlepass-detail__head">
                            <span className="battlepass-task__icon battlepass-task__icon--lg">
                                <SelectedIcon />
                            </span>
                            <div className="battlepass-task__copy">
                                <span className="battlepass-detail__title">{selected.title}</span>
                                {selected.description && <span className="battlepass-task__desc">{selected.description}</span>}
                            </div>
                        </div>

                        <span className="battlepass-detail__label">{localizeWithFallback('battlepass.task.levels', 'Livelli')}</span>
                        <div className="battlepass-detail__levels">
                            {selected.levels.map((level, index) => {
                                const reached = selected.progress >= level.goal;

                                return (
                                    <div
                                        key={level.goal}
                                        className={`battlepass-task-level${reached ? ' is-reached' : index === selectedLevel ? ' is-current' : ''}`}
                                    >
                                        <span className="battlepass-task-level__name">
                                            {localizeWithFallback('battlepass.task.level', 'Livello %level%', ['level'], [String(index + 1)])}
                                        </span>
                                        <span className="battlepass-bar battlepass-bar--sm">
                                            <span className="battlepass-bar__fill" style={{ width: `${percent(selected.progress, level.goal)}%` }} />
                                        </span>
                                        <span className="battlepass-task__progress">{progressText(selected.progress, level.goal, selectedKind)}</span>
                                        <TaskPoints points={level.points} done={reached} />
                                    </div>
                                );
                            })}
                        </div>

                        <div className="battlepass-tip">
                            <img alt="" className="battlepass-tip__frank" src={frankImage} />
                            <div className="battlepass-tip__copy">
                                <span className="battlepass-tip__title">{localizeWithFallback('battlepass.task.tip.title', 'Suggerimento')}</span>
                                <span className="battlepass-tip__text">{localizeWithFallback(selectedKind.tip.key, selectedKind.tip.fallback)}</span>
                            </div>
                            {selectedKind.action && (
                                <button type="button" className="ui-pill ui-pill--sm" onClick={() => onLink(selectedKind.link)}>
                                    {localizeWithFallback(selectedKind.action.key, selectedKind.action.fallback)}
                                </button>
                            )}
                        </div>
                    </>
                )}
            </section>
        </div>
    );
};
