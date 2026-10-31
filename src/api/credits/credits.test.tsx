import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { CREDITS_DIGEST } from '../../credits';
import { answerCreditsChallenge } from './useCreditsHandshake';
import { TAMPERED_MESSAGE, renderCreditsTampered, verifyCredits } from './verifyCredits';

afterEach(() =>
{
    document.body.querySelectorAll('.olympus-credits-tampered').forEach(node => node.remove());
});

describe('credits boot gate', () =>
{
    it('accepts the sealed credits with the digest baked by the build', () =>
    {
        expect(CREDITS_DIGEST).toMatch(/^[0-9a-f]{64}$/);
        expect(verifyCredits()).toBe(true);
    });

    it('paints a full-screen tampered notice and empties #root', () =>
    {
        const root = document.createElement('div');

        root.id = 'root';
        root.append(document.createElement('canvas'));
        document.body.append(root);

        renderCreditsTampered();

        expect(root.childElementCount).toBe(0);

        const screen = document.body.querySelector('.olympus-credits-tampered');

        expect(screen?.getAttribute('role')).toBe('alert');
        expect(screen?.textContent).toContain(TAMPERED_MESSAGE);
        expect(screen?.textContent).toContain('MyAres');
        root.remove();
    });

    it('answers the server challenge with HMAC-SHA256(digest, nonce)', () =>
    {
        const nonce = 'f00dbabe0123456789abcdef01234567';

        expect(answerCreditsChallenge(nonce)).toBe(createHmac('sha256', CREDITS_DIGEST).update(nonce).digest('hex'));
    });
});
