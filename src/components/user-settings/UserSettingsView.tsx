import {
    AddLinkEventTracker,
    CreateLinkEvent,
    ILinkEventTracker,
    NitroSettingsEvent,
    RemoveLinkEventTracker,
    SoundboardSaveVolumeComposer,
    UserSettingsCameraFollowComposer,
    UserSettingsEvent,
    UserSettingsOldChatComposer,
    UserSettingsPrivacyComposer,
    UserSettingsRoomInvitesComposer,
    UserSettingsSoundComposer
} from '@olympus/renderer';
import { FC, ReactNode, useEffect, useState } from 'react';
import { DispatchMainEvent, DispatchUiEvent, GetConfigurationValue, GetHotelName, localizeWithFallback, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import {
    CAMERA_MOVE_SPEED_OPTIONS,
    useCatalogDisplayPreferences,
    useCatalogPlaceMultipleItems,
    useCatalogSkipPurchaseConfirmation,
    useChatWindow,
    useKeyboardMovement,
    useMessageEvent,
    useRoomCameraMoveSpeed,
    useSetupReopen
} from '../../hooks';
import { PurseArcIcon } from '../purse/views/PurseArcIcons';
import { SoundboardVolumeControl } from './SoundboardVolumeControl';
import { UserChatPreferencesView } from './UserChatPreferencesView';
import { UserOtherPreferencesView } from './UserOtherPreferencesView';
import { UserSettingsVolumeRow } from './UserSettingsVolumeRow';

export type UserSettingsTab = 'audio' | 'chat' | 'other' | 'privacy';
type VolumeAction = 'system_volume' | 'furni_volume' | 'trax_volume' | 'soundboard_volume';

export const USER_SETTINGS_TABS: UserSettingsTab[] = ['audio', 'chat', 'other', 'privacy'];

/* Short pill labels (UITexts) and the full AIR titles for the header subtitle. */
const TAB_LABELS: Record<UserSettingsTab, [string, string]> = {
    audio: ['usersettings.tab.audio', 'Sound'],
    chat: ['usersettings.tab.chat', 'Chat'],
    other: ['usersettings.tab.other', 'Other'],
    privacy: ['usersettings.tab.privacy', 'Privacy']
};

const TAB_TITLES: Record<UserSettingsTab, [string, string]> = {
    audio: ['widget.memenu.settings.audio', 'Sound settings'],
    chat: ['widget.memenu.settings.chat', 'Chat settings'],
    other: ['widget.memenu.settings.other', 'Other settings'],
    privacy: ['purse.settings.game_privacy', 'Game Privacy']
};

const isUserSettingsTab = (value: string): value is UserSettingsTab => (USER_SETTINGS_TABS as string[]).includes(value);

const clampVolume = (value: number) => Math.max(0, Math.min(100, Number(value)));

interface CheckRowProps {
    checked: boolean;
    children: ReactNode;
    name?: string;
    type?: 'checkbox' | 'radio';
    onChange: (checked: boolean) => void;
}

const CheckRow: FC<CheckRowProps> = ({ checked, children, name, type = 'checkbox', onChange }) => (
    <label className="nitro-user-settings__check">
        <input checked={checked} name={name} type={type} onChange={(event) => onChange(event.target.checked)} />
        <span>{children}</span>
    </label>
);

const sendPrivacy = (settings: NitroSettingsEvent) =>
    SendMessageComposer(
        new UserSettingsPrivacyComposer(settings.onlineStatusVisible, settings.friendsCanFollow, settings.friendRequestsAllowed, settings.profileVisible)
    );

export const UserSettingsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [currentTab, setCurrentTab] = useState<UserSettingsTab>('audio');
    const [userSettings, setUserSettings] = useState<NitroSettingsEvent>(null);
    const [catalogPlaceMultipleObjects, setCatalogPlaceMultipleObjects] = useCatalogPlaceMultipleItems();
    const [catalogSkipPurchaseConfirmation, setCatalogSkipPurchaseConfirmation] = useCatalogSkipPurchaseConfirmation();
    const { density: catalogGridDensity, setDensity: setCatalogGridDensity, showTilePrices, setShowTilePrices } = useCatalogDisplayPreferences();
    const [chatWindowEnabled, setChatWindowEnabled] = useChatWindow();
    const [keyboardMovement, setKeyboardMovement] = useKeyboardMovement();
    const { speed: cameraMoveSpeed, setSpeed: setCameraMoveSpeed } = useRoomCameraMoveSpeed();

    const closeView = () => setIsVisible(false);

    const processAction = (type: string, value?: boolean | number) => {
        const clone = userSettings.clone();

        switch (type) {
            case 'oldchat':
                clone.oldChat = value as boolean;
                SendMessageComposer(new UserSettingsOldChatComposer(clone.oldChat));
                break;
            case 'room_invites':
                clone.roomInvites = value as boolean;
                SendMessageComposer(new UserSettingsRoomInvitesComposer(clone.roomInvites));
                break;
            case 'camera_follow':
                clone.cameraFollow = value as boolean;
                SendMessageComposer(new UserSettingsCameraFollowComposer(clone.cameraFollow));
                break;
            case 'online_status_visible':
                clone.onlineStatusVisible = value as boolean;
                sendPrivacy(clone);
                break;
            case 'friends_can_follow':
                clone.friendsCanFollow = value as boolean;
                sendPrivacy(clone);
                break;
            case 'friend_requests_allowed':
                clone.friendRequestsAllowed = value as boolean;
                sendPrivacy(clone);
                break;
            case 'profile_visible':
                clone.profileVisible = value as boolean;
                sendPrivacy(clone);
                break;
            case 'system_volume':
                clone.volumeSystem = clampVolume(value as number);
                break;
            case 'furni_volume':
                clone.volumeFurni = clampVolume(value as number);
                break;
            case 'trax_volume':
                clone.volumeTrax = clampVolume(value as number);
                break;
            case 'soundboard_volume':
                clone.volumeSoundboard = clampVolume(value as number);
                break;
        }

        setUserSettings(clone);
        DispatchMainEvent(clone);
    };

    const saveVolume = (type: VolumeAction, value: number) => {
        const committedValue = Math.round(clampVolume(value));

        if (type === 'soundboard_volume') {
            SendMessageComposer(new SoundboardSaveVolumeComposer(committedValue));
            return;
        }

        SendMessageComposer(
            new UserSettingsSoundComposer(
                type === 'system_volume' ? committedValue : Math.round(userSettings.volumeSystem),
                type === 'furni_volume' ? committedValue : Math.round(userSettings.volumeFurni),
                type === 'trax_volume' ? committedValue : Math.round(userSettings.volumeTrax)
            )
        );
    };

    useMessageEvent<UserSettingsEvent>(UserSettingsEvent, (event) => {
        const parser = event.getParser();
        const settingsEvent = new NitroSettingsEvent();

        settingsEvent.volumeSystem = parser.volumeSystem;
        settingsEvent.volumeFurni = parser.volumeFurni;
        settingsEvent.volumeTrax = parser.volumeTrax;
        settingsEvent.volumeSoundboard = parser.volumeSoundboard;
        settingsEvent.oldChat = parser.oldChat;
        settingsEvent.roomInvites = parser.roomInvites;
        settingsEvent.cameraFollow = parser.cameraFollow;
        settingsEvent.flags = parser.flags;
        settingsEvent.chatType = parser.chatType;
        settingsEvent.onlineStatusVisible = parser.onlineStatusVisible;
        settingsEvent.friendsCanFollow = parser.friendsCanFollow;
        settingsEvent.friendRequestsAllowed = parser.friendRequestsAllowed;
        settingsEvent.profileVisible = parser.profileVisible;

        setUserSettings(settingsEvent);
        DispatchMainEvent(settingsEvent);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                /* "user-settings/show/privacy" lands on that tab; without a tab the window keeps the last one. */
                if (parts[2] && isUserSettingsTab(parts[2])) setCurrentTab(parts[2]);

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        closeView();
                        return;
                    case 'toggle':
                        setIsVisible((previousValue) => !previousValue);
                        return;
                }
            },
            eventUrlPrefix: 'user-settings/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (userSettings) DispatchUiEvent(userSettings);
    }, [userSettings]);

    const canReopenSetup = useSetupReopen(isVisible);

    if (!isVisible || !userSettings) return null;

    const muteLabel = localizeWithFallback('widget.memenu.settings.volume.mute', 'Mute');
    const maximumLabel = localizeWithFallback('widget.memenu.settings.volume.maximum', 'Maximum volume');
    const tabLabel = (tab: UserSettingsTab) => localizeWithFallback(TAB_LABELS[tab][0], TAB_LABELS[tab][1]);
    const tabTitle = (tab: UserSettingsTab) => localizeWithFallback(TAB_TITLES[tab][0], TAB_TITLES[tab][1]);
    const openLink = (link: string) => {
        CreateLinkEvent(link);
        closeView();
    };

    return (
        <NitroCardView className="nitro-user-settings min-w-0 w-[380px]" isResizable={false} uniqueKey="user-settings">
            <NitroCardHeaderView headerText="" onCloseClick={closeView}>
                <div className="nitro-user-settings__brand">
                    <div className="nitro-user-settings__brand-icon">
                        <PurseArcIcon icon="settings" size={26} />
                    </div>
                    <div className="nitro-user-settings__brand-copy">
                        <span className="nitro-user-settings__brand-title">{localizeWithFallback('widget.memenu.settings.title', 'Settings')}</span>
                        <span className="nitro-user-settings__brand-subtitle">{tabTitle(currentTab)}</span>
                    </div>
                </div>
            </NitroCardHeaderView>
            <div className="nitro-user-settings__tabs" role="tablist">
                {USER_SETTINGS_TABS.map((tab) => (
                    <button
                        key={tab}
                        aria-selected={currentTab === tab}
                        className={`nitro-user-settings__tab${currentTab === tab ? ' is-active' : ''}`}
                        role="tab"
                        type="button"
                        onClick={() => setCurrentTab(tab)}
                    >
                        {tabLabel(tab)}
                    </button>
                ))}
            </div>
            <NitroCardContentView className="nitro-user-settings__content" overflow="auto">
                {currentTab === 'audio' && (
                    <div className="nitro-user-settings__section">
                        <span className="nitro-user-settings__section-title">
                            {localizeWithFallback('widget.memenu.settings.volume', 'Adjust the sound volume')}
                        </span>
                        <UserSettingsVolumeRow
                            id="volumeSystem"
                            label={localizeWithFallback('widget.memenu.settings.volume.ui', 'System')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeSystem}
                            onChange={(value) => processAction('system_volume', value)}
                            onCommit={(value) => saveVolume('system_volume', value)}
                        />
                        <UserSettingsVolumeRow
                            id="volumeFurni"
                            label={localizeWithFallback('widget.memenu.settings.volume.furni', 'Furni')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeFurni}
                            onChange={(value) => processAction('furni_volume', value)}
                            onCommit={(value) => saveVolume('furni_volume', value)}
                        />
                        <UserSettingsVolumeRow
                            id="volumeTrax"
                            label={localizeWithFallback('widget.memenu.settings.volume.trax', 'Trax')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeTrax}
                            onChange={(value) => processAction('trax_volume', value)}
                            onCommit={(value) => saveVolume('trax_volume', value)}
                        />
                        <SoundboardVolumeControl
                            value={userSettings.volumeSoundboard}
                            onChange={(value) => processAction('soundboard_volume', value)}
                            onCommit={(value) => saveVolume('soundboard_volume', value)}
                        />
                    </div>
                )}
                {currentTab === 'chat' && (
                    <>
                        <p className="nitro-user-settings__note">{localizeWithFallback('toolbar.chat.settings.info', 'Choose how chat appears for you.')}</p>
                        <CheckRow checked={userSettings.oldChat} onChange={(checked) => processAction('oldchat', checked)}>
                            {localizeWithFallback('memenu.settings.chat.prefer.old.chat', 'Prefer old chat')}
                        </CheckRow>
                        <CheckRow checked={chatWindowEnabled} onChange={setChatWindowEnabled}>
                            {localizeWithFallback('memenu.settings.other.enable.chat.window', 'Enable chat window')}
                        </CheckRow>
                        <UserChatPreferencesView />
                    </>
                )}
                {currentTab === 'other' && (
                    <>
                        <CheckRow checked={userSettings.roomInvites} onChange={(checked) => processAction('room_invites', checked)}>
                            {localizeWithFallback('memenu.settings.other.ignore.room.invites', 'Ignore room invites')}
                        </CheckRow>
                        <CheckRow checked={userSettings.cameraFollow} onChange={(checked) => processAction('camera_follow', checked)}>
                            {localizeWithFallback('memenu.settings.other.disable.room.camera.follow', "Don't focus on own avatar")}
                        </CheckRow>
                        <CheckRow checked={keyboardMovement} onChange={setKeyboardMovement}>
                            {localizeWithFallback('memenu.settings.other.keyboard.movement', 'Move with the arrow keys')}
                        </CheckRow>
                        <label className="nitro-user-settings__field">
                            <span className="nitro-user-settings__label">{localizeWithFallback('memenu.settings.other.camera.speed', 'Camera speed')}</span>
                            <select value={String(cameraMoveSpeed)} onChange={(event) => setCameraMoveSpeed(Number(event.target.value))}>
                                {CAMERA_MOVE_SPEED_OPTIONS.map((option) => (
                                    <option key={option.key} value={String(option.value)}>
                                        {localizeWithFallback(`memenu.settings.other.camera.speed.${option.key}`, option.key)}
                                    </option>
                                ))}
                                {!CAMERA_MOVE_SPEED_OPTIONS.some((option) => option.value === cameraMoveSpeed) && <option value={String(cameraMoveSpeed)}>{cameraMoveSpeed}</option>}
                            </select>
                        </label>
                        <UserOtherPreferencesView />
                        <div className="nitro-user-settings__section">
                            <span className="nitro-user-settings__section-title">{localizeWithFallback('catalog.title', 'Catalog')}</span>
                            <CheckRow checked={catalogPlaceMultipleObjects} onChange={setCatalogPlaceMultipleObjects}>
                                {localizeWithFallback('memenu.settings.other.place.multiple.objects', 'Place multiple catalog items')}
                            </CheckRow>
                            <CheckRow checked={catalogSkipPurchaseConfirmation} onChange={setCatalogSkipPurchaseConfirmation}>
                                {localizeWithFallback('memenu.settings.other.skip.purchase.confirmation', 'Skip catalog purchase confirmation')}
                            </CheckRow>
                            <CheckRow checked={showTilePrices} onChange={setShowTilePrices}>
                                {localizeWithFallback('memenu.settings.other.catalog.show.prices', 'Show prices on catalog items')}
                            </CheckRow>
                            <label className="nitro-user-settings__field">
                                <span className="nitro-user-settings__label">
                                    {localizeWithFallback('memenu.settings.other.catalog.grid.density', 'Catalog item size')}
                                </span>
                                <select
                                    value={catalogGridDensity}
                                    onChange={(event) => setCatalogGridDensity(event.target.value as 'compact' | 'standard' | 'large')}
                                >
                                    <option value="compact">{localizeWithFallback('generic.compact', 'Compact')}</option>
                                    <option value="standard">{localizeWithFallback('generic.standard', 'Standard')}</option>
                                    <option value="large">{localizeWithFallback('generic.large', 'Large')}</option>
                                </select>
                            </label>
                        </div>
                    </>
                )}
                {currentTab === 'privacy' && (
                    <>
                        <div className="nitro-user-settings__section">
                            <span className="nitro-user-settings__section-title">{localizeWithFallback('privacy.settings.online.title', 'Online status')}</span>
                            <p className="nitro-user-settings__note">
                                {localizeWithFallback('settings.privacy.online_status_description', 'Who can see your online status:')}
                            </p>
                            <CheckRow
                                checked={userSettings.onlineStatusVisible}
                                name="online-status-visibility"
                                type="radio"
                                onChange={() => processAction('online_status_visible', true)}
                            >
                                {localizeWithFallback('settings.privacy.everyone', 'Everyone')}
                            </CheckRow>
                            <CheckRow
                                checked={!userSettings.onlineStatusVisible}
                                name="online-status-visibility"
                                type="radio"
                                onChange={() => processAction('online_status_visible', false)}
                            >
                                {localizeWithFallback('settings.privacy.noone', 'Nobody')}
                            </CheckRow>
                        </div>
                        <div className="nitro-user-settings__section">
                            <span className="nitro-user-settings__section-title">
                                {localizeWithFallback('privacy.settings.follow.title', 'Follow settings')}
                            </span>
                            <CheckRow checked={userSettings.friendsCanFollow} onChange={(checked) => processAction('friends_can_follow', checked)}>
                                {localizeWithFallback('settings.privacy.follow_description', 'My friends can follow me from one room to another')}
                            </CheckRow>
                        </div>
                        <div className="nitro-user-settings__section">
                            <span className="nitro-user-settings__section-title">
                                {localizeWithFallback('privacy.settings.friend_requests.title', 'Friend requests')}
                            </span>
                            <CheckRow checked={userSettings.friendRequestsAllowed} onChange={(checked) => processAction('friend_requests_allowed', checked)}>
                                {localizeWithFallback('settings.privacy.friend_requests_description', `Other ${GetHotelName()}s can send me a friend request`)}
                            </CheckRow>
                        </div>
                        <div className="nitro-user-settings__section">
                            <span className="nitro-user-settings__section-title">
                                {localizeWithFallback('privacy.settings.profile.title', 'Pagina del profilo')}
                            </span>
                            <p className="nitro-user-settings__note">
                                {localizeWithFallback('settings.privacy.profile_page_description', 'Chi può vedere la mia pagina di profilo')}
                            </p>
                            <CheckRow
                                checked={userSettings.profileVisible}
                                name="profile-visibility"
                                type="radio"
                                onChange={() => processAction('profile_visible', true)}
                            >
                                {localizeWithFallback('settings.privacy.everyone', 'Tutti')}
                            </CheckRow>
                            <CheckRow
                                checked={!userSettings.profileVisible}
                                name="profile-visibility"
                                type="radio"
                                onChange={() => processAction('profile_visible', false)}
                            >
                                {localizeWithFallback('settings.privacy.noone', 'Nessuno')}
                            </CheckRow>
                        </div>
                    </>
                )}
            </NitroCardContentView>
            <div className="nitro-user-settings__links">
                <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('avatar-editor/show')}>
                    {localizeWithFallback('usersettings.link.avatar', 'Avatar')}
                </button>
                <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('user-account-settings/show')}>
                    {localizeWithFallback('usersettings.link.account', 'Account')}
                </button>
                <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('translation-settings/toggle')}>
                    {localizeWithFallback('purse.settings.translate', 'Translate')}
                </button>
                <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('discord-settings/toggle')}>
                    {localizeWithFallback('usersettings.link.discord', 'Discord')}
                </button>
                {GetConfigurationValue<boolean>('user.custom.filter.enabled', true) && (
                    <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('word-filter/toggle')}>
                        {localizeWithFallback('word_filter.settings.title', 'Filtro parole')}
                    </button>
                )}
                {canReopenSetup && (
                    <button className="nitro-user-settings__pill" type="button" onClick={() => openLink('hotel-setup/show')}>
                        {localizeWithFallback('usersettings.link.setup', 'Riconfigura hotel')}
                    </button>
                )}
            </div>
        </NitroCardView>
    );
};
