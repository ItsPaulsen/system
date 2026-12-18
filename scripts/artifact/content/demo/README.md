A neutral-first system with one violet accent, shipped as plain CSS. Colors derive from a few anchors: change one and its family retints in both themes.

## Setup

- Load `components/bundle.css` (foundation, tokens, components in `@layer base, tokens, components`) and Geist + Geist Mono from Google Fonts.
- Markup is BEM classes (`.button.button--primary`). React wrappers in `react/<Name>.jsx` emit the same classes.
- Theme: `data-theme="light|dark"` on `<html>`. Light is the default.
- Override with plain unlayered CSS; it beats every layer without `!important`.

## Writing

- Short, plain, sentence case ("Add item", "Save changes"). Address the reader as "you".
- No em dashes, no decorative emoji.
- Example content stays domain-neutral (settings, blog, shop, profile).

## Color

- Page on `background-primary`; cards, sheets, inputs on `background-secondary`. Text `ink-primary`, secondary text `ink-secondary`.
- `ink-tertiary` is for disabled states and control borders only.
- `primary` (violet) for the main action and selected states. Brand text uses `primary-foreground` on `primary-soft`.
- Status: `red`, `amber`, `green`, `blue`, `fuchsia`, each with a `-soft` tint. Status text sits on its own `-soft`.
- Every interactive color has `-hover` and `-active`. In dark, `primary-foreground` darkens on hover (deliberate).
- `fill-*` are translucent overlays; `neutral-*` are decorative grays; `overlay` is the modal scrim.

**Retint** by overriding an anchor, not a token:

```css
:root { --anchor-primary: 0 90 200; }   /* new brand */
:root { --anchor-neutral: 34 38 46; }   /* tinted neutrals */
```

**Regions:** `data-color="primary|neutral|red|green|blue"` on any ancestor re-skins accent-aware components (Button, Badge, Chip, Alert) inside it. Components read `accent*`, never a named color.

## Type

- Geist for everything, Geist Mono for code.
- Headline 60/48/38, Title 32/28/24 (500). Body 20/18/16, Caption 14/12 (400, `-emphasized` at 500).
- Default UI text is `body-small`. Sizes don't change per breakpoint. Every size is a token.

## Layout and density

- Spacing named by px on a 4px base (`space-4` … `space-128`). Prefer `gap` over margins.
- Grid: 4 cols, 16 gutter/margin; 12 cols, 20 gutter, 24 margin from 768; 32 margin from 1024. Max 1280 (1536 with `data-width="2xl"`).
- Breakpoints 640 / 768 / 1024 / 1280 / 1536 only. Mobile-first.
- `data-size="xs|sm|md|lg"` on an ancestor resizes controls (buttons 32/40/48/56). md is default.

## Shape, elevation, motion

- Radii 8 / 16 / 24 / 32 / full. Nested radii are concentric (inner = outer − inset).
- 1px hairlines: `fill-tertiary` on surfaces, `ink-tertiary` on controls.
- `shadow-sm` controls, `shadow-md` menus and toasts, `shadow-lg` dialogs. Add `surface-rim` in dark.
- Motion: `150ms cubic-bezier(0.4, 0, 0.2, 1)`; reduced motion is near-instant except the spinner and `data-motion-essential`.

## States and focus

- Link-like: hover + focus ring. Buttons: hover + pressed.
- Focus ring is neutral, not brand: 3px `focus`, 2px offset, near-black in light, near-white in dark.
- Field triggers light their border with `primary-foreground` on focus/open.

## Icons and imagery

- Tabler, outline, 24px, 2px stroke. Inline SVG in HTML, `@tabler/icons-react` in React. Icon-only buttons need `aria-label`.
- Logos: `mark.svg` (S tile) and a wordmark. Illustrations for avatars and empty states. Abstract images for cards and carousels.

## Accessibility

- WCAG AA in both themes: 4.5:1 text, 3:1 borders, icons, focus. Disabled is exempt.
- Forced colors, RTL (logical properties, `--flip`) and non-shifting scroll lock are built in.

## Not synced

Previews run the site's component script via `components/bundle.js` (the site's `demo/components.js`). Motion and per-breakpoint grid values live here, not as tokens. Steps and Slider range are documented inside Progress and Slider.
