import { CustomBadgeDeleteComposer, CustomBadgeSaveComposer, CustomBadgesRequestComposer, GetLocalizationManager } from '@olympus/renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockEventDispatcher } from '../../olympus-renderer.mock';
import { SendMessageComposer } from '../nitro/SendMessageComposer';
import { createCustomBadge, customBadgeUrl, deleteCustomBadge, fetchCustomBadges, isCustomBadgeCode, refreshCustomBadgeTexts, updateCustomBadge } from './CustomBadgeApi';

vi.mock('../nitro/SendMessageComposer', () => ({ SendMessageComposer: vi.fn() }));

const send = vi.mocked(SendMessageComposer);

/* The renderer mock keeps the constructor args as fields. */
type MockSave = { badgeId: string; name: string; description: string; png: Uint8Array };
type MockDelete = { badgeId: string };

const badge = (badgeId: string) => ({ badgeId, name: 'Nome', description: 'Desc', dateCreated: 100, dateEdit: 200 });

const replyList = (badges = [ badge('CUSTAB12C-1') ]) =>
    mockEventDispatcher.dispatchEvent({ type: 'CustomBadgesEvent', getParser: () => ({ max: 5, maxBadgeSizeBytes: 40960, price: 50, currencyType: 0, badges }) } as any);

const replyResult = (action: number, success: boolean, extra: Partial<{ errorCode: string; errorMessage: string; badge: ReturnType<typeof badge> }> = {}) =>
    mockEventDispatcher.dispatchEvent({
        type: 'CustomBadgeResultEvent',
        getParser: () => ({ action, success, errorCode: '', errorMessage: '', badge: badge(''), ...extra })
    } as any);

/* 1x1 transparent PNG */
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('CustomBadgeApi', () => {
    beforeEach(() => send.mockClear());

    it('lists the badges over the socket and resolves their gif through badge.asset.url', async () => {
        const pending = fetchCustomBadges();

        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toBeInstanceOf(CustomBadgesRequestComposer);

        replyList();

        const result = await pending;

        expect(result.max).toBe(5);
        expect(result.maxBadgeSizeBytes).toBe(40960);
        expect(result.priceBadge).toBe(50);
        expect(result.currencyType).toBe(0);
        expect(result.badgeWidth).toBe(40);
        expect(result.badges).toHaveLength(1);
        expect(result.badges[0]).toMatchObject({ badgeId: 'CUSTAB12C-1', badgeCode: 'CUSTAB12C-1', name: 'Nome', url: customBadgeUrl('CUSTAB12C-1') });
        expect(result.badges[0].url).toContain('CUSTAB12C-1');
    });

    it('decodes the base64 png into raw bytes and sends an empty id to create', async () => {
        const pending = createCustomBadge({ name: 'Nome', description: 'Desc', image: PNG_B64 });

        expect(send).toHaveBeenCalledTimes(1);
        const composer = send.mock.calls[0][0] as unknown as MockSave;
        expect(composer).toBeInstanceOf(CustomBadgeSaveComposer);
        expect(composer.badgeId).toBe('');
        expect(composer.name).toBe('Nome');
        expect(Array.from(composer.png.slice(0, 4))).toEqual([ 0x89, 0x50, 0x4e, 0x47 ]);

        replyResult(0, true, { badge: badge('CUSTNEW01-7') });

        await expect(pending).resolves.toMatchObject({ badgeId: 'CUSTNEW01-7', url: customBadgeUrl('CUSTNEW01-7') });
    });

    it('ignores a delete result while waiting for a save and surfaces the plugin error with its code', async () => {
        const pending = updateCustomBadge('CUSTAB12C-1', { name: 'n', description: 'd', image: `data:image/png;base64,${PNG_B64}` });

        expect((send.mock.calls[0][0] as unknown as MockSave).badgeId).toBe('CUSTAB12C-1');

        replyResult(1, true);
        replyResult(0, false, { errorCode: 'too_large', errorMessage: 'Immagine troppo grande' });

        await expect(pending).rejects.toMatchObject({ message: 'Immagine troppo grande', code: 'too_large' });
    });

    it('deletes by id and resolves on the delete result', async () => {
        const pending = deleteCustomBadge('CUSTAB12C-1');

        const composer = send.mock.calls[0][0] as unknown as MockDelete;
        expect(composer).toBeInstanceOf(CustomBadgeDeleteComposer);
        expect(composer.badgeId).toBe('CUSTAB12C-1');

        replyResult(1, true);

        await expect(pending).resolves.toBeUndefined();
    });

    it('injects the hotel-wide badge texts into the localization manager', async () => {
        const setValue = vi.fn();
        vi.mocked(GetLocalizationManager).mockReturnValueOnce({ setValue } as any);

        const pending = refreshCustomBadgeTexts();

        mockEventDispatcher.dispatchEvent({
            type: 'CustomBadgeTextsEvent',
            getParser: () => ({ texts: [ { badgeId: 'CUSTAB12C-1', name: 'Nome', description: '' }, { badgeId: 'CUSTAB12C-2', name: '', description: 'Solo desc' } ] })
        } as any);

        await pending;

        expect(setValue).toHaveBeenCalledWith('badge_name_CUSTAB12C-1', 'Nome');
        expect(setValue).toHaveBeenCalledWith('badge_desc_CUSTAB12C-1', '');
        expect(setValue).toHaveBeenCalledWith('badge_name_CUSTAB12C-2', 'CUSTAB12C-2');
        expect(setValue).toHaveBeenCalledWith('badge_desc_CUSTAB12C-2', 'Solo desc');
    });

    it('recognizes the plugin badge code format', () => {
        expect(isCustomBadgeCode('CUSTAB12C-1761340000')).toBe(true);
        expect(isCustomBadgeCode('ACH_BasicClub1')).toBe(false);
        expect(isCustomBadgeCode(null)).toBe(false);
    });
});
