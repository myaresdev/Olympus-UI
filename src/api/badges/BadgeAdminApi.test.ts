import { BadgeAdminRequestComposer, BadgeAdminSetRarityComposer, BadgeAdminUploadComposer, GetBadgeLeaderboardComposer } from '@olympus/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../olympus-renderer.mock';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { badgeCodeFromFileName, fetchBadgeAdminPage, isValidBadgeCode, setBadgeRarity, uploadBadge } from './BadgeAdminApi';

vi.mock('../nitro/SendMessageComposer', () => ({ SendMessageComposer: vi.fn() }));

const send = vi.mocked(SendMessageComposer);

const page = (query: string, filter: string, extra: object = {}) => ({
    query,
    filter,
    page: 0,
    pages: 1,
    total: 1,
    uploadEnabled: true,
    entries: [{ badgeCode: 'ADM', ownerCount: 2, autoRarity: 'mythical', manualRarity: '' }],
    ...extra
});

const replyPage = (data: object) => mockEventDispatcher.dispatchEvent({ type: 'BadgeAdminPageEvent', getParser: () => ({ data }) } as any);

const replyResult = (action: number, success: boolean, extra: object = {}) =>
    mockEventDispatcher.dispatchEvent({
        type: 'BadgeAdminResultEvent',
        getParser: () => ({ action, success, errorCode: '', errorMessage: '', badgeCode: 'ADM', manualRarity: '', ...extra })
    } as any);

describe('BadgeAdminApi', () => {
    beforeEach(() => send.mockClear());

    it('asks for a page and skips the reply to another search', async () => {
        const pending = fetchBadgeAdminPage(' adm ', 'owned', 2);

        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toBeInstanceOf(BadgeAdminRequestComposer);
        expect(send.mock.calls[0][0]).toMatchObject({ query: ' adm ', filter: 'owned', page: 2 });

        replyPage(page('other', 'owned', { total: 99 }));
        replyPage(page('adm', '', { total: 98 }));
        replyPage(page('adm', 'owned', { page: 1, pages: 2, total: 61 }));

        await expect(pending).resolves.toMatchObject({ query: 'adm', filter: 'owned', page: 1, total: 61 });
    });

    it('skips the reply to an older page of the same search', async () => {
        const pending = fetchBadgeAdminPage('', '', 2);

        replyPage(page('', '', { page: 1, pages: 5, total: 300 }));
        replyPage(page('', '', { page: 2, pages: 5, total: 300 }));

        await expect(pending).resolves.toMatchObject({ page: 2 });
    });

    it('saves a rarity, skips an upload result and reloads the cached leaderboard', async () => {
        const pending = setBadgeRarity('ADM', 'epic');

        expect(send.mock.calls[0][0]).toBeInstanceOf(BadgeAdminSetRarityComposer);
        expect(send.mock.calls[0][0]).toMatchObject({ badgeCode: 'ADM', rarity: 'epic' });

        replyResult(1, true);
        replyResult(0, true, { manualRarity: 'epic' });

        await expect(pending).resolves.toBe('epic');
        expect(send.mock.calls.some(([composer]) => composer instanceof GetBadgeLeaderboardComposer)).toBe(true);
    });

    it('clears a rarity with an empty one', async () => {
        const pending = setBadgeRarity('ADM', '');

        expect(send.mock.calls[0][0]).toMatchObject({ badgeCode: 'ADM', rarity: '' });

        replyResult(0, true);

        await expect(pending).resolves.toBe('');
    });

    it('surfaces the refusal of the plugin with its code', async () => {
        const pending = uploadBadge('ADM', new Uint8Array([0x89, 0x50]));

        expect(send.mock.calls[0][0]).toBeInstanceOf(BadgeAdminUploadComposer);
        expect(send.mock.calls[0][0]).toMatchObject({ badgeCode: 'ADM' });

        replyResult(1, false, { errorCode: 'code_taken', errorMessage: 'A badge with this code already exists.' });

        await expect(pending).rejects.toMatchObject({ code: 'code_taken', message: 'A badge with this code already exists.' });
    });

    it('resolves an upload with the stored code', async () => {
        const pending = uploadBadge('EVT_2026', new Uint8Array([1]));

        replyResult(1, true, { badgeCode: 'EVT_2026' });

        await expect(pending).resolves.toBe('EVT_2026');
    });

    it('accepts the codes the plugin accepts and proposes one from a file name', () => {
        expect(isValidBadgeCode('ACH_BasicClub1')).toBe(true);
        expect(isValidBadgeCode('A'.repeat(32))).toBe(true);
        expect(isValidBadgeCode('A'.repeat(33))).toBe(false);
        expect(isValidBadgeCode('')).toBe(false);
        expect(isValidBadgeCode('with space')).toBe(false);
        expect(isValidBadgeCode('CUSTAB12C-1')).toBe(false);

        expect(badgeCodeFromFileName('EVT_2026.gif')).toBe('EVT_2026');
        expect(badgeCodeFromFileName('my badge (1).png')).toBe('my_badge_1');
        expect(badgeCodeFromFileName(`${'x'.repeat(40)}.png`)).toBe('x'.repeat(32));
        expect(badgeCodeFromFileName('.png')).toBe('');
    });
});
