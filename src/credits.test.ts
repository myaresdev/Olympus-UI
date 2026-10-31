import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CREDITS, creditsDigest, creditsPayload as scriptPayload } from '../scripts/credits-digest.mjs';
import { OLYMPUS_CREDITS, computeCreditsDigest, creditsPayload, hmacSha256Hex, sha256Hex } from './credits';

describe('credits', () =>
{
    it('is frozen and names the author', () =>
    {
        expect(Object.isFrozen(OLYMPUS_CREDITS)).toBe(true);
        expect(OLYMPUS_CREDITS.author).toBe('MyAres');
        expect(OLYMPUS_CREDITS.line).toContain('MyAres');
        expect(OLYMPUS_CREDITS.url).toBe('https://github.com/myaresdev/Olympus-UI');
        expect(OLYMPUS_CREDITS.authorUrl).toBe('https://github.com/myaresdev');
        expect(OLYMPUS_CREDITS.orgUrl).toMatch(/^https:\/\/discord\.gg\/[A-Za-z0-9]+$/);
    });

    it('matches the build-time mirror field by field', () =>
    {
        expect({ ...OLYMPUS_CREDITS }).toEqual(CREDITS);
        expect(creditsPayload()).toBe(scriptPayload());
    });

    it('hashes exactly like node:crypto', () =>
    {
        for(const text of [ '', 'abc', 'Olympus UI by MyAres x HABBZ Hotel', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), 'w'.repeat(1000), 'àèìòù 🙂' ])
        {
            expect(sha256Hex(text)).toBe(createHash('sha256').update(text, 'utf8').digest('hex'));
        }
    });

    it('computes HMAC-SHA256 exactly like node:crypto', () =>
    {
        const digest = computeCreditsDigest();

        for(const nonce of [ 'nonce', '0123456789abcdef0123456789abcdef', '' ])
        {
            expect(hmacSha256Hex(digest, nonce)).toBe(createHmac('sha256', digest).update(nonce, 'utf8').digest('hex'));
        }

        expect(hmacSha256Hex('k'.repeat(100), 'm')).toBe(createHmac('sha256', 'k'.repeat(100)).update('m').digest('hex'));
    });

    it('runtime digest equals the digest baked by the build script', () =>
    {
        expect(computeCreditsDigest()).toBe(creditsDigest());
        expect(computeCreditsDigest()).toMatch(/^[0-9a-f]{64}$/);
    });
});
