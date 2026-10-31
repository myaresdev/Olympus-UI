import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Mirror of OLYMPUS_CREDITS in src/credits.ts. The build refuses to start if
// the two drift apart, so the digest baked into the bundle always matches the
// credits the runtime re-hashes before it mounts anything.
export const CREDITS = {
    product: 'Olympus UI',
    author: 'MyAres',
    authorUrl: 'https://github.com/myaresdev',
    org: 'OION Labs',
    orgUrl: 'https://discord.gg/KfvrjXYbah',
    url: 'https://github.com/myaresdev/Olympus-UI',
    line: 'Olympus UI by MyAres x HABBZ Hotel'
};

export function creditsPayload(credits = CREDITS)
{
    const ordered = {};

    for(const key of Object.keys(credits).sort()) ordered[key] = credits[key];

    return JSON.stringify(ordered);
}

export function creditsDigest(rootDir = resolve(import.meta.dirname, '..'))
{
    const source = readFileSync(resolve(rootDir, 'src', 'credits.ts'), 'utf8');

    for(const [ key, value ] of Object.entries(CREDITS))
    {
        if(!source.includes(`${key}: '${value}'`)) throw new Error(`credits-digest: src/credits.ts no longer declares ${key} = '${value}'`);
    }

    return createHash('sha256').update(creditsPayload()).digest('hex');
}
