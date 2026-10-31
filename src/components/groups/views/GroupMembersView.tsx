import {
    AddLinkEventTracker,
    GetSessionDataManager,
    GroupAdminGiveComposer,
    GroupAdminTakeComposer,
    GroupConfirmMemberRemoveEvent,
    GroupConfirmRemoveMemberComposer,
    GroupMemberParser,
    GroupMembersComposer,
    GroupMembersEvent,
    GroupMembershipAcceptComposer,
    GroupMembershipDeclineComposer,
    GroupMembersParser,
    GroupRank,
    GroupRemoveMemberComposer,
    ILinkEventTracker,
    RemoveLinkEventTracker
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { FaCheck, FaChevronLeft, FaChevronRight, FaCrown, FaSearch, FaTimes, FaUserMinus, FaUserShield } from 'react-icons/fa';
import { GetUserProfile, LocalizeText, SendMessageComposer } from '../../../api';
import { LayoutAvatarImageView, LayoutBadgeImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useMessageEvent, useNotification } from '../../../hooks';

const MEMBER_FILTERS: { level: number; key: string; fallback: string; titleKey: string }[] = [
    { level: 0, key: 'group.members.tab.all', fallback: 'Tutti', titleKey: 'group.members.search.all' },
    { level: 1, key: 'group.members.tab.admins', fallback: 'Admin', titleKey: 'group.members.search.admins' },
    { level: 2, key: 'group.members.tab.pending', fallback: 'Richieste', titleKey: 'group.members.search.pending' }
];

const text = (key: string, fallback: string, parameters: string[] = [], replacements: string[] = []) => {
    const value = LocalizeText(key, parameters, replacements);

    return value && value !== key ? value : fallback;
};

export const GroupMembersView: FC<{}> = (props) => {
    const [groupId, setGroupId] = useState<number>(-1);
    const [levelId, setLevelId] = useState<number>(-1);
    const [membersData, setMembersData] = useState<GroupMembersParser>(null);
    const [pageId, setPageId] = useState<number>(-1);
    const [totalPages, setTotalPages] = useState<number>(0);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [removingMemberName, setRemovingMemberName] = useState<string>(null);
    const { showConfirm = null } = useNotification();
    const pendingActionsRef = useRef<Set<string>>(new Set());

    const refreshMembers = useCallback(() => {
        if (groupId === -1 || levelId === -1 || pageId === -1) return;

        SendMessageComposer(new GroupMembersComposer(groupId, pageId, searchQuery, levelId));
    }, [groupId, levelId, pageId, searchQuery]);

    const toggleAdmin = (member: GroupMemberParser) => {
        if (!membersData.admin || member.rank === GroupRank.OWNER) return;

        const key = `admin_${member.id}`;
        if (pendingActionsRef.current.has(key)) return;
        pendingActionsRef.current.add(key);
        setTimeout(() => pendingActionsRef.current.delete(key), 2000);

        if (member.rank !== GroupRank.ADMIN) SendMessageComposer(new GroupAdminGiveComposer(membersData.groupId, member.id));
        else SendMessageComposer(new GroupAdminTakeComposer(membersData.groupId, member.id));

        refreshMembers();
    };

    const acceptMembership = (member: GroupMemberParser) => {
        if (!membersData.admin || member.rank !== GroupRank.REQUESTED) return;

        const key = `accept_${member.id}`;
        if (pendingActionsRef.current.has(key)) return;
        pendingActionsRef.current.add(key);
        setTimeout(() => pendingActionsRef.current.delete(key), 2000);

        SendMessageComposer(new GroupMembershipAcceptComposer(membersData.groupId, member.id));

        refreshMembers();
    };

    const removeMemberOrDeclineMembership = (member: GroupMemberParser) => {
        if (!membersData.admin) return;

        const key = `remove_${member.id}`;
        if (pendingActionsRef.current.has(key)) return;
        pendingActionsRef.current.add(key);
        setTimeout(() => pendingActionsRef.current.delete(key), 2000);

        if (member.rank === GroupRank.REQUESTED) {
            SendMessageComposer(new GroupMembershipDeclineComposer(membersData.groupId, member.id));

            refreshMembers();

            return;
        }

        setRemovingMemberName(member.name);
        SendMessageComposer(new GroupConfirmRemoveMemberComposer(membersData.groupId, member.id));
    };

    useMessageEvent<GroupMembersEvent>(GroupMembersEvent, (event) => {
        const parser = event.getParser();

        setMembersData(parser);
        setLevelId(parser.level);
        setTotalPages(Math.ceil(parser.totalMembersCount / parser.pageSize));
    });

    useMessageEvent<GroupConfirmMemberRemoveEvent>(GroupConfirmMemberRemoveEvent, (event) => {
        const parser = event.getParser();

        showConfirm(
            LocalizeText(
                parser.furnitureCount > 0 ? 'group.kickconfirm.desc' : 'group.kickconfirm_nofurni.desc',
                ['user', 'amount'],
                [removingMemberName, parser.furnitureCount.toString()]
            ),
            () => {
                SendMessageComposer(new GroupRemoveMemberComposer(membersData.groupId, parser.userId));

                refreshMembers();
            },
            null
        );

        setRemovingMemberName(null);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                const groupId = parseInt(parts[1]) || -1;
                const levelId = Number.isInteger(parseInt(parts[2])) ? parseInt(parts[2]) : 0;

                setGroupId(groupId);
                setLevelId(levelId);
                setPageId(0);
            },
            eventUrlPrefix: 'group-members/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        setPageId(0);
    }, [groupId, levelId, searchQuery]);

    useEffect(() => {
        if (groupId === -1 || levelId === -1 || pageId === -1) return;

        SendMessageComposer(new GroupMembersComposer(groupId, pageId, searchQuery, levelId));
    }, [groupId, levelId, pageId, searchQuery]);

    useEffect(() => {
        if (groupId === -1) return;

        setMembersData(null);
        setTotalPages(0);
        setSearchQuery('');
        setRemovingMemberName(null);
    }, [groupId]);

    if (groupId === -1 || !membersData) return null;

    const isAdmin = membersData.admin;
    const ownUserId = GetSessionDataManager().userId;
    const pageCount = Math.max(1, totalPages);

    const rankIcon = (member: GroupMemberParser) => {
        if (member.rank === GroupRank.OWNER) {
            return <span className="nitro-group-members__rank nitro-group-members__rank--owner" title={LocalizeText('group.members.owner')}><FaCrown /></span>;
        }

        if (member.rank === GroupRank.ADMIN && !isAdmin) {
            return <span className="nitro-group-members__rank nitro-group-members__rank--admin"><FaUserShield /></span>;
        }

        return null;
    };

    return (
        <NitroCardView className="nitro-group-members min-w-0 w-[440px]" isResizable={false}>
            <NitroCardHeaderView headerText="" onCloseClick={(event) => setGroupId(-1)}>
                <div className="nitro-group-members__brand">
                    <span className="nitro-group-members__brand-title">{text('group.members.members', `Membri (${membersData.totalMembersCount})`, ['count'], [membersData.totalMembersCount.toString()])}</span>
                    <span className="nitro-group-members__brand-subtitle" title={membersData.groupTitle}>{membersData.groupTitle}</span>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView className="nitro-group-members__content" overflow="hidden">
                <div className="nitro-group-members__toolbar">
                    <div className="nitro-group-members__badge">
                        <LayoutBadgeImageView badgeCode={membersData.badge} isGroup={true} />
                    </div>
                    <label className="nitro-group-members__search">
                        <FaSearch className="nitro-group-members__search-icon" />
                        <input
                            className="nitro-group-members__search-input"
                            type="text"
                            spellCheck={false}
                            placeholder={LocalizeText('group.members.searchinfo')}
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                        />
                    </label>
                </div>
                <div className="nitro-group-members__tabs" role="tablist">
                    {MEMBER_FILTERS.map((filter) => (
                        <button
                            key={filter.level}
                            type="button"
                            role="tab"
                            aria-selected={levelId === filter.level}
                            className={`nitro-group-members__tab${levelId === filter.level ? ' is-active' : ''}`}
                            title={LocalizeText(filter.titleKey)}
                            onClick={() => setLevelId(filter.level)}
                        >
                            {text(filter.key, filter.fallback)}
                        </button>
                    ))}
                </div>
                <div className="nitro-group-members__list">
                    {!membersData.result.length && <p className="nitro-group-members__empty">{LocalizeText('generic.no_results_found')}</p>}
                    {membersData.result.map((member) => (
                        <div key={member.id} className={`nitro-group-members__row${member.rank === GroupRank.REQUESTED ? ' is-pending' : ''}`}>
                            <button type="button" className="nitro-group-members__avatar" title={LocalizeText('group.members.showinfo')} onClick={() => GetUserProfile(member.id)}>
                                <LayoutAvatarImageView figure={member.figure} headOnly direction={2} compactHead compactHeadSize={40} compactHeadPadding={0} />
                            </button>
                            <div className="nitro-group-members__row-body">
                                <button type="button" className="nitro-group-members__name" onClick={() => GetUserProfile(member.id)}>{member.name}</button>
                                <span className="nitro-group-members__since">
                                    {member.rank === GroupRank.REQUESTED ? text('group.members.pending', 'Richiesta in attesa') : LocalizeText('group.members.since', ['date'], [member.joinedAt])}
                                </span>
                            </div>
                            <div className="nitro-group-members__actions">
                                {rankIcon(member)}
                                {isAdmin && member.rank === GroupRank.ADMIN && (
                                    <button type="button" className="nitro-group-members__action is-on" title={LocalizeText('group.members.removerights')} onClick={() => toggleAdmin(member)}>
                                        <FaUserShield />
                                    </button>
                                )}
                                {isAdmin && member.rank === GroupRank.MEMBER && (
                                    <button type="button" className="nitro-group-members__action" title={LocalizeText('group.members.giverights')} onClick={() => toggleAdmin(member)}>
                                        <FaUserShield />
                                    </button>
                                )}
                                {isAdmin && member.rank === GroupRank.REQUESTED && (
                                    <button type="button" className="nitro-group-members__action nitro-group-members__action--accept" title={LocalizeText('group.members.accept')} onClick={() => acceptMembership(member)}>
                                        <FaCheck />
                                    </button>
                                )}
                                {isAdmin && member.rank !== GroupRank.OWNER && member.id !== ownUserId && (
                                    <button
                                        type="button"
                                        className="nitro-group-members__action nitro-group-members__action--danger"
                                        title={LocalizeText(member.rank === GroupRank.REQUESTED ? 'group.members.reject' : 'group.members.kick')}
                                        onClick={() => removeMemberOrDeclineMembership(member)}
                                    >
                                        {member.rank === GroupRank.REQUESTED ? <FaTimes /> : <FaUserMinus />}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="nitro-group-members__footer">
                    <span className="nitro-group-members__count">{text('group.members.members', `Membri (${membersData.totalMembersCount})`, ['count'], [membersData.totalMembersCount.toString()])}</span>
                    <div className="nitro-group-members__pager">
                        <button type="button" className="nitro-group-members__page-button" disabled={pageId <= 0} onClick={() => setPageId((prevValue) => Math.max(0, prevValue - 1))}>
                            <FaChevronLeft />
                        </button>
                        <input
                            className="nitro-group-members__page-input"
                            type="number"
                            min={1}
                            max={pageCount}
                            value={membersData.pageIndex + 1}
                            onChange={(event) => setPageId(Math.min(Math.max(parseInt(event.target.value) || 1, 1), pageCount) - 1)}
                        />
                        <span className="nitro-group-members__page-total">/ {pageCount}</span>
                        <button type="button" className="nitro-group-members__page-button" disabled={totalPages === 0 || pageId >= totalPages - 1} onClick={() => setPageId((prevValue) => Math.min(totalPages - 1, prevValue + 1))}>
                            <FaChevronRight />
                        </button>
                    </div>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};
