# College Cup component registry

Use this registry with `DESIGN.md` before creating UI. Import through the listed public barrel unless a component has its own path.

## UI primitives

| Component | Source / import | Purpose, variants, and key props |
| --- | --- | --- |
| `Button` | `src/components/ui/index.tsx` · `@/components/ui` | Angular action control. `primary`, `secondary`, `ghost`, `destructive`, `accent`, `icon`; `loading`, native button props. Stays at least 44px and wraps in action groups. Example: `<Button variant="secondary">Cancel</Button>`. |
| `Card`, `Badge`, `Input`, `Textarea`, `SearchField` | same | Rounded surface, quiet label, and text inputs. Inputs take native props; give every input an accessible label. |
| `Select`, `Combobox`, `ListSelector`, `SegmentedControl` | `@/components/ui` | Selection controls. Use `SelectOption[]`, `value/defaultValue`, and change handlers; `ListSelector` supports single/multiple and orientation; `SegmentedControl` is for filters, not tab panels. |
| `Checkbox`, `Radio`, `RadioGroup`, `RadioCard`, `Switch`, `DatePicker` | `@/components/ui` | Native-semantic choice/date controls; pass label/name/disabled/error context as applicable. |
| `Tabs`, `Pagination`, `StatusBadge` | same | Tab panels, paging, and status language. Badge tones: `neutral`, `info`, `success`, `warning`, `error`, `live`. Use `Tabs` only with actual tab panels. |
| `DataTable` | same | Generic tabular data with local horizontal scroll. `variant="neutral" \| "sport"`, `numericColumns`, `highlightFirst`, `interactive`; use domain tables where one exists. |
| `Dialog`, `Drawer`, `Tooltip`, `Toast` | same | Accessible overlay, drawer alias, tooltip, and notification. `Dialog`/`Drawer` take `open`, title, optional description/footer, and `onClose`; they provide Escape and focus management. |
| `Skeleton`, `Spinner`, `EmptyState`, `ErrorState` | same | Loading and recovery states. Supply final-size skeletons, concise copy, and an action where recovery is possible. |

## Layout primitives

| Component | Source / import | Purpose and responsive behavior |
| --- | --- | --- |
| `PageContainer` | `src/components/layout/PageContainer.tsx` · `@/components/layout/PageContainer` | Main page-width boundary; accepts `className`. |
| `SectionHeading` | same | Page/section heading with `title`, optional `eyebrow` and `description`; uses the shared type hierarchy. |

## Motion primitives

| Component | Source / import | Purpose, key props, and behavior |
| --- | --- | --- |
| `MotionReveal`, `StaggerContainer`, `MotionItem`, `AnimatedNumber` | `src/components/motion/index.tsx` · `@/components/motion` | One-time reveal, coordinated children, motion item, and numerical counter. Motion disables/simplifies for reduced-motion users. |
| `TiltCard`, `MagneticButton`, `ParallaxLayer`, `CursorSpotlight` | `src/components/motion/interactions.tsx` · `@/components/motion/interactions` | Optional fine-pointer depth/spotlight effects. Use selectively; touch and reduced motion remain usable without pointer behavior. |
| `ImagePlaceholder`, `ImageReveal`, `EventPhotoCard`, `PhotoGallery`, `AnimatedScore` | same | Replaceable media, one-time image reveal, accessible gallery, and score display. `ImagePlaceholder` is required until authorized photography exists. |

## Data displays

| Component | Source / import | Purpose, key props, and responsive behavior |
| --- | --- | --- |
| `StandingsTable` | `src/components/shared/index.tsx` · `@/components/shared` | Approved college standings display. `rankings: Ranking[]`; renders navy column header, emblem, bilingual college names, Teko scores, aligned columns, and first-place highlight. Rows remain compact at narrow widths—do not recreate it with `DataTable`. |
| `EventTimeline` | same | Schedule progression. `items: TimelineItem[]` where state is `completed`, `active`, or `upcoming`; content wraps without clipping. |
| `PointsBreakdown` | same | Auditable point list. `items`, optional `title`, `showBars`, and `showTotal`; values use tabular numeric styling. |
| `ImpactCard` | same | Statistic card. `label`, `value`, optional `detail`/`unit`, `variant="light" \| "featured"`, and `achievement`; foreground colors are semantic per surface. |

## College Cup domain components

| Component | Source / import | Purpose, key props, and responsive behavior |
| --- | --- | --- |
| `CollegeEmblem`, `CollegeIdentityCard` | `src/components/shared/index.tsx` · `@/components/shared` | Official college visual treatment. Pass a `College`; identity card also accepts `rank`, `points`, `champion`. |
| `MatchCard` | same | Fixture/live-result card. `title`, `status`, `home`, `away`, optional `score`, `detail`, `competition`, `venue`, `sport`, `sportIcon`, `phase`; teams can be strings or `MatchTeam` with a logo. It condenses only inside constrained containers. |
| `AnnouncementCard` | same | Compact announcement. `meta`, `title`, `body`, optional `action`; preserve its shared status and rounded geometry. |
| `CategoryIcon` | same | Category glyph. Pass a shared `Category` and optional `className`. |

Feature code owns data loading, empty/loading/error boundaries, domain actions, and composition. Shared domain components are presentational; pass shared contracts rather than reconstructing their markup.
