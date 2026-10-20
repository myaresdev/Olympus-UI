export interface AvatarPickerItem {
    id: number;
    name: string;
}

export const AVATAR_PICKER_PAGE_SIZE = 50;

export const filterPickerItems = (items: AvatarPickerItem[], query: string): AvatarPickerItem[] => {
    const trimmed = query.trim().toLowerCase();

    if (!trimmed) return items;

    const asNumber = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;

    return items.filter((item) => item.name.toLowerCase().includes(trimmed) || String(item.id).includes(asNumber));
};

/**
 * Hand items have no manifest of their own: the emulator addresses them by
 * number and the only list the client holds is the `handitem<N>` text table,
 * the same one the chat bubble and the wired editor read names from. Entry 0
 * is "nothing in hand" and is not an item to pick.
 */
export const handItemsFromTextKeys = (keys: string[], getValue: (key: string) => string): AvatarPickerItem[] => {
    const items: AvatarPickerItem[] = [];

    for (const key of keys) {
        const match = /^handitem(\d+)$/.exec(key);

        if (!match) continue;

        const id = parseInt(match[1], 10);

        if (id <= 0) continue;

        const name = (getValue(key) || '').trim();

        items.push({ id, name: name && name !== key ? name : `#${id}` });
    }

    return items.sort((a, b) => a.id - b.id);
};

/** Effects are named `fx_<id>` in the texts; the library name is the fallback. */
export const effectDisplayName = (id: number, lib: string, getValue: (key: string) => string): string => {
    const key = `fx_${id}`;
    const name = (getValue(key) || '').trim();

    return name && name !== key ? name : lib;
};

/** `%name%` placeholders left in a text (the fallback path never fills them). */
export const fillPlaceholders = (text: string, values: Record<string, string | number>): string =>
    Object.entries(values).reduce((out, [name, value]) => out.split(`%${name}%`).join(String(value)), text);
