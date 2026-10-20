import { cleanup, render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AVATAR_BOX_HEAD_TOP } from './AvatarBezelMenu';
import { AvatarInfoWidgetNameView, NAME_BUBBLE_DROP, NAME_BUBBLE_GAP } from './AvatarInfoWidgetNameView';

afterEach(() => cleanup());

vi.mock('@olympus/renderer', () => ({
    GetSessionDataManager: () => ({ userId: 1 })
}));

vi.mock('../../../../../api', () => ({
    MessengerFriend: { RELATIONSHIP_BOBBA: 3, RELATIONSHIP_HEART: 1, RELATIONSHIP_SMILE: 2 },
    SanitizeHtml: (text: string) => text
}));

vi.mock('../../context-menu/ContextMenuView', () => ({
    ContextMenuView: ({
        children,
        classNames = [],
        headGap,
        tallAvatarOffset
    }: {
        children: ReactNode;
        classNames?: string[];
        headGap?: number;
        tallAvatarOffset?: number;
    }) => (
        <div className={classNames.join(' ')} data-head-gap={headGap} data-tall-avatar-offset={tallAvatarOffset}>
            {children}
        </div>
    )
}));

const nameInfo = { category: 1, id: 42, isFriend: false, name: 'MyAres', relationshipStatus: 0, roomIndex: 7, userType: 1 } as any;

describe('AvatarInfoWidgetNameView', () => {
    it('rests the pill a few px above the drawn head, not on the top of the bounding box', () => {
        render(<AvatarInfoWidgetNameView nameInfo={nameInfo} onClose={vi.fn()} />);

        const pill = document.querySelector('.name-only');

        expect(NAME_BUBBLE_DROP).toBeGreaterThan(15);
        expect(NAME_BUBBLE_DROP).toBeLessThan(AVATAR_BOX_HEAD_TOP);
        expect(pill).toHaveAttribute('data-tall-avatar-offset', String(NAME_BUBBLE_DROP));
        expect(pill).toHaveAttribute('data-head-gap', String(NAME_BUBBLE_GAP));
        expect(pill.textContent).toBe('MyAres');
    });
});
