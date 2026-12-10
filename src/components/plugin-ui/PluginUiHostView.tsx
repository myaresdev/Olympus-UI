import { PluginUiFileEvent, PluginUiMessageEvent, PluginUiModulesEvent, PluginUiRequestComposer } from '@olympus/renderer';
import { FC, useEffect } from 'react';
import { pluginUiEnvironment as browser, pluginUiStore, SendMessageComposer } from '../../api';
import { PluginUiEnvironment } from '../../api/plugin-ui/PluginUiStore';
import { useConnectionState, useMessageEvent } from '../../hooks';
import { PluginUiSlotView } from './PluginUiSlotView';
import { PluginUiWindowView } from './PluginUiWindowView';

const pluginUiEnvironment: PluginUiEnvironment = { ...browser, Window: PluginUiWindowView };

/**
 * Asks the emulator for the interfaces its plugins carry, once per login, and feeds what comes
 * back to the store. A lost connection takes the modules away and the login that follows asks
 * again: the emulator may have restarted with other plugins, and a plugin knows nothing of the
 * old connection. A module shows up where a PluginUiSlotView is; the one here is for the windows,
 * which place themselves: it takes no room in the page.
 */
export const PluginUiHostView: FC<{}> = () => {
    const { authenticated } = useConnectionState();

    useMessageEvent<PluginUiFileEvent>(PluginUiFileEvent, (event) => {
        const parser = event.getParser();

        pluginUiStore.addFile(parser.moduleId, parser.name, parser.contentType, parser.base64);
    });

    useMessageEvent<PluginUiModulesEvent>(PluginUiModulesEvent, (event) => {
        void pluginUiStore.setModules(event.getParser().modules, pluginUiEnvironment);
    });

    useMessageEvent<PluginUiMessageEvent>(PluginUiMessageEvent, (event) => {
        const parser = event.getParser();

        pluginUiStore.receive(parser.moduleId, parser.text, pluginUiEnvironment);
    });

    useEffect(() => {
        if (!authenticated) return;

        SendMessageComposer(new PluginUiRequestComposer());

        return () => pluginUiStore.clear(pluginUiEnvironment);
    }, [authenticated]);

    return <PluginUiSlotView slot="window" className="contents" />;
};
