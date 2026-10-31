import { OLYMPUS_CREDITS } from '../../credits';

export interface CreditsGuardOptions
{
    badgeId: string;
    onViolation: (reason: string) => void;
    intervalMs?: number;
    graceMs?: number;
    root?: Document;
}

export interface CreditsGuardHandle
{
    check: (deep: boolean) => string | null;
    stop: () => void;
}

function styleProblem(element: Element, style: CSSStyleDeclaration): string | null
{
    if(style.display === 'none') return `${element.tagName.toLowerCase()} display:none`;

    if(style.visibility === 'hidden' || style.visibility === 'collapse') return `${element.tagName.toLowerCase()} visibility:${style.visibility}`;

    const opacity = parseFloat(style.opacity);

    if(!Number.isNaN(opacity) && opacity < 0.5) return `${element.tagName.toLowerCase()} opacity:${style.opacity}`;

    return null;
}

export function inspectCreditsBadge(root: Document, badgeId: string, deep: boolean): string | null
{
    const badge = root.getElementById(badgeId);

    if(!badge) return 'badge missing';

    if(!badge.isConnected || !root.body.contains(badge)) return 'badge detached';

    if(badge.getAttribute('data-credits') !== 'olympus') return 'badge marker removed';

    if((badge.textContent ?? '').trim() !== OLYMPUS_CREDITS.line) return 'badge text changed';

    if(badge.getAttribute('href') !== OLYMPUS_CREDITS.url) return 'badge link changed';

    // Computed style and layout force a style flush, so the observer path
    // (deep = false) stays structural and only the timer pays for them.
    if(!deep) return null;

    const view = root.defaultView;

    if(!view) return null;

    for(let node: Element | null = badge; node && node !== root.documentElement; node = node.parentElement)
    {
        const problem = styleProblem(node, view.getComputedStyle(node));

        if(problem) return problem;
    }

    const rect = badge.getBoundingClientRect();

    if(rect.width <= 0 || rect.height <= 0) return 'badge has no size';

    if(rect.right <= 0 || rect.bottom <= 0 || rect.left >= view.innerWidth || rect.top >= view.innerHeight) return 'badge outside viewport';

    return null;
}

// Keeps the attribution on screen for the whole session: a MutationObserver
// reacts to DOM edits at once, a timer re-measures geometry and computed style
// (CSS-only hiding leaves the DOM untouched). The first geometry pass waits
// for fonts and stylesheets so a slow first paint is not read as tampering.
export function startCreditsGuard(options: CreditsGuardOptions): CreditsGuardHandle
{
    const { badgeId, onViolation, intervalMs = 5000, graceMs = 1500, root = document } = options;
    let stopped = false;
    let geometryArmed = false;
    let scheduled = false;
    // React commits the first tree in a later task than the one that calls
    // render(), so "missing" only counts once the badge has been seen or the
    // grace period is over.
    let seen = false;

    const fail = (reason: string) =>
    {
        if(stopped) return;

        stop();
        onViolation(reason);
    };

    const check = (deep: boolean) =>
    {
        if(stopped) return null;

        const problem = inspectCreditsBadge(root, badgeId, deep && geometryArmed);

        if(!problem) seen = true;
        else if(problem === 'badge missing' && !seen && !geometryArmed) return null;
        else fail(problem);

        return problem;
    };

    const observer = new MutationObserver(() =>
    {
        if(scheduled || stopped) return;

        scheduled = true;

        queueMicrotask(() =>
        {
            scheduled = false;
            check(false);
        });
    });

    observer.observe(root.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });

    const graceTimer = root.defaultView?.setTimeout(() =>
    {
        geometryArmed = true;
        check(true);
    }, graceMs);

    const interval = root.defaultView?.setInterval(() => check(true), intervalMs);

    function stop(): void
    {
        if(stopped) return;

        stopped = true;
        observer.disconnect();

        const view = root.defaultView;

        if(view)
        {
            if(graceTimer !== undefined) view.clearTimeout(graceTimer);
            if(interval !== undefined) view.clearInterval(interval);
        }
    }

    check(false);

    return { check, stop };
}
