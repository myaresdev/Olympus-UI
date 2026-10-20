import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaDiscord } from 'react-icons/fa';
import { DiscordAvatarUrl, GetConfigurationValue, GetHotelName, localizeWithFallback, OpenUrl } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView, Text } from '../../common';
import { useDiscordLink } from '../../hooks';

interface DiscordServer {
    label: string;
    url: string;
}

const getDiscordServers = (): DiscordServer[] => {
    const servers = GetConfigurationValue<DiscordServer[]>('discord.servers', []);

    if (!Array.isArray(servers)) return [];

    return servers.filter((server) => server && typeof server.url === 'string' && server.url.length > 0);
};

const ERROR_FALLBACKS: Record<string, string> = {
    not_configured: 'Il collegamento non è ancora attivo su questo hotel.',
    exchange_failed: 'Discord non ha confermato il collegamento. Riprova.',
    already_linked: 'Questo account Discord è già collegato a un altro utente.',
    storage: 'Errore nel salvataggio del collegamento.',
    popup_blocked: 'Il browser ha bloccato la finestra di Discord: consenti i popup e riprova.',
    access_denied: 'Hai annullato il collegamento su Discord.'
};

const errorText = (code: string) => localizeWithFallback(`discord.error.${code}`, ERROR_FALLBACKS[code] ?? 'Collegamento non riuscito.');

const DiscordButton: FC<{ label: string; disabled?: boolean; muted?: boolean; onClick: () => void }> = ({ label, disabled, muted, onClick }) => (
    <button
        type="button"
        disabled={disabled}
        className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-white shadow-[inset_0_2px_#ffffff26,inset_0_-2px_#0000001a] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default ${muted ? 'bg-[#4e5058] hover:bg-[#6d6f78]' : 'bg-[#5865F2] hover:bg-[#4752c4]'}`}
        onClick={onClick}
    >
        <FaDiscord />
        <Text bold className="text-white">
            {label}
        </Text>
    </button>
);

const ServerLink: FC<DiscordServer> = ({ label, url }) => <DiscordButton label={label || url} onClick={() => OpenUrl(url)} />;

const AccountSection: FC = () => {
    const { status, isLoaded, isBusy, error, canLink, link, unlink } = useDiscordLink();

    if (!isLoaded) {
        return (
            <Text small className="text-[var(--ui-text-muted)] px-1">
                {localizeWithFallback('discord.account.loading', 'Caricamento…')}
            </Text>
        );
    }

    if (!canLink && !status.linked) {
        return (
            <Text small className="text-[var(--ui-text-muted)] px-1">
                {localizeWithFallback('discord.account.unconfigured', "Il collegamento dell'account non è ancora attivo su questo hotel.")}
            </Text>
        );
    }

    return (
        <div className="flex flex-col gap-2">
            {status.linked ? (
                <div className="flex items-center gap-2 rounded-md border border-[var(--ui-border)] bg-[var(--ui-paper-2)] px-2 py-2">
                    <img alt="" src={DiscordAvatarUrl(status.discordId, status.avatar)} className="w-[32px] h-[32px] rounded-full shrink-0" />
                    <div className="flex flex-col leading-tight grow min-w-0">
                        <Text small className="text-[var(--ui-text-muted)]">
                            {localizeWithFallback('discord.account.linked_as', 'Collegato come')}
                        </Text>
                        <Text bold truncate className="text-[var(--ui-text)]">
                            {status.username || status.discordId}
                        </Text>
                    </div>
                    <DiscordButton muted disabled={isBusy} label={localizeWithFallback('discord.unlink', 'Scollega')} onClick={unlink} />
                </div>
            ) : (
                <>
                    <Text small className="text-[var(--ui-text-muted)] px-1">
                        {localizeWithFallback(
                            'discord.account.unlinked',
                            'Collega il tuo account Discord: ne verranno letti solo nome e avatar, niente messaggi né server.'
                        )}
                    </Text>
                    <DiscordButton disabled={isBusy} label={localizeWithFallback('discord.link', 'Collega Discord')} onClick={link} />
                </>
            )}
            {error && (
                <Text small className="text-[var(--ui-danger)] px-1">
                    {errorText(error)}
                </Text>
            )}
        </div>
    );
};

export const DiscordSettingsView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const { refresh } = useDiscordLink();

    useEffect(() => {
        if (isVisible) refresh();
    }, [isVisible, refresh]);

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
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
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'discord-settings/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    if (!isVisible) return null;

    const servers = getDiscordServers();
    const hotelName = GetHotelName();

    return (
        <NitroCardView className="discord-settings-window w-[390px]" theme="primary-slim" uniqueKey="discord-settings">
            <NitroCardHeaderView headerText={localizeWithFallback('discord.title', 'Discord')} onCloseClick={() => setIsVisible(false)} />

            <div className="relative flex items-center gap-3 px-3 py-3 bg-[linear-gradient(180deg,#5865F2_0%,#4752c4_100%)] text-white">
                <div className="flex items-center justify-center w-[44px] h-[44px] shrink-0 rounded-full bg-white/20 border-2 border-white/40">
                    <FaDiscord size={24} />
                </div>
                <div className="flex flex-col leading-tight">
                    <Text bold className="text-white text-[15px]">
                        {localizeWithFallback('discord.header', `${hotelName} su Discord`)}
                    </Text>
                    <Text small className="text-white/80">
                        {localizeWithFallback('discord.subtitle', 'Unisciti ai server della community')}
                    </Text>
                </div>
            </div>

            <NitroCardContentView className="flex flex-col gap-2 text-[var(--ui-text)]">
                <Text small className="text-[var(--ui-text-muted)] uppercase tracking-wider px-1">
                    {localizeWithFallback('discord.account', 'Account')}
                </Text>
                <AccountSection />

                <Text small className="text-[var(--ui-text-muted)] uppercase tracking-wider px-1 pt-2">
                    {localizeWithFallback('discord.servers', 'Server Discord')}
                </Text>
                {servers.length === 0 ? (
                    <Text small className="text-[var(--ui-text-muted)] px-1">
                        {localizeWithFallback('discord.servers.empty', 'Nessun server configurato.')}
                    </Text>
                ) : (
                    <div className="flex flex-col gap-2">
                        {servers.map((server) => (
                            <ServerLink key={server.url} label={server.label} url={server.url} />
                        ))}
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};
