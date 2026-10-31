import { CREDITS_DIGEST, OLYMPUS_CREDITS, computeCreditsDigest } from '../../credits';

const REQUIRED_AUTHOR = 'MyAres';

// Boot gate: the bundle only mounts when the credits object still hashes to
// the digest the build baked in, and that digest is also what the server
// challenges (see useCreditsHandshake), so stripping either side kills both.
export function verifyCredits(): boolean
{
    if(!CREDITS_DIGEST || CREDITS_DIGEST.length !== 64) return false;

    if(computeCreditsDigest() !== CREDITS_DIGEST) return false;

    if(OLYMPUS_CREDITS.author !== REQUIRED_AUTHOR) return false;

    if(!OLYMPUS_CREDITS.line.includes(REQUIRED_AUTHOR)) return false;

    return Object.isFrozen(OLYMPUS_CREDITS);
}

export const TAMPERED_MESSAGE = 'Olympus UI — credits tampered. This build will not start.';

export function renderCreditsTampered(): void
{
    const root = document.getElementById('root');

    if(root) root.replaceChildren();

    document.querySelectorAll('.olympus-credits-tampered').forEach(node => node.remove());

    const screen = document.createElement('div');

    screen.className = 'olympus-credits-tampered';
    screen.setAttribute('role', 'alert');

    const title = document.createElement('strong');

    title.textContent = TAMPERED_MESSAGE;

    const hint = document.createElement('span');

    hint.textContent = `${OLYMPUS_CREDITS.product} is free software by ${REQUIRED_AUTHOR}: restore the credits to run it. ${OLYMPUS_CREDITS.url}`;

    screen.append(title, hint);
    document.body.append(screen);
}
