import { CreateLinkEvent, GetSessionDataManager } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaPaintBrush, FaTrashAlt } from 'react-icons/fa';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import { GetNickIconUrl } from '../../../../assets/images/user_custom/nick_icons';
import { UserIdentityView } from '../../../../common';
import { useInventoryNickIcons, useInventoryPrefixes, useNotification } from '../../../../hooks';
import { classNames, NitroButton } from '../../../../layout';

type InventoryIdentityTab = 'prefixes' | 'icons';

const ni = (key: string, fallback: string) => localizeWithFallback(`nickicon.${key}`, fallback);

export const InventoryPrefixView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [activeTab, setActiveTab] = useState<InventoryIdentityTab>('prefixes');
    const {
        prefixes = [],
        activePrefix = null,
        selectedPrefix = null,
        setSelectedPrefix = null,
        activatePrefix = null,
        deactivatePrefix = null,
        deletePrefix = null,
        activate = null,
        deactivate = null
    } = useInventoryPrefixes();
    const {
        nickIcons = [],
        activeNickIcon = null,
        selectedNickIcon = null,
        setSelectedNickIcon = null,
        activateNickIcon = null,
        deactivateNickIcon = null,
        activate: activateNickIcons = null,
        deactivate: deactivateNickIcons = null
    } = useInventoryNickIcons();
    const { showConfirm = null } = useNotification();
    const username = GetSessionDataManager()?.userName || ni('preview.name', 'Nome');
    const iconName = (icon: { iconKey: string; displayName: string }) => icon.displayName || icon.iconKey;

    const attemptDeletePrefix = () => {
        if (!selectedPrefix) return;

        const target = selectedPrefix;

        showConfirm(
            ni('inventory.prefix.delete', "Vuoi davvero eliminare il prefisso {%prefix%}? L'azione non si può annullare.").replace('%prefix%', () => target.text),
            () => deletePrefix(target.id),
            null,
            null,
            null,
            LocalizeText('inventory.delete.confirm_delete.title')
        );
    };

    useEffect(() => {
        if (!isVisible) return;

        const prefixVisibilityId = activate();
        const iconVisibilityId = activateNickIcons();

        return () => {
            deactivate(prefixVisibilityId);
            deactivateNickIcons(iconVisibilityId);
        };
    }, [isVisible, activate, activateNickIcons, deactivate, deactivateNickIcons]);

    useEffect(() => {
        setIsVisible(true);

        return () => setIsVisible(false);
    }, []);

    return (
        <div className="nitro-inventory-stage grid h-full grid-cols-12 gap-2">
            <div className="nitro-inventory-grid-pane relative flex flex-col col-span-6 gap-1 overflow-hidden">
                <div className="nitro-inventory-badge-filter">
                    <button type="button" className={classNames('nitro-inventory-chip', activeTab === 'prefixes' && 'is-active')} onClick={() => setActiveTab('prefixes')}>
                        {ni('inventory.tab.prefixes', 'Prefissi')} ({prefixes.length})
                    </button>
                    <button type="button" className={classNames('nitro-inventory-chip', activeTab === 'icons' && 'is-active')} onClick={() => setActiveTab('icons')}>
                        {ni('inventory.tab.icons', 'Icone')} ({nickIcons.length})
                    </button>
                    <button type="button" className="nitro-inventory-chip nitro-inventory-chip-create" onClick={() => CreateLinkEvent('customize/show')}>
                        <FaPaintBrush className="fa-icon text-[10px]" />
                        <span>{ni('inventory.customize', 'Personalizza')}</span>
                    </button>
                </div>
                {activeTab === 'prefixes' && !prefixes.length && <div className="nitro-inventory-prefix-empty">{ni('inventory.prefix.empty', 'Non hai ancora prefissi.')}</div>}
                {activeTab === 'prefixes' && !!prefixes.length && (
                    <div className="nitro-inventory-prefix-grid is-wide">
                        {prefixes.map((prefix) => (
                            <button
                                key={prefix.id}
                                type="button"
                                className={classNames('nitro-inventory-tile nitro-inventory-prefix-tile', selectedPrefix?.id === prefix.id && 'is-selected')}
                                onClick={() => setSelectedPrefix(prefix)}
                            >
                                <UserIdentityView
                                    className="nitro-inventory-prefix-text"
                                    prefixColor={prefix.color}
                                    prefixEffect={prefix.effect}
                                    prefixFont={prefix.font}
                                    prefixIcon={prefix.icon}
                                    prefixText={prefix.text}
                                    username=""
                                />
                                {prefix.active && <span className="nitro-inventory-prefix-tag">{ni('tag.active.m', 'Attivo')}</span>}
                            </button>
                        ))}
                    </div>
                )}
                {activeTab === 'icons' && !nickIcons.length && <div className="nitro-inventory-prefix-empty">{ni('inventory.icon.empty', 'Non hai ancora icone.')}</div>}
                {activeTab === 'icons' && !!nickIcons.length && (
                    <div className="nitro-inventory-prefix-grid">
                        {nickIcons.map((icon) => (
                            <button
                                key={icon.id}
                                type="button"
                                className={classNames('nitro-inventory-tile nitro-inventory-prefix-tile', selectedNickIcon?.id === icon.id && 'is-selected')}
                                title={iconName(icon)}
                                onClick={() => setSelectedNickIcon(icon)}
                            >
                                <img className="nitro-inventory-prefix-icon" src={GetNickIconUrl(icon.iconKey)} alt={iconName(icon)} />
                                {icon.active && <span className="nitro-inventory-prefix-tag">{ni('tag.active.f', 'Attiva')}</span>}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {activeTab === 'prefixes' && (
                <div className="nitro-inventory-preview-pane flex flex-col justify-between col-span-6">
                    <div className="flex flex-col gap-2 overflow-hidden">
                        <span className="nitro-inventory-badge-section-title truncate">{ni('inventory.prefix.active', 'Prefisso attivo')}</span>
                        {!!activePrefix && (
                            <div className="nitro-inventory-prefix-stage">
                                <UserIdentityView
                                    prefixColor={activePrefix.color}
                                    prefixEffect={activePrefix.effect}
                                    prefixFont={activePrefix.font}
                                    prefixIcon={activePrefix.icon}
                                    prefixText={activePrefix.text}
                                    username={username}
                                />
                            </div>
                        )}
                        {!activePrefix && <div className="nitro-inventory-prefix-stage is-empty">{ni('inventory.prefix.none', 'Nessun prefisso attivo')}</div>}
                    </div>
                    {!!selectedPrefix && (
                        <div className="nitro-inventory-preview-copy flex flex-col gap-2">
                            <div className="nitro-inventory-item-name nitro-inventory-badge-selected flex items-center gap-2 overflow-hidden">
                                <UserIdentityView
                                    prefixColor={selectedPrefix.color}
                                    prefixEffect={selectedPrefix.effect}
                                    prefixFont={selectedPrefix.font}
                                    prefixIcon={selectedPrefix.icon}
                                    prefixText={selectedPrefix.text}
                                    username={username}
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <NitroButton
                                    className={classNames('grow', selectedPrefix.active ? 'nitro-inventory-btn-sell' : 'nitro-inventory-btn-place')}
                                    onClick={() => (selectedPrefix.active ? deactivatePrefix() : activatePrefix(selectedPrefix.id))}
                                >
                                    {selectedPrefix.active ? ni('action.deactivate', 'Disattiva') : ni('action.activate', 'Attiva')}
                                </NitroButton>
                                {!selectedPrefix.active && (
                                    <NitroButton className="nitro-inventory-badge-action is-danger bg-danger! hover:bg-danger/80!" onClick={attemptDeletePrefix}>
                                        <FaTrashAlt className="fa-icon" />
                                    </NitroButton>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
            {activeTab === 'icons' && (
                <div className="nitro-inventory-preview-pane flex flex-col justify-between col-span-6">
                    <div className="flex flex-col gap-2 overflow-hidden">
                        <span className="nitro-inventory-badge-section-title truncate">{ni('inventory.icon.active', 'Icona attiva')}</span>
                        {!!activeNickIcon && (
                            <div className="nitro-inventory-prefix-stage">
                                <UserIdentityView nickIcon={activeNickIcon.iconKey} username={username} />
                            </div>
                        )}
                        {!activeNickIcon && <div className="nitro-inventory-prefix-stage is-empty">{ni('inventory.icon.none', 'Nessuna icona attiva')}</div>}
                    </div>
                    {!!selectedNickIcon && (
                        <div className="nitro-inventory-preview-copy flex flex-col gap-2">
                            <div className="nitro-inventory-item-name nitro-inventory-badge-selected flex items-center gap-2">
                                <img className="nitro-inventory-prefix-icon" src={GetNickIconUrl(selectedNickIcon.iconKey)} alt="" />
                                <span className="truncate grow">{iconName(selectedNickIcon)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <NitroButton
                                    className={classNames('grow', selectedNickIcon.active ? 'nitro-inventory-btn-sell' : 'nitro-inventory-btn-place')}
                                    onClick={() => (selectedNickIcon.active ? deactivateNickIcon() : activateNickIcon(selectedNickIcon.id))}
                                >
                                    {selectedNickIcon.active ? ni('action.deactivate', 'Disattiva') : ni('action.activate', 'Attiva')}
                                </NitroButton>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
