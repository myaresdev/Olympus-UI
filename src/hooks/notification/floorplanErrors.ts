/* The server joins its errors with "<br />"; each is a `${text key}` or a plain sentence. Stripping the
   punctuation of the whole message glued two keys into one that no text matches. */
export const formatFloorplanErrors = (message: string, localize: (key: string) => string): string =>
    (message ?? '')
        .split(/<br\s*\/?>/)
        .map((part) => part.trim())
        .filter((part) => part.length > 0)
        .map((part) => {
            const key = part.match(/^\$\{(.+)\}$/);

            return key ? localize(key[1]) : part;
        })
        .join('\n');
