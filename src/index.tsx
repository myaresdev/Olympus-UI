import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';
import { App } from './App';
import { startCreditsGuard } from './api/credits/useCreditsGuard';
import { renderCreditsTampered, verifyCredits } from './api/credits/verifyCredits';
import { getBootEmulatorUnreachable } from './api/setup/emulatorUnreachable';
import { bootUiTheme } from './api/ui-theme';
import { CREDITS_BADGE_ID, CreditsBadge } from './components/credits/CreditsBadge';
import { LoadingView } from './components/loading/LoadingView';
import { EmulatorUnreachableView } from './components/setup/EmulatorUnreachableView';
import { SetupView } from './components/setup/SetupView';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false
        }
    }
});

import './css/habbo/HabboTheme.css';
import './css/index.css';

import './css/backgrounds/BackgroundsView.css';
import './css/badges/BadgeLeaderboardView.css';
import './css/catalog/CatalogView.css';
import './css/catalog/CatalogExperience.css';
import './css/catalog/CatalogVipBuyView.css';
import './css/emustats/EmuStatsView.css';

import './css/chat/Chats.css';
import './css/chat/ChatHistoryView.css';
import './css/chat/ChatInputMentionSelectorView.css';
import './css/chat/ChatInputHabbiconSelectorView.css';
import './css/mentions/MentionToasts.css';

import './css/common/Buttons.css';
import './css/habbo/HabboSkin.css';
import './css/common/PrefixEffects.css';

import './css/forms/form_select.css';

import './css/friends/FriendsView.css';
import './css/fortune-wheel/FortuneWheelView.css';
import './css/groups/GroupView.css';

import './css/game-center/GameCenterView.css';

import './css/help/HelpView.css';
import './css/guide-tool/GuideToolView.css';

import './css/hotelview/HotelView.css';

import './css/login/LoginView.css';
import './css/setup/SetupView.css';

import './css/icons/icons.css';

import './css/inventory/InventoryView.css';

import './css/layout/LayoutTrophy.css';

import './css/nitrocard/NitroCardView.css';

import './css/notification/NotificationCenterView.css';
import './css/notification/HotelAlertToast.css';

import './css/radio/RadioView.css';

import './css/room/InfoStand.css';
import './css/room/RoomWidgets.css';

import './css/slider.css';

import './css/toolbar/ToolBar.css';
import './css/user-profile/UserProfileView.css';

import './css/widgets/FurnitureWidgets.css';
import './css/WiredView.css';
import './css/camera/CameraWidget.css';
import './css/catalog/CatalogGiftView.css';
import './css/navigator/NavigatorView.css';
import './css/theme/FlatTheme.css';
import './css/theme/FlatThemeModes.css';
import './css/theme/FlatThemeTransition.css';
import './css/theme/FlatSkin.css';
import './css/theme/FlatForms.css';
import './css/theme/FlatSmallWindows.css';
import './css/theme/FlatChrome.css';
import './css/theme/FlatDockIcons2x.css';
import './css/theme/FlatRoomCards.css';
import './css/theme/FlatPhotoViewer.css';
import './css/theme/FlatInterior.css';
import './css/theme/FlatCatalog.css';
import './css/theme/FlatInventory.css';
import './css/theme/FlatNavigator.css';
import './css/theme/FlatRoomInfo.css';
import './css/theme/FlatRoomSettings.css';
import './css/theme/FlatModTools.css';
import './css/theme/FlatFloorplan.css';
import './css/theme/FlatLoading.css';
import './css/theme/FlatInfoStand.css';
import './css/theme/FlatFurniStand.css';
import './css/theme/FlatBuildersTool.css';
import './css/theme/FlatAvatarBezel.css';
import './css/theme/FlatNameBubble.css';
import './css/theme/FlatContextMenu.css';
import './css/theme/FlatFriendRequest.css';
import './css/theme/FlatCommandList.css';
import './css/theme/FlatFriendsDock.css';
import './css/theme/FlatProfile.css';
import './css/theme/FlatGroupInfo.css';
import './css/theme/FlatGroupManager.css';
import './css/theme/FlatGroupMembers.css';
import './css/theme/FlatGroupForum.css';
import './css/theme/FlatAvatarEditor.css';
import './css/theme/FlatOlympusAbout.css';
import './css/theme/FlatPurse.css';
import './css/theme/FlatClientControls.css';
import './css/theme/FlatUserSettings.css';
import './css/theme/FlatWordFilter.css';
import './css/theme/FlatMentions.css';
import './css/theme/FlatBattlePass.css';
import './css/theme/FlatAchievements.css';
import './css/theme/FlatAvatarPicker.css';
import './css/theme/FlatMessengerPhone.css';
import './css/theme/FlatPearPhoneHome.css';
import './css/theme/FlatChatAttachments.css';
/* Last of the themes: on touch it overrides the per-window sizing above. */
import './css/theme/FlatMobileSheet.css';
import './css/theme/FlatCredits.css';

import './css/common/ClassicScrollbar.css';
import './css/theme/FlatScrollbar.css';

// Attribution gate: a bundle whose credits were edited or stripped does not
// mount at all, and one that loses the badge after boot is torn down.
if(!verifyCredits())
{
    renderCreditsTampered();
    throw new Error('Olympus UI: credits tampered');
}

document.documentElement.classList.add('has-classic-scrollbar');
bootUiTheme();

const bootProblem = getBootEmulatorUnreachable();
const root = createRoot(document.getElementById('root'));

startCreditsGuard({
    badgeId: CREDITS_BADGE_ID,
    onViolation: reason =>
    {
        console.error(`Olympus UI: credits ${ reason }`);
        root.unmount();
        renderCreditsTampered();
    }
});

root.render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <ErrorBoundary
                fallbackRender={({ error }) => (
                    <LoadingView
                        isError={true}
                        message={`Something went wrong.\n${(error as Error)?.message ?? 'Unknown error'}`}
                        homeUrl={window.location.origin + '/'}
                    />
                )}
            >
                {bootProblem ? <EmulatorUnreachableView problem={bootProblem} /> : (window as any).__olympusSetupPending ? <SetupView /> : <App />}
            </ErrorBoundary>
        </QueryClientProvider>
        <CreditsBadge />
    </StrictMode>
);
