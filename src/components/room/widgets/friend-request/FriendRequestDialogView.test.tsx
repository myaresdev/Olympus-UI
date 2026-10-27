/* @vitest-environment jsdom */

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessengerRequest } from '../../../../api';
import { FRIEND_REQUEST_HEAD_GAP, FriendRequestDialogView } from './FriendRequestDialogView';

const contextMenuProps = vi.fn();

vi.mock('../context-menu/ContextMenuView', () => ({
    ContextMenuView: (props: { children: React.ReactNode; classNames: string[] }) => {
        contextMenuProps(props);

        return <div className={props.classNames.join(' ')}>{props.children}</div>;
    }
}));
vi.mock('../../../../common', () => ({
    Button: ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => <button type="button" onClick={onClick}>{children}</button>
}));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    LocalizeText: (key: string, _parameters?: string[], replacements?: string[]) => (replacements ? `${key}:${replacements.join(',')}` : key)
}));

const request = { id: 1, requesterUserId: 42, name: 'prova' } as MessengerRequest;

describe('FriendRequestDialogView', () => {
    afterEach(() => cleanup());

    it('hangs a flat bubble over the sender head and answers the request', () => {
        const requestResponse = vi.fn();
        const hideFriendRequest = vi.fn();
        const { container, getByText } = render(
            <FriendRequestDialogView roomIndex={3} request={request} hideFriendRequest={hideFriendRequest} requestResponse={requestResponse} />
        );

        expect(contextMenuProps).toHaveBeenCalledWith(expect.objectContaining({ objectId: 3, headGap: FRIEND_REQUEST_HEAD_GAP, classNames: ['flat-menu', 'friend-request-bubble'] }));
        expect(container).toHaveTextContent('widget.friendrequest.from:prova');

        fireEvent.click(getByText('widget.friendrequest.accept'));
        fireEvent.click(getByText('widget.friendrequest.decline'));
        fireEvent.click(container.querySelector('.friend-request-bubble__close'));

        expect(requestResponse).toHaveBeenNthCalledWith(1, 42, true);
        expect(requestResponse).toHaveBeenNthCalledWith(2, 42, false);
        expect(hideFriendRequest).toHaveBeenCalledWith(42);
    });
});
