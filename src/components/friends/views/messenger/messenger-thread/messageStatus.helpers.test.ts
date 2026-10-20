import { describe, expect, it } from 'vitest';
import { MessengerThreadChat } from '../../../../../api';
import { getMessageStatusPresentation } from './messageStatus.helpers';

describe('getMessageStatusPresentation', () =>
{
    it('renders one muted tick for a sent message', () =>
    {
        expect(getMessageStatusPresentation(MessengerThreadChat.SENT)).toEqual({ name: 'sent', ticks: '✓', isRead: false });
    });

    it('renders two grey ticks for a delivered message', () =>
    {
        expect(getMessageStatusPresentation(MessengerThreadChat.DELIVERED)).toEqual({ name: 'delivered', ticks: '✓✓', isRead: false });
    });

    it('renders two blue ticks for a read message', () =>
    {
        expect(getMessageStatusPresentation(MessengerThreadChat.READ)).toEqual({ name: 'read', ticks: '✓✓', isRead: true });
    });
});
