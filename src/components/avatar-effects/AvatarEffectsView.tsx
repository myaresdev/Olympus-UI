import {
    AddLinkEventTracker,
    GetConfiguration,
    GetLocalizationManager,
    ILinkEventTracker,
    loadGamedata,
    RemoveLinkEventTracker,
    RoomObjectVariable,
    RoomUnitEffectEvent
} from '@olympus/renderer';
import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { GetOwnRoomObject, GetRoomSession, localizeWithFallback } from '../../api';
import { useAvatarEffects, useMessageEvent } from '../../hooks';
import { AvatarPickerItem, AvatarPickerWindow, effectDisplayName, fillPlaceholders } from '../avatar-picker';

interface EffectMapEntry {
    id: string;
    lib: string;
    type: string;
    revision?: string | number;
}

const ENABLE_COMMAND = ':enable';

const readOwnEffect = (): number => GetOwnRoomObject()?.model?.getValue<number>(RoomObjectVariable.FIGURE_EFFECT) || 0;

/**
 * The activate packet only turns on effects the user owns (`users_effects`);
 * anything else goes through the stock `:enable N` command, the same channel
 * the hand items use. Turning off is one packet for both.
 */
export const AvatarEffectsView: FC<{}> = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [effects, setEffects] = useState<EffectMapEntry[]>([]);
    const [loadError, setLoadError] = useState<string>(null);
    const [selectedId, setSelectedId] = useState<number>(0);
    const [ownedOnly, setOwnedOnly] = useState(false);
    const [currentId, setCurrentId] = useState<number>(0);
    const { effects: ownedEffects, activeEffectType, activateEffect, isOwned } = useAvatarEffects();

    useEffect(() => {
        if (!isVisible) return;

        setCurrentId(readOwnEffect() || activeEffectType);
    }, [isVisible, activeEffectType]);

    useMessageEvent<RoomUnitEffectEvent>(RoomUnitEffectEvent, (event) => {
        const parser = event.getParser();

        if (parser.unitId !== GetRoomSession()?.ownRoomIndex) return;

        setCurrentId(parser.effectId);
    });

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
            eventUrlPrefix: 'avatar-effects/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        if (!isVisible || effects.length || loadError) return;

        const url = GetConfiguration().getValue<string>('avatar.effectmap.url');

        if (!url) {
            setLoadError(localizeWithFallback('avatar.effects.map.missing', 'Elenco degli effetti non configurato.'));
            return;
        }

        let cancelled = false;

        (async () => {
            try {
                // A single JSON file or a tiered directory of JSONC manifests: loadGamedata merges either.
                const json = await loadGamedata<{ effects?: EffectMapEntry[] }>(url);

                if (cancelled) return;

                const list: EffectMapEntry[] = Array.isArray(json?.effects)
                    ? json.effects.filter((e: EffectMapEntry) => e?.type === 'fx' && /^\d+$/.test(String(e.id)))
                    : [];

                list.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
                setEffects(list);
            } catch (error) {
                if (!cancelled) setLoadError(String((error as Error).message ?? error));
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isVisible, effects.length, loadError]);

    // The server is the authority on what is running: follow it when the window opens without a pick.
    useEffect(() => {
        if (isVisible && !selectedId && currentId) setSelectedId(currentId);
    }, [isVisible, selectedId, currentId]);

    const items = useMemo<AvatarPickerItem[]>(() => {
        const texts = GetLocalizationManager();
        const getValue = (key: string) => (texts.hasValue(key) ? texts.getValue(key, false) : '');

        return effects.map((effect) => {
            const id = parseInt(effect.id, 10);

            return { id, name: effectDisplayName(id, effect.lib, getValue) };
        });
    }, [effects]);

    const applySelectedEffect = useCallback(() => {
        if (!selectedId) return;

        if (isOwned(selectedId)) activateEffect(selectedId);
        else GetRoomSession()?.sendChatMessage(`${ENABLE_COMMAND} ${selectedId}`, 0, '');

        setIsVisible(false);
    }, [selectedId, isOwned, activateEffect]);

    const removeCurrentEffect = useCallback(() => {
        activateEffect(0);
        setSelectedId(0);
        setIsVisible(false);
    }, [activateEffect]);

    const onClose = useCallback(() => setIsVisible(false), []);

    if (!isVisible) return null;

    return (
        <AvatarPickerWindow
            className="avatar-effects-window"
            uniqueKey="avatar-effects"
            title={localizeWithFallback('product.type.effect', 'Effetto avatar')}
            items={items}
            loadError={loadError}
            selectedId={selectedId}
            onSelect={setSelectedId}
            activeId={currentId}
            countLabel={(shown, total) =>
                fillPlaceholders(
                    shown === total
                        ? localizeWithFallback('avatar.effects.count', '%count% effetti')
                        : localizeWithFallback('avatar.effects.count.filtered', '%shown% di %total%'),
                    { count: total, shown, total }
                )
            }
            activeBadge={localizeWithFallback('avatar.effects.badge.active', 'attivo')}
            ownedBadge={localizeWithFallback('avatar.effects.badge.owned', 'tuo')}
            ownedFilter={
                ownedEffects.length
                    ? {
                          label: fillPlaceholders(localizeWithFallback('avatar.effects.owned.only', 'Solo i miei (%count%)'), { count: ownedEffects.length }),
                          enabled: ownedOnly,
                          onToggle: () => setOwnedOnly((prev) => !prev),
                          isOwned
                      }
                    : null
            }
            previewEffect={selectedId}
            primary={{ label: localizeWithFallback('inventory.effects.activate', 'Usa effetto'), disabled: !selectedId, onClick: applySelectedEffect }}
            secondary={{ label: localizeWithFallback('avatar.effects.remove', 'Togli effetto'), disabled: !currentId, onClick: removeCurrentEffect }}
            onClose={onClose}
        />
    );
};
