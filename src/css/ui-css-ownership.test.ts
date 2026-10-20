import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const readSource = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('UI CSS ownership', () => {
    it('keeps static widget styles in css files instead of React style tags', () => {
        const radioView = readSource('src/components/radio/RadioView.tsx');
        const toolbarView = readSource('src/components/toolbar/ToolbarView.tsx');
        const friendsBarView = readSource('src/components/friends/views/friends-bar/FriendsBarView.tsx');
        const wheelWinReveal = readSource('src/components/fortune-wheel/WheelWinReveal.tsx');
        const userIdentityView = readSource('src/common/UserIdentityView.tsx');
        const inventoryPrefixView = readSource('src/components/inventory/views/prefix/InventoryPrefixView.tsx');
        const bubbleHiddenView = readSource('src/components/nitrobubblehidden/NitrobubbleHiddenView.tsx');
        const prefixEffectsCss = readSource('src/css/common/PrefixEffects.css');
        const chatsCss = readSource('src/css/chat/Chats.css');

        expect(radioView).not.toContain('RADIO_STYLES');
        expect(toolbarView).not.toContain('TOOLBAR_STYLES');
        expect(toolbarView).not.toContain("backgroundPosition: '-25px -38px'");
        expect(toolbarView).toContain('airMeMenu');
        expect(friendsBarView).not.toContain('FRIENDBAR_STYLES');
        expect(wheelWinReveal).not.toContain('<style>');
        expect(userIdentityView).not.toContain('<style>');
        expect(inventoryPrefixView).not.toContain('<style>');
        expect(bubbleHiddenView).not.toContain('<style>');
        expect(bubbleHiddenView).not.toContain('dangerouslySetInnerHTML');
        expect(prefixEffectsCss).toContain('@keyframes prefix-pulse');
        expect(prefixEffectsCss).toContain('@keyframes prefix-sparkle');
        expect(chatsCss).toContain('.nitro-bubbles-hidden .newbubblehe');
    });

    it('keeps window-specific classes from repainting shared card chrome', () => {
        const groupCreatorView = readSource('src/components/groups/views/GroupCreatorView.tsx');
        const catalogView = readSource('src/components/catalog/CatalogView.tsx');
        const catalogAdminOfferEditView = readSource('src/components/catalog/views/admin/CatalogAdminOfferEditView.tsx');
        const catalogAdminPageEditView = readSource('src/components/catalog/views/admin/CatalogAdminPageEditView.tsx');
        const catalogAdminModalView = readSource('src/components/catalog/views/admin/CatalogAdminModalView.tsx');
        const catalogLayoutColorGroupingView = readSource('src/components/catalog/views/page/layout/CatalogLayoutColorGroupingView.tsx');
        const catalogLayoutSoundMachineView = readSource('src/components/catalog/views/page/layout/CatalogLayoutSoundMachineView.tsx');
        const catalogLayoutVipBuyView = readSource('src/components/catalog/views/page/layout/CatalogLayoutVipBuyView.tsx');
        const catalogLayoutMarketplaceItemView = readSource('src/components/catalog/views/page/layout/marketplace/CatalogLayoutMarketplaceItemView.tsx');
        const catalogLayoutTrophiesView = readSource('src/components/catalog/views/page/layout/CatalogLayoutTrophiesView.tsx');
        const getCatalogLayout = readSource('src/components/catalog/views/page/layout/GetCatalogLayout.tsx');
        const catalogCss = readSource('src/css/catalog/CatalogView.css');
        const inventoryCss = readSource('src/css/inventory/InventoryView.css');
        const friendsCss = readSource('src/css/friends/FriendsView.css');
        const roomSettingsCss = readSource('src/css/theme/FlatRoomSettings.css');
        const indexCss = readSource('src/css/index.css');
        const modToolsCss = readSource('src/css/theme/FlatModTools.css');
        const wiredCss = readSource('src/css/WiredView.css');
        const modToolsView = readSource('src/components/mod-tools/ModToolsView.tsx');
        const modToolsRoomView = readSource('src/components/mod-tools/views/room/ModToolsRoomView.tsx');
        const modToolsTicketsView = readSource('src/components/mod-tools/views/tickets/ModToolsTicketsView.tsx');
        const modToolsUserView = readSource('src/components/mod-tools/views/user/ModToolsUserView.tsx');
        const inventoryView = readSource('src/components/inventory/InventoryView.tsx');
        const inventoryCategoryFilterView = readSource('src/components/inventory/views/InventoryCategoryFilterView.tsx');
        const navigatorView = readSource('src/components/navigator/NavigatorView.tsx');
        const navigatorRoomSettingsView = readSource('src/components/navigator/views/room-settings/NavigatorRoomSettingsView.tsx');
        const wiredBaseView = readSource('src/components/wired/views/WiredBaseView.tsx');
        const friendsCategoryManagerView = readSource('src/components/friends/views/friends-list/FriendsCategoryManagerView.tsx');
        const friendsListView = readSource('src/components/friends/views/friends-list/FriendsListView.tsx');
        const friendsListCss = readSource('src/components/friends/views/friends-list/FriendsListView.css');
        const friendsListRemoveConfirmationView = readSource('src/components/friends/views/friends-list/FriendsListRemoveConfirmationView.tsx');
        const friendsListRoomInviteView = readSource('src/components/friends/views/friends-list/FriendsListRoomInviteView.tsx');
        const friendsMessengerView = readSource('src/components/friends/views/messenger/FriendsMessengerView.tsx');
        const flatMessengerPhoneCss = readSource('src/css/theme/FlatMessengerPhone.css');
        const battlePassView = readSource('src/components/battlepass/BattlePassView.tsx');
        const helpView = readSource('src/components/help/HelpView.tsx');
        const userSettingsView = readSource('src/components/user-settings/UserSettingsView.tsx');
        const chatHistoryView = readSource('src/components/chat-history/ChatHistoryView.tsx');
        const chatHistoryCss = readSource('src/css/chat/ChatHistoryView.css');
        const battlePassCss = readSource('src/css/theme/FlatBattlePass.css');
        const userSettingsCss = readSource('src/css/theme/FlatUserSettings.css');
        const sanctionStatusView = readSource('src/components/help/views/SanctionStatusView.tsx');
        const mentionsView = readSource('src/components/mentions/MentionsView.tsx');
        const translationSettingsView = readSource('src/components/translation/TranslationSettingsView.tsx');
        const userAccountSettingsView = readSource('src/components/user-settings/UserAccountSettingsView.tsx');
        const hcCenterView = readSource('src/components/hc-center/HcCenterView.tsx');
        const inventoryFurnitureDeletePanel = readSource('src/components/inventory/views/furniture/InventoryFurnitureDeletePanel.tsx');

        expect(groupCreatorView).not.toContain('border border-[solid] border-[#283F5D]');
        expect(catalogView).not.toContain('habbo-swf-window');
        expect(catalogAdminModalView).toContain('createPortal');
        expect(catalogAdminModalView).toContain('nitro-card-shell');
        expect(catalogAdminModalView).toContain('fixed inset-0 z-[1000]');
        expect(catalogAdminModalView).toContain('max-w-[calc(100vw-16px)]');
        expect(catalogAdminModalView).toContain('max-h-[calc(100vh-16px)]');
        expect(catalogAdminModalView).toContain('overflow-hidden');
        expect(catalogCss).toContain('.nitro-catalog-admin-form-scroll');
        expect(catalogAdminOfferEditView).not.toContain('style={ { zIndex: 1000 } }');
        expect(catalogAdminOfferEditView).not.toContain('border-2 border-card-grid-item-border rounded px-2 py-1 bg-white');
        expect(catalogAdminOfferEditView).not.toContain('bg-white rounded border-2 border-card-grid-item-border p-2.5');
        expect(catalogAdminOfferEditView).toContain('nitro-catalog-admin-input');
        expect(catalogAdminOfferEditView).toContain('nitro-catalog-admin-form-sheet');
        expect(catalogAdminOfferEditView).toContain('<CatalogAdminModalView');
        expect(catalogAdminOfferEditView).toContain('widthClassName="w-[500px]"');
        expect(catalogLayoutColorGroupingView).not.toContain('style={ { maxHeight: 154 } }');
        expect(catalogLayoutSoundMachineView).not.toContain('style={ { height: 140 } }');
        expect(catalogLayoutVipBuyView).not.toContain("backgroundSize: 'contain'");
        expect(catalogLayoutMarketplaceItemView).not.toContain('style={ { width: 40, height: 40 } }');
        expect(catalogLayoutTrophiesView).not.toContain("boxShadow: '0 0 8px");
        expect(catalogLayoutTrophiesView).not.toContain('background: trophyText.length');
        expect(catalogLayoutTrophiesView).toContain('nitro-catalog-trophy-inscription');
        expect(catalogAdminPageEditView).toContain('<CatalogAdminModalView');
        expect(catalogAdminPageEditView).toContain('widthClassName="w-[540px]"');
        expect(catalogAdminPageEditView).toContain('nitro-catalog-admin-form-sheet');
        expect(catalogAdminPageEditView).not.toContain('border-2 border-card-grid-item-border rounded px-2 py-1 bg-white');
        expect(catalogAdminPageEditView).toContain('nitro-catalog-admin-input');
        expect(getCatalogLayout).not.toContain('custom_prefix');
        expect(getCatalogLayout).not.toContain('CatalogLayoutCustomPrefixView');
        expect(catalogCss).toContain('.nitro-catalog-window :where(.bg-white, .bg-gray-50, .bg-card-grid-item)');
        expect(catalogCss).toContain('.nitro-catalog-window :where(input, select, textarea)');
        expect(catalogCss).toContain('.nitro-catalog-window :where(.text-muted, .text-dark)');
        expect(catalogCss).toContain('.nitro-catalog-admin-body :where(.uppercase.font-bold)');
        expect(catalogCss).toContain('.nitro-catalog-admin-input');
        expect(catalogCss).toContain('.nitro-catalog-admin-form-sheet');
        expect(catalogCss).toContain('.nitro-catalog-admin-form-section');
        expect(catalogCss).toContain('.nitro-catalog-admin-button.is-primary');
        expect(catalogCss).toContain('.nitro-catalog-trophy-inscription.has-text');
        expect(catalogCss).toContain('.nitro-catalog-marketplace-item-icon');
        expect(catalogCss).toContain('.nitro-catalog-vip-hc-banner');
        expect(inventoryCategoryFilterView).not.toContain('style={ { width: currentTab === TAB_BADGES');
        expect(inventoryCategoryFilterView).toContain('nitro-inventory-filter-bar');
        expect(inventoryCss).toContain('.nitro-inventory-window .nitro-inventory-filter-bar.is-badges');
        expect(inventoryCss).toContain('.nitro-inventory-window :where(.bg-card-grid-item, .bg-white, .bg-light, .bg-muted)');
        expect(inventoryCss).toContain('.nitro-inventory-window :where(input, select, textarea)');
        expect(friendsCategoryManagerView).not.toContain('style={ { width: 270, minWidth: 270 } }');
        expect(friendsListRemoveConfirmationView).not.toContain('style={ { width: 270, height: 225');
        expect(friendsListRoomInviteView).not.toContain('style={ { width: 270, height: 225');
        expect(friendsCss).toContain('.nitro-friends-category-manager :where(input, select, textarea)');
        expect(friendsCss).toContain('width: 270px;');
        expect(roomSettingsCss).toContain('.nitro-room-settings');
        // Checkboxes/radios are excluded from the text-input skin: its
        // `background` shorthand would wipe the @tailwindcss/forms check glyph.
        expect(roomSettingsCss).toContain(':where(input:not([type="checkbox"]):not([type="radio"]), select, textarea)');
        expect(indexCss).not.toContain(".nitro-wired :where(select, input[type='text'], input[type='number'], textarea)");
        // Wired form controls take the shared flat skin (ui-flat--forms) instead of a per-window repaint.
        expect(wiredCss).not.toContain(".nitro-wired :where(select, input[type='text'], input[type='number'], textarea)");
        expect(wiredBaseView).toContain('className="nitro-wired ui-flat ui-flat--forms"');
        expect(wiredCss).toContain('.nitro-wired__variable-picker-portal');
        // Text fields only: a checkbox is not a text field, and the mod tool used to paint it as one.
        expect(indexCss).not.toContain('mod-tools');
        expect(modToolsCss).toContain(".nitro-mod-tools-window :where(input:not([type='checkbox']):not([type='radio']), select, textarea)");
        expect(modToolsCss).not.toContain('.nitro-mod-tools-window :where(input, select, textarea)');
        // The flat mod tools carry no Tailwind colour utilities, so there is nothing left to repaint.
        expect(modToolsCss).not.toContain('.bg-white');
        expect(wiredCss).toContain('.nitro-wired__body');
        expect(wiredCss).toContain('overflow-y: auto');
        // NitroCardView scales the whole window with `zoom`; a viewport clamp on the
        // window would hide its natural size from that measurement (WindowViewportClamp.test.ts).
        expect(modToolsView).not.toContain('calc(100vw');
        expect(modToolsRoomView).not.toContain('calc(100vw');
        expect(modToolsTicketsView).not.toContain('calc(100vw');
        expect(modToolsUserView).not.toContain('calc(100vw');
        expect(inventoryView).not.toContain('calc(100vw');
        expect(navigatorView).not.toContain('calc(100vw');
        expect(navigatorRoomSettingsView).not.toContain('calc(100vw');
        expect(wiredBaseView).not.toContain('calc(100vh');
        // Not NitroCardView windows: these fixed-layout panels keep their own viewport clamp.
        expect(friendsListCss).toContain('max-width: min(230px, calc(100vw - 16px));');
        // The messenger is a pear phone: zoomed to the viewport by useWindowFitZoom, never clamped.
        expect(friendsMessengerView).toContain(
            '<PearPhoneShell phoneRef={phoneRef} zoom={zoom} variant="messenger" className="nitro-messenger-phone" onHome={() => openPearPhoneApp(\'home\')}>'
        );
        expect(flatMessengerPhoneCss).not.toContain('calc(100vw');
        expect(flatMessengerPhoneCss).not.toContain('calc(100vh');
        expect(battlePassView).not.toContain('calc(100vw');
        expect(helpView).not.toContain('calc(100vw');
        expect(userSettingsView).not.toContain('calc(100vw');
        expect(chatHistoryView).toContain('nitro-chat-history');
        expect(chatHistoryView).not.toContain("style={{ flex: 1, overflowY: 'auto'");
        expect(chatHistoryCss).toContain('.nitro-chat-history-scroll');
        expect(battlePassCss).toContain('.nitro-card-shell.battlepass-window');
        expect(userSettingsCss).toContain('.nitro-card-shell.nitro-user-settings');
        expect(sanctionStatusView).not.toContain('calc(100vw');
        expect(mentionsView).not.toContain('calc(100vw');
        expect(translationSettingsView).not.toContain('calc(100vw');
        expect(userAccountSettingsView).not.toContain('calc(100vw');
        expect(hcCenterView).not.toContain('calc(100vw');
        expect(inventoryFurnitureDeletePanel).not.toContain('calc(100vw');
        expect(inventoryFurnitureDeletePanel).not.toContain('NitroCardView');
    });

    it('lets the fullscreen battle pass body scroll instead of clipping the tier track', () => {
        const battlePassCss = readSource('src/css/theme/FlatBattlePass.css');

        expect(battlePassCss).toMatch(/\.battlepass-window \.nitro-card-content-shell \{[^}]*min-height: 0;/);
        expect(battlePassCss).toMatch(/\.battlepass-window \.battlepass-track \{[^}]*flex: 0 0 auto;/);
        expect(battlePassCss).toMatch(/\.battlepass-window \.battlepass-footer \{[^}]*flex: 0 0 auto;/);
    });
});
