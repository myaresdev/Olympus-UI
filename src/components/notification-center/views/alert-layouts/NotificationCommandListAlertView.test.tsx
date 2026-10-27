/* @vitest-environment jsdom */

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DispatchUiEvent, NotificationAlertItem } from '../../../../api';
import { NotificationCommandListAlertView } from './NotificationCommandListAlertView';

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    DispatchUiEvent: vi.fn(),
    LocalizeText: (key: string) => key
}));
vi.mock('../../../../common', () => ({
    LayoutNotificationAlertView: ({ title, children }: { title: string; children: React.ReactNode }) => <div><h3>{title}</h3>{children}</div>
}));

const item = { messages: ['Your Commands (4):\r:sit\r:ban <username>\r:alert <username> <message>\r:bankbalance\r'] } as NotificationAlertItem;

describe('NotificationCommandListAlertView', () => {
    afterEach(() => cleanup());

    it('shows category tabs with counts, filters by tab and by search, and inserts a command into the chat', () => {
        const { container, getByText, getByPlaceholderText } = render(<NotificationCommandListAlertView item={item} onClose={vi.fn()} />);

        expect(container.querySelector('h3')).toHaveTextContent('Comandi (4)');
        expect([...container.querySelectorAll('.command-list__tab')].map((tab) => tab.textContent)).toEqual(['Tutti i comandi4', 'Il mio avatar1', 'Banca e giochi1', 'Moderazione2']);
        expect(container.querySelectorAll('.command-list__row')).toHaveLength(4);

        fireEvent.click(getByText('Moderazione'));

        expect(container.querySelectorAll('.command-list__row')).toHaveLength(2);
        expect(container.querySelector('h3')).toHaveTextContent('Comandi (2/4)');

        fireEvent.change(getByPlaceholderText('Cerca un comando...'), { target: { value: 'message' } });

        expect(container.querySelectorAll('.command-list__row')).toHaveLength(1);

        fireEvent.click(container.querySelector('.command-list__row'));

        expect(vi.mocked(DispatchUiEvent)).toHaveBeenCalledWith(expect.objectContaining({ _chatMode: 'text', _userName: ':alert <username> <message> ' }));
    });
});
