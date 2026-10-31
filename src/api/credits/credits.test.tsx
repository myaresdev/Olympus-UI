import { createHmac } from 'node:crypto';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CREDITS_BADGE_ID, CreditsBadge } from '../../components/credits/CreditsBadge';
import { CREDITS_DIGEST, OLYMPUS_CREDITS } from '../../credits';
import { inspectCreditsBadge, startCreditsGuard } from './useCreditsGuard';
import { answerCreditsChallenge } from './useCreditsHandshake';
import { TAMPERED_MESSAGE, renderCreditsTampered, verifyCredits } from './verifyCredits';

const flush = () => new Promise<void>(resolve => queueMicrotask(resolve));

afterEach(() =>
{
    document.body.querySelectorAll('.olympus-credits-tampered').forEach(node => node.remove());
    vi.useRealTimers();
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

describe('credits badge', () =>
{
    it('renders the attribution line as a link to the repository', () =>
    {
        const { container, unmount } = render(<CreditsBadge />);
        const badge = container.querySelector(`#${ CREDITS_BADGE_ID }`);

        expect(badge?.textContent).toBe(OLYMPUS_CREDITS.line);
        expect(badge?.getAttribute('href')).toBe(OLYMPUS_CREDITS.url);
        expect(badge?.getAttribute('data-credits')).toBe('olympus');
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, false)).toBeNull();
        unmount();
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, false)).toBe('badge missing');
    });

    it('rejects edited text, removed marker, changed link and hidden styles', () =>
    {
        const { container, unmount } = render(<CreditsBadge />);
        const badge = container.querySelector(`#${ CREDITS_BADGE_ID }`) as HTMLAnchorElement;

        badge.textContent = 'My Hotel UI';
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, false)).toBe('badge text changed');
        badge.textContent = OLYMPUS_CREDITS.line;

        badge.setAttribute('href', 'https://example.com');
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, false)).toBe('badge link changed');
        badge.setAttribute('href', OLYMPUS_CREDITS.url);

        badge.removeAttribute('data-credits');
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, false)).toBe('badge marker removed');
        badge.setAttribute('data-credits', 'olympus');

        badge.style.display = 'none';
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBe('a display:none');
        badge.style.display = '';

        (badge.parentElement as HTMLElement).style.opacity = '0';
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBe('div opacity:0');
        (badge.parentElement as HTMLElement).style.opacity = '';

        badge.style.visibility = 'hidden';
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBe('a visibility:hidden');
        badge.style.visibility = '';

        unmount();
    });

    it('rejects a badge with no box or pushed out of the viewport', () =>
    {
        const { container, unmount } = render(<CreditsBadge />);
        const badge = container.querySelector(`#${ CREDITS_BADGE_ID }`) as HTMLAnchorElement;

        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBe('badge has no size');

        badge.getBoundingClientRect = () => ({ left: 5000, top: 10, right: 5100, bottom: 24, width: 100, height: 14, x: 5000, y: 10, toJSON: () => ({}) });
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBe('badge outside viewport');

        badge.getBoundingClientRect = () => ({ left: 10, top: 10, right: 110, bottom: 24, width: 100, height: 14, x: 10, y: 10, toJSON: () => ({}) });
        expect(inspectCreditsBadge(document, CREDITS_BADGE_ID, true)).toBeNull();
        unmount();
    });
});

describe('credits guard', () =>
{
    it('fires once when the badge is removed from the DOM and then stops', async () =>
    {
        const { container } = render(<CreditsBadge />);
        const badge = container.querySelector(`#${ CREDITS_BADGE_ID }`) as HTMLAnchorElement;
        const onViolation = vi.fn();
        const guard = startCreditsGuard({ badgeId: CREDITS_BADGE_ID, onViolation, graceMs: 100000, intervalMs: 100000 });

        badge.remove();
        await flush();
        await flush();

        expect(onViolation).toHaveBeenCalledTimes(1);
        expect(onViolation).toHaveBeenCalledWith('badge missing');

        document.body.append(document.createElement('p'));
        await flush();
        expect(onViolation).toHaveBeenCalledTimes(1);
        guard.stop();
    });

    it('does not measure geometry before the grace period, then does on the timer', () =>
    {
        vi.useFakeTimers();

        const { unmount } = render(<CreditsBadge />);
        const onViolation = vi.fn();
        const guard = startCreditsGuard({ badgeId: CREDITS_BADGE_ID, onViolation, graceMs: 1000, intervalMs: 5000 });

        expect(guard.check(true)).toBeNull();
        vi.advanceTimersByTime(999);
        expect(onViolation).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(onViolation).toHaveBeenCalledWith('badge has no size');

        guard.stop();
        unmount();
    });

    it('waits for React to commit the badge before "missing" counts, then enforces it', async () =>
    {
        vi.useFakeTimers();

        const onViolation = vi.fn();
        const guard = startCreditsGuard({ badgeId: CREDITS_BADGE_ID, onViolation, graceMs: 1000, intervalMs: 100000 });

        document.body.append(document.createElement('div'));
        await flush();
        await flush();
        expect(onViolation).not.toHaveBeenCalled();

        const { container } = render(<CreditsBadge />);
        const badge = container.querySelector(`#${ CREDITS_BADGE_ID }`) as HTMLAnchorElement;

        await flush();
        await flush();
        expect(onViolation).not.toHaveBeenCalled();

        badge.remove();
        await flush();
        await flush();
        expect(onViolation).toHaveBeenCalledWith('badge missing');
        guard.stop();
    });

    it('reports a badge that never shows up once the grace period is over', () =>
    {
        vi.useFakeTimers();

        const onViolation = vi.fn();
        const guard = startCreditsGuard({ badgeId: CREDITS_BADGE_ID, onViolation, graceMs: 1000, intervalMs: 100000 });

        vi.advanceTimersByTime(1000);
        expect(onViolation).toHaveBeenCalledWith('badge missing');
        guard.stop();
    });

    it('stays quiet while the badge is intact', async () =>
    {
        const { unmount } = render(<CreditsBadge />);
        const onViolation = vi.fn();
        const guard = startCreditsGuard({ badgeId: CREDITS_BADGE_ID, onViolation, graceMs: 100000, intervalMs: 100000 });

        document.body.append(document.createElement('section'));
        await flush();
        await flush();
        expect(onViolation).not.toHaveBeenCalled();

        guard.stop();
        unmount();
    });
});
