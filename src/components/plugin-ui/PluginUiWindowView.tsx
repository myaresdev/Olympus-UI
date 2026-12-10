import { FC } from 'react';
import { PluginUiWindowProps } from '../../api/plugin-ui/PluginUiStore';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';

const DEFAULT_WIDTH = 520;
const MIN_WIDTH = 280;
const MAX_WIDTH = 960;

/**
 * The window an emulator plugin's interface is drawn in (host.Window): the client's card, with
 * the flat theme, the title bar that drags it and the close button. Where the user leaves it is
 * remembered for each module, like any other window.
 */
export const PluginUiWindowView: FC<PluginUiWindowProps & { moduleId: string }> = ({ moduleId, title, width, onClose, children }) => {
    const wide = Number.isFinite(width) ? Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width))) : DEFAULT_WIDTH;

    return (
        <NitroCardView
            className="plugin-ui-window ui-flat min-w-0"
            style={{ width: wide, maxHeight: 'min(86vh, 720px)' }}
            theme="primary-slim"
            uniqueKey={`plugin-ui-${moduleId}`}
        >
            <NitroCardHeaderView headerText={typeof title === 'string' ? title : ''} onCloseClick={() => onClose?.()} />
            <NitroCardContentView gap={1}>{children}</NitroCardContentView>
        </NitroCardView>
    );
};
