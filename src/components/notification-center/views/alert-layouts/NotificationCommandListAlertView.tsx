import { FC, useMemo, useState } from 'react';
import { IconType } from 'react-icons';
import { FaBullhorn, FaCogs, FaCoins, FaEllipsisH, FaGift, FaHome, FaSearch, FaShieldAlt, FaSmile, FaTerminal, FaThList, FaUser } from 'react-icons/fa';
import { DispatchUiEvent, LocalizeText, NotificationAlertItem, RoomWidgetUpdateChatInputContentEvent } from '../../../../api';
import { LayoutNotificationAlertView, LayoutNotificationAlertViewProps } from '../../../../common';
import { categoryLabel, COMMAND_CATEGORIES, COMMAND_HEADING_PATTERN, CommandCategoryId, filterCommands, parseCommandListing, splitAlertLines } from './commandListing';

interface NotificationCommandListAlertViewProps extends LayoutNotificationAlertViewProps {
    item: NotificationAlertItem;
}

const CATEGORY_ICONS: Record<CommandCategoryId, IconType> = {
    all: FaThList,
    me: FaUser,
    social: FaSmile,
    room: FaHome,
    economy: FaCoins,
    rewards: FaGift,
    announce: FaBullhorn,
    moderation: FaShieldAlt,
    system: FaCogs,
    other: FaEllipsisH
};

const text = (key: string, fallback: string) => {
    const value = LocalizeText(key);

    return value && value !== key ? value : fallback;
};

export const NotificationCommandListAlertView: FC<NotificationCommandListAlertViewProps> = (props) => {
    const { item = null, onClose = null, classNames = [], ...rest } = props;
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<CommandCategoryId>('all');

    const listing = useMemo(() => parseCommandListing(splitAlertLines(item)), [item]);
    const hasHeading = COMMAND_HEADING_PATTERN.test(listing.intro[0] ?? '');
    const intro = hasHeading ? listing.intro.slice(1) : listing.intro;

    const countByCategory = useMemo(() => {
        const counts = new Map<CommandCategoryId, number>();

        for (const entry of listing.commands) counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);

        counts.set('all', listing.commands.length);

        return counts;
    }, [listing]);

    const categories = COMMAND_CATEGORIES.filter((entry) => (countByCategory.get(entry.id) ?? 0) > 0);
    const visible = useMemo(() => filterCommands(listing.commands, category, query), [listing, category, query]);

    const copyCommandToChatInput = (command: string) => {
        const chatValue = command.endsWith(' ') ? command : `${command} `;

        DispatchUiEvent(new RoomWidgetUpdateChatInputContentEvent(RoomWidgetUpdateChatInputContentEvent.TEXT, chatValue));
    };

    const total = listing.commands.length;
    const title = `${text('commands.window.title', 'Comandi')} (${visible.length === total ? total : `${visible.length}/${total}`})`;

    return (
        <LayoutNotificationAlertView title={title} onClose={onClose} classNames={[...classNames, 'command-list']} {...rest}>
            <div className="command-list__layout">
                <nav className="command-list__nav" aria-label={text('commands.window.categories', 'Categorie')}>
                    {categories.map((entry) => {
                        const Icon = CATEGORY_ICONS[entry.id];

                        return (
                            <button
                                key={entry.id}
                                type="button"
                                className={`command-list__nav-item${category === entry.id ? ' is-active' : ''}`}
                                aria-pressed={category === entry.id}
                                onClick={() => setCategory(entry.id)}
                            >
                                <Icon className="command-list__nav-icon" />
                                <span className="command-list__nav-label">{categoryLabel(entry)}</span>
                                <span className="command-list__nav-count">{countByCategory.get(entry.id)}</span>
                            </button>
                        );
                    })}
                </nav>
                <div className="command-list__main">
                    <label className="command-list__search">
                        <FaSearch className="command-list__search-icon" />
                        <input
                            className="command-list__search-input"
                            type="text"
                            value={query}
                            spellCheck={false}
                            placeholder={text('commands.window.search', 'Cerca un comando...')}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </label>
                    <div className="command-list__body">
                        {intro.map((line, index) => <p key={index} className="command-list__intro">{line}</p>)}
                        {!visible.length && <p className="command-list__empty">{LocalizeText('generic.no_results_found')}</p>}
                        {visible.map((entry, index) => (
                            <button key={`${entry.command}-${index}`} type="button" className="command-list__row" title={text('commands.window.insert', 'Inserisci nella chat')} onClick={() => copyCommandToChatInput(entry.raw)}>
                                <span className="command-list__row-icon"><FaTerminal /></span>
                                <span className="command-list__row-body">
                                    <span className="command-list__name">
                                        {entry.command}
                                        {entry.args && <span className="command-list__args">{entry.args}</span>}
                                    </span>
                                    {entry.description && <span className="command-list__description">{entry.description}</span>}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </LayoutNotificationAlertView>
    );
};
