import { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { Base, Column, Text } from '../../common';
import { getDisconnectReasonKey, getReconnectPresentation, useConnectionState } from '../../hooks';

/** Used when the hotel texts lack the `disconnected.*` key. */
const DISCONNECT_FALLBACKS: Record<string, { title: string; info: string }> = {
    maintenance: { title: 'Pausa di manutenzione', info: "Stiamo lavorando all'hotel. Torna tra poco." },
    logged_out: { title: 'Disconnesso', info: 'Sei stato disconnesso.' },
    just_banned: { title: 'Sei stato bannato', info: "Il tuo account è stato bannato dall'hotel." },
    still_banned: { title: 'Sei ancora bannato', info: "Il tuo account è ancora bannato dall'hotel." },
    concurrent_login: { title: 'Accesso da un altro dispositivo', info: "Questa sessione è stata chiusa perché hai effettuato l'accesso altrove." },
    hotel_closed: { title: "L'hotel è chiuso", info: "L'hotel è chiuso in questo momento. Torna più tardi." },
    incorrect_password: { title: 'Password errata', info: 'Accedi di nuovo.' },
    idle: { title: 'Sessione inattiva', info: "Sei stato assente troppo a lungo, quindi l'hotel ha chiuso la tua sessione." },
    incompatible_client_version: { title: 'Versione non aggiornata', info: "Ricarica la pagina per ottenere l'ultima versione." },
    generic: { title: 'Disconnesso', info: 'Sei stato disconnesso. Riprova.' }
};

export const ReconnectView: FC<{}> = () => {
    const connectionState = useConnectionState();
    const { isReconnecting, hasFailed, attempt, maxAttempts } = getReconnectPresentation(connectionState);
    const disconnectReason = connectionState.disconnectReason;
    const wasKicked = connectionState.phase === 'disconnected' && disconnectReason !== undefined && disconnectReason !== null;

    if (wasKicked) {
        const key = getDisconnectReasonKey(disconnectReason);
        const fallback = DISCONNECT_FALLBACKS[key] ?? DISCONNECT_FALLBACKS.generic;

        return (
            <Column fullHeight position="fixed" className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                <Column alignItems="center" gap={3} className="p-6 rounded-xl bg-[#1a1a2e]/90 border border-white/10 shadow-2xl max-w-[400px]">
                    <Text fontSizeCustom={36} className="text-center text-red-500">
                        &#9888;
                    </Text>
                    <Text fontSizeCustom={18} variant="white" className="text-center font-semibold">
                        {localizeWithFallback(`disconnected.${key}`, fallback.title)}
                    </Text>
                    <Text fontSizeCustom={14} variant="white" className="text-center opacity-70">
                        {localizeWithFallback(`disconnected.info.${key}`, fallback.info)}
                    </Text>
                    <Base className="mt-2 flex gap-3">
                        <a
                            href={window.location.origin + '/'}
                            className="px-6 py-2 rounded-lg bg-[#3b82f6] text-white font-semibold cursor-pointer hover:bg-[#2563eb] transition-colors no-underline"
                        >
                            {localizeWithFallback('disconnected.back_to_hotel', "Torna all'hotel")}
                        </a>
                    </Base>
                </Column>
            </Column>
        );
    }

    if (!isReconnecting && !hasFailed) return null;

    return (
        <Column fullHeight position="fixed" className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <Column alignItems="center" gap={3} className="p-6 rounded-xl bg-[#1a1a2e]/90 border border-white/10 shadow-2xl max-w-[400px]">
                {isReconnecting && (
                    <>
                        <Base className="w-[48px] h-[48px] border-4 border-white/20 border-t-[#4dabf7] rounded-full animate-spin" />
                        <Text fontSizeCustom={18} variant="white" className="text-center font-semibold">
                            Connection lost
                        </Text>
                        <Text fontSizeCustom={14} variant="white" className="text-center opacity-70">
                            Reconnecting to server... (attempt {attempt}/{maxAttempts})
                        </Text>
                        <Base className="w-full h-[4px] rounded-full bg-white/10 overflow-hidden mt-1">
                            <Base
                                className="h-full bg-[#4dabf7] rounded-full transition-all duration-300"
                                style={{ width: `${maxAttempts > 0 ? (attempt / maxAttempts) * 100 : 0}%` }}
                            />
                        </Base>
                        <Text fontSizeCustom={12} variant="white" className="text-center opacity-50">
                            Please wait, your session will be restored automatically
                        </Text>
                    </>
                )}

                {hasFailed && (
                    <>
                        <Text fontSizeCustom={36} className="text-center text-red-500">
                            &#9888;
                        </Text>
                        <Text fontSizeCustom={18} variant="white" className="text-center font-semibold">
                            Session expired
                        </Text>
                        <Text fontSizeCustom={14} variant="white" className="text-center opacity-70">
                            Your session has expired. Please log in again to enter the hotel.
                        </Text>
                        <Base className="mt-2 flex gap-3">
                            <a
                                href={window.location.origin + '/'}
                                className="px-6 py-2 rounded-lg bg-[#3b82f6] text-white font-semibold cursor-pointer hover:bg-[#2563eb] transition-colors no-underline"
                            >
                                Back to Hotel
                            </a>
                        </Base>
                    </>
                )}
            </Column>
        </Column>
    );
};
