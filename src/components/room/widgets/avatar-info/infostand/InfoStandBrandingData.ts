/* An empty key or an undefined value makes the wire encoder drop the whole save packet. */
export const buildBrandingDataMap = (keys: string[], values: string[]): Map<string, string> => {
    const map = new Map<string, string>();

    keys.forEach((key, index) => {
        if (key) map.set(key, values[index] ?? '');
    });

    return map;
};
