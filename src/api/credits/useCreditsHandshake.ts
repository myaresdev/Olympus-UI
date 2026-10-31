import { CreditsChallengeEvent, CreditsResponseComposer } from '@olympus/renderer';
import { useCallback } from 'react';
import { useMessageEvent } from '../../hooks/events/useMessageEvent';
import { CREDITS_DIGEST, hmacSha256Hex } from '../../credits';

export function answerCreditsChallenge(nonce: string, digest: string = CREDITS_DIGEST): string
{
    return hmacSha256Hex(digest, nonce);
}

// Server-side anchor: the Arcturus plugin sends a nonce right after login and
// disconnects any client whose answer does not use the digest it knows.
export function useCreditsHandshake(send: (composer: CreditsResponseComposer) => void): void
{
    const onChallenge = useCallback((event: CreditsChallengeEvent) =>
    {
        const parser = event.getParser();

        if(!parser) return;

        send(new CreditsResponseComposer(answerCreditsChallenge(parser.nonce)));
    }, [ send ]);

    useMessageEvent(CreditsChallengeEvent, onChallenge);
}
