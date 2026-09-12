# Atlas Project — Guidelines

## Components

The design system exports these components — import them from `@ws-s9zbindvr92razzrvk9p/d387b620-9214-499c-9e87-1890a12131ad` and compose them before building anything from scratch:

`Badge`, `Button`, `Chip`, `CommandDialog`, `CommandEmpty`, `CommandGroup`, `CommandInput`, `CommandItem`, `CommandList`, `CommandSeparator`, `CommandShortcut`, `Command`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogOverlay`, `DialogPortal`, `DialogTitle`, `DialogTrigger`, `Dialog`, `DropdownMenuCheckboxItem`, `DropdownMenuContent`, `DropdownMenuGroup`, `DropdownMenuItem`, `DropdownMenuLabel`, `DropdownMenuPortal`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuSubContent`, `DropdownMenuSubTrigger`, `DropdownMenuSub`, `DropdownMenuTrigger`, `DropdownMenu`, `EmptyState`, `FieldValue`, `FilterBar`, `HealthGrid`, `HealthScoreIndicator`, `Input`, `KnowledgeContractError`, `Label`, `ListRow`, `LoadingState`, `MetricCard`, `MockedBadge`, `ModuleCard`, `NextPressure`, `PageHeader`, `PopoverAnchor`, `PopoverContent`, `PopoverTrigger`, `Popover`, `SearchBar`, `SelectContent`, `SelectGroup`, `SelectItem`, `SelectLabel`, `SelectScrollDownButton`, `SelectScrollUpButton`, `SelectSeparator`, `SelectTrigger`, `SelectValue`, `Select`, `SheetClose`, `SheetContent`, `SheetDescription`, `SheetFooter`, `SheetHeader`, `SheetOverlay`, `SheetPortal`, `SheetTitle`, `SheetTrigger`, `Sheet`, `SideDrawer`, `Slider`, `SpiralCore`, `StatusBadge`, `StatusPill`, `StickyActionBar`, `Switch`, `Textarea`, `ThemeToggle`, `TimelineItem`, `VirtualCardList`, `VirtualGrid`, `VirtualList`, `VirtualTable`, `VirtualTimeline`, `WarningPanel`

Per-component details (import stanzas, props, variants, examples) live in `.lovable/rules/libraries/{slug}/components.md` — on disk, not auto-loaded. Read that file or the component source when the name alone isn't enough.

## Theme Files

The design system's theme is delivered through the following files. The author's original source files carry the full wiring the design system needs — variable declarations, framework-specific directives, provider objects, etc. — and are the canonical import target.

- `@ws-s9zbindvr92razzrvk9p/d387b620-9214-499c-9e87-1890a12131ad/styles.css` (source — preferred import)
- `@ws-s9zbindvr92razzrvk9p/d387b620-9214-499c-9e87-1890a12131ad/dist/tokens.css` (auto-generated flat list of CSS custom properties — a raw-values fallback only; does NOT carry framework-specific wiring that the source files above provide)

