import { NitroLogger, PluginUiSendComposer } from '@olympus/renderer';
import * as React from 'react';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { takeRoomKeyboard } from '../utils/RoomKeyboard';
import { PluginUiEnvironment } from './PluginUiStore';

/*
 * The browser and the game socket, as the store of plugin interfaces uses them. The window is not
 * here: it is one of the client's components, and whoever draws the interfaces adds it
 * (PluginUiHostView).
 */
export const pluginUiEnvironment: Omit<PluginUiEnvironment, 'Window'> = {
    React,
    // the address is a blob made from what the emulator sent: there is nothing for the bundler to resolve
    importModule: (url) => import(/* @vite-ignore */ url),
    createUrl: (content, contentType) => URL.createObjectURL(new Blob([content], { type: contentType })),
    revokeUrl: (url) => URL.revokeObjectURL(url),
    send: (moduleId, text) => SendMessageComposer(new PluginUiSendComposer(moduleId, text)),
    takeKeyboard: takeRoomKeyboard,
    warn: (message, error) => (error === undefined ? NitroLogger.warn(message) : NitroLogger.warn(message, error))
};
