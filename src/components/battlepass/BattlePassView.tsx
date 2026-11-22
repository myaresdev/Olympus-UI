import {
    AddLinkEventTracker,
    BattlePassAdminEvent,
    BattlePassEvent,
    ClaimBattlePassTierComposer,
    CreateLinkEvent,
    IBattlePassState,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RequestBattlePassComposer
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useState } from 'react';
import { FaCog } from 'react-icons/fa';
import { localizeWithFallback, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useHasPermission, useMessageEvent, useSessionInfo } from '../../hooks';
import { BattlePassContentView, battlePassClaimableTiers } from './BattlePassContentView';
import { BattlePassAdminData, BattlePassEditorView } from './BattlePassEditorView';

export const BattlePassView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [state, setState] = useState<IBattlePassState | null>(null);
    const [isEditorVisible, setIsEditorVisible] = useState(false);
    const [admin, setAdmin] = useState<BattlePassAdminData | null>(null);
    const { userFigure = '' } = useSessionInfo();
    // The server checks the same permission on every save: this only decides who sees the button.
    const canManage = useHasPermission('acc_battlepass_manage');

    useMessageEvent<BattlePassEvent>(
        BattlePassEvent,
        useCallback((event: BattlePassEvent) => {
            const parser = event.getParser();
            if (!parser) return;
            setState(parser.state);
        }, [])
    );

    useMessageEvent<BattlePassAdminEvent>(
        BattlePassAdminEvent,
        useCallback((event: BattlePassAdminEvent) => {
            const parser = event.getParser();
            if (!parser) return;
            setAdmin({ result: parser.result, seasons: parser.seasons });
        }, [])
    );

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 3 || parts[2] !== 'battlepass') return;

                switch (parts[1]) {
                    case 'open':
                        setIsVisible(true);
                        return;
                    case 'close':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prevValue) => !prevValue);
                        return;
                }
            },
            eventUrlPrefix: 'habboUI/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    // Online time keeps ticking server-side, so every opening asks for a fresh state.
    useEffect(() => {
        if (!isVisible) return;
        SendMessageComposer(new RequestBattlePassComposer());
    }, [isVisible]);

    const claim = useCallback((level: number, premium: boolean) => {
        SendMessageComposer(new ClaimBattlePassTierComposer(level, premium));
    }, []);

    // The server answers every claim with the full state, so the claims can be fired back to back.
    const claimAll = useCallback(() => {
        if (!state?.active) return;

        for (const tier of battlePassClaimableTiers(state)) SendMessageComposer(new ClaimBattlePassTierComposer(tier.level, tier.premium));
    }, [state]);

    // The editor asks for the lists when it mounts: dropping the old answer keeps a stale outcome off the screen.
    const openEditor = useCallback(() => {
        setAdmin(null);
        setIsEditorVisible(true);
    }, []);

    return (
        <>
            {isVisible && (
                <NitroCardView className="battlepass-window min-w-0" theme="primary-slim" uniqueKey="battlepass">
                    <NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>
                        <div className="battlepass-header-brand">
                            <span className="battlepass-header-title">{localizeWithFallback('battlepass.title', 'Battle Pass')}</span>
                            {canManage && (
                                <button type="button" className="ui-pill ui-pill--sm battlepass-header-manage" onClick={openEditor}>
                                    <FaCog />
                                    {localizeWithFallback('battlepass.editor.manage', 'Gestisci')}
                                </button>
                            )}
                        </div>
                    </NitroCardHeaderView>
                    <NitroCardContentView gap={1}>
                        <BattlePassContentView state={state} figure={userFigure} onClaim={claim} onClaimAll={claimAll} onLink={CreateLinkEvent} />
                    </NitroCardContentView>
                </NitroCardView>
            )}
            {isEditorVisible && canManage && <BattlePassEditorView admin={admin} onClose={() => setIsEditorVisible(false)} />}
        </>
    );
};
