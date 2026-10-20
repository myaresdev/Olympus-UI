import { MessengerThreadChat } from '../../../../../api';

export type MessageStatusName = 'sent' | 'delivered' | 'read';

export interface MessageStatusPresentation
{
    name: MessageStatusName;
    ticks: string;
    isRead: boolean;
}

/* WhatsApp grammar: one tick sent, two ticks delivered, two coloured ticks read. */
export const getMessageStatusPresentation = (status: number): MessageStatusPresentation =>
{
    if(status === MessengerThreadChat.READ) return { name: 'read', ticks: '✓✓', isRead: true };
    if(status === MessengerThreadChat.DELIVERED) return { name: 'delivered', ticks: '✓✓', isRead: false };

    return { name: 'sent', ticks: '✓', isRead: false };
};
