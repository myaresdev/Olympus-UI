import { FC, useSyncExternalStore } from 'react';
import { PluginUiSlotName, pluginUiStore } from '../../api/plugin-ui/PluginUiStore';
import { WidgetErrorBoundary } from '../../common/error-boundary/WidgetErrorBoundary';

interface PluginUiSlotViewProps {
    slot: PluginUiSlotName;
    className?: string;
}

/**
 * A place where emulator plugins may show their own interface. Renders nothing at all while no
 * loaded module uses the slot; a module that crashes takes only itself away.
 */
export const PluginUiSlotView: FC<PluginUiSlotViewProps> = ({ slot, className }) => {
    const modules = useSyncExternalStore(pluginUiStore.subscribe, pluginUiStore.getSnapshot);
    const shown = modules.filter((module) => module.slots[slot]);

    if (!shown.length) return null;

    return (
        <div className={className} data-plugin-ui-slot={slot}>
            {shown.map((module) => {
                const View = module.slots[slot];

                return (
                    <WidgetErrorBoundary key={module.id} name={`PluginUi:${module.id}`}>
                        <View />
                    </WidgetErrorBoundary>
                );
            })}
        </div>
    );
};
