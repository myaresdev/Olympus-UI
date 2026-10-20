import {
    AddLinkEventTracker,
    BattlePassEvent,
    ClaimBattlePassTierComposer,
    IBattlePassState,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    RequestBattlePassComposer
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useState } from 'react';
import { localizeWithFallback, SendMessageComposer } from '../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useMessageEvent } from '../../hooks';
import { BattlePassContentView, battlePassClaimableLevels } from './BattlePassContentView';

export const BattlePassView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [state, setState] = useState<IBattlePassState | null>(null);

    useMessageEvent<BattlePassEvent>(
        BattlePassEvent,
        useCallback((event: BattlePassEvent) => {
            const parser = event.getParser();
            if (!parser) return;
            setState(parser.state);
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

    const claim = useCallback((level: number) => {
        SendMessageComposer(new ClaimBattlePassTierComposer(level));
    }, []);

    // The server answers every claim with the full state, so the claims can be fired back to back.
    const claimAll = useCallback(() => {
        if (!state?.active) return;

        for (const level of battlePassClaimableLevels(state)) SendMessageComposer(new ClaimBattlePassTierComposer(level));
    }, [state]);

    if (!isVisible) return null;

    return (
        <NitroCardView className="battlepass-window min-w-0" theme="primary-slim" uniqueKey="battlepass">
            <NitroCardHeaderView headerText="" onCloseClick={() => setIsVisible(false)}>
                <div className="battlepass-header-brand">
                    <span className="battlepass-header-title">{localizeWithFallback('battlepass.title', 'Battle Pass')}</span>
                </div>
            </NitroCardHeaderView>
            <NitroCardContentView gap={1}>
                <BattlePassContentView state={state} onClaim={claim} onClaimAll={claimAll} />
            </NitroCardContentView>
        </NitroCardView>
    );
};
