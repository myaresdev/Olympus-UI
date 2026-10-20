import { DesktopViewComposer } from '@olympus/renderer';
import { SendMessageComposer } from '../SendMessageComposer';

export function GoToDesktop(): void {
    SendMessageComposer(new DesktopViewComposer());
}
