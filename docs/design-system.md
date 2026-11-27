# College Cup shared design system

Import primitives from `@/components/ui`, domain presentation components from `@/components/shared`, and motion primitives from `@/components/motion` or `@/components/motion/interactions`.

## Form controls

`Select` accepts `options`, `value`/`defaultValue`, `onValueChange`, `label`, `placeholder`, `disabled`, and `error`. It uses a button/listbox pattern and supports click, Escape, and arrow-key selection.

`Combobox` filters `SelectOption` records. `ListSelector` supports single or multiple values and compact/spacious, horizontal/vertical layouts. `SegmentedControl` is a radio-group-like filter control; use `Tabs` only with actual tab panels.

`Radio`, `RadioGroup`, `RadioCard`, `Checkbox`, and `Switch` use native input semantics under custom visuals. Give each form control an accessible label, preserve `name`, `required`, and `disabled`, and pair errors with visible help text.

## Shared domain presentation

`CollegeIdentityCard`, `StandingsTable`, `MatchCard`, `AnnouncementCard`, `EventTimeline`, `ImpactCard`, and `PointsBreakdown` are presentational only. Feature modules own fetching, empty/loading/error boundaries, and domain actions. Pass shared contract values as props and keep mock records outside production-facing pages.

## Media and motion

Use `ImagePlaceholder` for every image-driven surface. It loads the local `public/images/placeholders/sports-photo-fallback.png` fallback with a stable crop. Use `PhotoGallery` for an accessible lightbox pattern.

Tilt, magnetic, spotlight, parallax, image reveal, scroll reveal, and animated number interactions are optional. Avoid combining multiple effects on a reading-heavy surface. All have reduced-motion or touch-safe behavior.
