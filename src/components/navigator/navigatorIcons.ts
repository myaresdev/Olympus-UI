import { IconType } from 'react-icons';
import {
    FaBuilding,
    FaCalendarAlt,
    FaComments,
    FaCubes,
    FaFire,
    FaFolder,
    FaGamepad,
    FaGlassCheers,
    FaGlobe,
    FaHeart,
    FaHistory,
    FaHome,
    FaKey,
    FaQuestionCircle,
    FaSearch,
    FaStar,
    FaTools,
    FaTrophy,
    FaUser,
    FaUserFriends,
    FaUsers
} from 'react-icons/fa';

export const NAVIGATOR_TAB_ICONS: Record<string, IconType> = {
    official_view: FaHome,
    hotel_view: FaGlobe,
    roomads_view: FaCalendarAlt,
    myworld_view: FaUser
};

const SEARCH_CODE_ICONS: Record<string, IconType> = {
    popular: FaFire,
    highest_score: FaTrophy,
    with_friends: FaUserFriends,
    official_view: FaBuilding,
    'official-root': FaBuilding,
    roomads_view: FaCalendarAlt,
    favorites: FaHeart,
    my: FaHome,
    history_freq: FaHistory,
    history: FaHistory,
    my_groups: FaUsers,
    with_rights: FaKey,
    query: FaSearch
};

// Arcturus names a flat category after its ExternalTexts key, e.g. ${navigator.flatcategory.global.GAMES}.
const CATEGORY_KEY_ICONS: Record<string, IconType> = {
    GAMES: FaGamepad,
    CHAT: FaComments,
    BUILDING: FaTools,
    PARTY: FaGlassCheers,
    LIFE: FaHeart,
    HELP: FaQuestionCircle,
    FANSITE: FaStar,
    BC: FaCubes,
    OFFICIAL: FaBuilding
};

export const unwrapTextKey = (code: string) => (code && code.startsWith('${') && code.endsWith('}') ? code.slice(2, -1) : null);

export const getNavigatorSectionIcon = (code: string): IconType => {
    if (!code) return FaFolder;
    if (SEARCH_CODE_ICONS[code]) return SEARCH_CODE_ICONS[code];
    if (code.startsWith('eventcategory__')) return FaCalendarAlt;

    const key = unwrapTextKey(code) ?? code;
    const suffix = key.slice(key.lastIndexOf('.') + 1);

    return CATEGORY_KEY_ICONS[suffix] ?? FaFolder;
};
