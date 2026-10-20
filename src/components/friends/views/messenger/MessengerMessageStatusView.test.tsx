import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MessengerThreadChat } from '../../../../api';
import { MessengerMessageStatusView } from './MessengerMessageStatusView';

describe('MessengerMessageStatusView', () =>
{
    it('renders one neutral check for a sent message', () =>
    {
        const { container } = render(<MessengerMessageStatusView status={ MessengerThreadChat.SENT } />);

        expect(screen.getByLabelText('sent')).toBeInTheDocument();
        expect(container.querySelectorAll('.messenger-status-check')).toHaveLength(1);
        expect(container.querySelectorAll('.messenger-status-check.read')).toHaveLength(0);
    });

    it('renders two grey checks for a delivered message', () =>
    {
        const { container } = render(<MessengerMessageStatusView status={ MessengerThreadChat.DELIVERED } />);

        expect(screen.getByLabelText('delivered')).toBeInTheDocument();
        expect(container.querySelectorAll('.messenger-status-check')).toHaveLength(2);
        expect(container.querySelectorAll('.messenger-status-check.read')).toHaveLength(0);
    });

    it('renders two blue checks for a read message', () =>
    {
        const { container } = render(<MessengerMessageStatusView status={ MessengerThreadChat.READ } />);

        expect(screen.getByLabelText('read')).toBeInTheDocument();
        expect(container.querySelectorAll('.messenger-status-check')).toHaveLength(2);
        expect(container.querySelector('.messenger-message-status.read')).not.toBeNull();
    });
});
