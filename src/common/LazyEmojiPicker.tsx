import { ComponentType, FC, lazy, Suspense, useEffect, useRef } from 'react';

type EmojiPickerProps = Record<string, unknown>;

/**
 * emoji-mart's data bundle (`@emoji-mart/data`) is ~430 KB (~82 KB gzip) and was
 * pulled into the initial app bundle by three always-mounted views that import it
 * statically. The picker itself opens rarely, so we load both the data and the
 * `<Picker>` component on demand via a dynamic import — deferring that payload out
 * of first paint. Drop-in for `<Picker data={data} … />` (the `data` prop is
 * injected here; forward every other prop unchanged).
 */
const PickerWithData = lazy(async () => {
    const [dataModule, pickerModule] = await Promise.all([import('@emoji-mart/data'), import('@emoji-mart/react')]);

    const data = (dataModule as { default: unknown }).default;
    const Picker = (pickerModule as { default: ComponentType<EmojiPickerProps> }).default;

    const Wrapped: ComponentType<EmojiPickerProps> = (props) => <Picker data={data} {...props} />;

    return { default: Wrapped };
});

// Flat defaults shared by every picker in the client; the host element is
// themed through its CSS custom properties in css/theme/FlatChrome.css.
const FLAT_PICKER_DEFAULTS: EmojiPickerProps = {
    theme: 'light',
    locale: 'it',
    set: 'native',
    previewPosition: 'none',
    skinTonePosition: 'none',
    dynamicWidth: true,
    emojiSize: 22,
    emojiButtonSize: 34,
    emojiButtonRadius: '10px',
    maxFrequentRows: 1
};

// emoji-mart paints an opaque `#root` inside its shadow root, which outer CSS cannot reach;
// the flat theme wants the host popover's glass to show through, so the sheet is injected.
const FLAT_SHADOW_CSS = `
#root { background-color: transparent; }
.scroll { padding-top: 6px; }
.sticky { width: fit-content; margin: 6px 0 4px; padding: 3px 10px; border-radius: 999px; background-color: var(--ui-pane-strong); -webkit-backdrop-filter: none; backdrop-filter: none; color: var(--ui-text); font-size: 12px; font-weight: 600; }
.search input[type="search"] { padding: 9px 2em 9px 2.4em; border-radius: 999px; background-color: var(--ui-pane-strong); box-shadow: var(--ui-pill-glow); color: var(--ui-text); }
.search input[type="search"]:focus { background-color: var(--ui-pane-strong); box-shadow: 0 0 0 3px rgba(232, 171, 19, .28); }
.search .icon { color: var(--ui-text); }
.scroll::-webkit-scrollbar-thumb { border-color: transparent; background-clip: padding-box; }
`;
const FLAT_SHADOW_MARK = 'data-flat-theme';

const applyFlatShadowStyle = (host: Element) => {
    const root = (host as HTMLElement).shadowRoot;

    if (!root || root.querySelector(`style[${FLAT_SHADOW_MARK}]`)) return;

    const style = document.createElement('style');

    style.setAttribute(FLAT_SHADOW_MARK, '');
    style.textContent = FLAT_SHADOW_CSS;
    root.appendChild(style);
};

export const LazyEmojiPicker: FC<EmojiPickerProps> = (props) => {
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const wrapper = wrapperRef.current;

        if (!wrapper) return;

        const apply = () => wrapper.querySelectorAll('em-emoji-picker').forEach(applyFlatShadowStyle);

        apply();

        const observer = new MutationObserver(apply);

        observer.observe(wrapper, { childList: true, subtree: true });

        return () => observer.disconnect();
    }, []);

    return (
        <div ref={wrapperRef} className="contents">
            <Suspense fallback={<div className="px-2 py-1 text-[11px] text-white/60">…</div>}>
                <PickerWithData {...FLAT_PICKER_DEFAULTS} {...props} />
            </Suspense>
        </div>
    );
};
