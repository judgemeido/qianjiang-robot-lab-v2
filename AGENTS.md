# Project Rules

- Endfield Variant Card: `yellow #FFFA00 / cool / standard / grid / compact / full`.
- Light is the default; support complete dark theme through `data-ef-theme="light" | "dark"`.
- `border-radius: 0` everywhere. Chamfered `clip-path` corners mean clickable or interactive only.
- Red `#DC2626` is reserved only for destructive reset/delete actions.
- Never use yellow text or yellow hairlines on light paper. Yellow is a fill/block/wipe with dark ink `#161616` on light; trace ink is `#161616` on light and `#FFFA00` on dark.
- Self-host Saira and use system Noto Sans SC fallbacks; never load unhosted CDN fonts.
- User-facing UI copy must contain zero skill/design jargon.
- Motion: instant hotkey toggles and no animation on high-frequency controls; use CSS transitions over keyframes for interactive states; animate only `transform`, `opacity`, and `clip-path`; gate hover with `@media (hover: hover) and (pointer: fine)`; honor `prefers-reduced-motion`.
- Follow Modern Web Guidance Baseline Widely Available policy: use native `<dialog>`, `@starting-style`, `popover`, `color-scheme`, `light-dark()`, `@container`, `100dvh`, `scrollbar-gutter: stable`, `content-visibility: auto`, `:focus-visible`, and `prefers-reduced-motion`; Newly Available features need zero-dependency fallbacks of at most 20 LOC.
