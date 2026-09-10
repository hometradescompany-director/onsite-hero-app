# Design Tokens

Token reference for **Atlas Project**. Use utility classes and CSS variables — never raw values.

## Colors

Apply with any color utility: `bg-<name>`, `text-<name>`, `border-<name>`, `ring-<name>`, `divide-<name>`, etc.

| Name | CSS variable |
|---|---|
| `background` | `--background` |
| `foreground` | `--foreground` |
| `surface` | `--surface` |
| `surface-elevated` | `--surface-elevated` |
| `card` | `--card` |
| `card-foreground` | `--card-foreground` |
| `popover` | `--popover` |
| `popover-foreground` | `--popover-foreground` |
| `primary` | `--primary` |
| `primary-foreground` | `--primary-foreground` |
| `secondary` | `--secondary` |
| `secondary-foreground` | `--secondary-foreground` |
| `muted` | `--muted` |
| `muted-foreground` | `--muted-foreground` |
| `accent` | `--accent` |
| `accent-foreground` | `--accent-foreground` |
| `destructive` | `--destructive` |
| `destructive-foreground` | `--destructive-foreground` |
| `success` | `--success` |
| `success-foreground` | `--success-foreground` |
| `warning` | `--warning` |
| `warning-foreground` | `--warning-foreground` |
| `info` | `--info` |
| `info-foreground` | `--info-foreground` |
| `border` | `--border` |
| `input` | `--input` |
| `ring` | `--ring` |
| `gradient-primary` | `--gradient-primary` |

## Typography

Typography classes (`font-*` for families, `text-*` for sizes):

| Class | CSS variable |
|---|---|
| `font-display` | `--font-display` |

## Border Radius

Border-radius classes:

| Class | CSS variable |
|---|---|
| `rounded-sm` | `--radius-sm` |
| `rounded-md` | `--radius-md` |
| `rounded-xl` | `--radius-xl` |
| `rounded-2xl` | `--radius-2xl` |
| `rounded` | `--radius` |

## Shadows

Box-shadow classes:

| Class | CSS variable |
|---|---|
| `shadow-card` | `--shadow-card` |
| `shadow-glow` | `--shadow-glow` |
| `shadow-elev` | `--shadow-elev` |

## Other

Reference via `var(--name)` in inline styles or CSS.

| CSS variable |
|---|
| `--gradient-surface` |
| `--gradient-mesh` |
| `--hairline` |

