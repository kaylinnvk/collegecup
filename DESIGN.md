# DESIGN.md — Modern Championship

## 1. Design vision

Build a youthful, energetic, sports-oriented web experience that feels like a polished indie game's interface combined with a modern championship event website. Use playful composition: use oversized rounded shapes, expressive typography, tilted floating panels, layered scenery, and physical-feeling motion. Adapt the visual language.

**Core principle:** Make users feel like they are exploring a championship, not operating a generic dashboard.

The interface should be creative, tactile, competitive, welcoming, and easy to navigate. Combine authentic campus sports photography with the distinctive guardian artwork, athletic typography and cinematic lighting of the existing landing hero. Neither photography nor graphic decoration should dominate every surface. Game-inspired presentation does not require points, rewards, or other gamification mechanics.

## 2. Color system

| Token         | Hex       | Role                                                     |
| ------------- | --------- | -------------------------------------------------------- |
| Deep navy     | `#0F172A` | Primary text, dark surfaces, outlines, depth             |
| Electric blue | `#2563EB` | Primary actions, active navigation, major graphics       |
| Amber         | `#F59E0B` | Highlights, achievements, key moments, secondary accents |
| Gold          | `#FBBF24` | Secondary hero illumination and lightning bloom          |
| Pale gold     | `#FEF3C7` | Brief lightning cores and close surface highlights       |
| Slate white   | `#F1F5F9` | Light canvas, cards, text on dark surfaces               |

Use navy and slate white as the foundation, blue as the primary interactive color, and amber sparingly for emphasis. Alternate light and dark scenes where useful; do not make every section visually identical. Derive subtle borders, shadows, and hover states from these tokens rather than introducing unrelated colors.

```css
:root {
  --color-navy: #0f172a;
  --color-blue: #2563eb;
  --color-amber: #f59e0b;
  --color-gold: #fbbf24;
  --color-pale-gold: #fef3c7;
  --color-slate-white: #f1f5f9;
  --color-bg: var(--color-slate-white);
  --color-text: var(--color-navy);
  --color-primary: var(--color-blue);
  --color-accent: var(--color-amber);
  --radius-sm: 12px;
  --radius-md: 20px;
  --radius-lg: 32px;
  --radius-xl: 48px;
  --radius-pill: 999px;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}
```

Use slate-white text on navy or blue, and navy text on amber. Avoid white text on amber and amber text on light backgrounds for important information. Verify contrast for all derived states; meet WCAG AA. Never rely on color alone to communicate results or status.

## 3. Visual language

### Scale reference

Design and review at **100% browser zoom**. The primary desktop reference viewport is **1440 × 900**; also validate 1920 × 1080, 1366 × 768, 1280 × 800, 768 × 1024, and 390 × 844. Never use global CSS zoom, transforms, root-font-size reductions, or JavaScript viewport scaling to compensate for layout scale. User-controlled browser zoom, including 200%, must remain supported.

The shared scale uses a 4/8px rhythm with 16–24px standard-card padding, 24–32px featured-card padding, 16–24px card gaps, 16–24px card radii, and 64–96px desktop scene spacing. Keep normal body copy at 16px (14px only for supporting metadata), bold navigation at 16–18px, and interactive controls at least 44px high. Apply responsive type tokens and `clamp()` to dramatic display type so hierarchy remains athletic without clipping or consuming excess vertical space.

### Geometry and composition

- Use chunky rounded rectangles, capsule-shaped navigation, and oversized rounded panels. Prefer 20–32px radii for cards and 32–48px for large feature panels.
- Treat important elements as physical objects: cards can overlap, tilt, unfold, slide, or stack like collectible cards.
- Embrace controlled asymmetry. Use varied sizes, staggered positions, and occasional rotations of 3–12 degrees for decorative elements.
- Create depth through layered foreground and background shapes, subtle offset shadows, and deliberate overlap. Avoid excessive glassmorphism and gradients.
- Let oversized decorative graphics extend beyond section boundaries. Clip decorative overflow locally; never introduce horizontal page scrolling or clip functional content.
- Keep functional content aligned to a reliable grid. Scores, schedules, form fields, and readable body text should remain upright and stable.
- Use sporting visual motifs selectively: arena lines, pennants, ticket stubs, scoreboards, podiums, collectible team cards, and championship brackets. Avoid generic trophy imagery everywhere.

### Typography

- Use expressive, heavy, rounded or sporty sans-serif display typography. Use the finalized Kanit, Inter, Teko and Noto Sans SC roles in section 11; self-host all production fonts.
- Hero headings: 72–160px on large screens where space permits, responsive with `clamp()`; section headings: 36–64px; body: 16–18px.
- Break selected hero words into individually positioned letters with alternating angles, scales, and vertical offsets. Think of letters as game-world objects, not a normal text block.
- Preserve the accessible name of animated headings; hide duplicate decorative letter spans from assistive technologies.
- Use tabular numerals for scores, rankings, timers, and standings. Keep dense information legible rather than overly stylized.

### Layout and spacing

Use a 4/8px spacing system. Typical card padding: 24–32px; section spacing: 64–120px on desktop and 40–64px on mobile. Use a 12-column desktop grid as a structural foundation, but vary visual composition with full-bleed scenes, offset feature cards, asymmetric editorial sections, and occasional bento layouts. Avoid repetitive grids of identical cards.

## 4. Component patterns

| Component                      | Appearance                                                               | Interaction                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Hero                           | Oversized campaign title, layered arena-inspired graphics                | Interaction follows the page-specific specification; landing motion stays subtle and readable       |
| Navigation                     | Rounded capsule controls, spacious labels                                | Oversized floating menu panel slides and rotates into view, then settles; clear close control      |
| Primary button                 | Electric-blue forward-slanted shared Button; strong label             | Small lift on hover; physical press on click; optional arrow movement                              |
| Secondary button               | Forward-slanted outline or surface-appropriate secondary treatment                                      | Subtle fill, lift, or border change                                                                |
| Feature card                   | Large radius, strong hierarchy, offset composition                       | Gentle tilt/lift; expand into detailed view where useful                                           |
| Team card                      | Collectible-card-inspired portrait or emblem layout                      | Staggered entrance; optional stack/fan interaction                                                 |
| Scoreboard / standings         | Stable, readable, high-contrast rows; tabular scores                     | Animate changed values briefly; do not move rows while users read them unless sorting is requested |
| Tabs / filters                 | Segmented pill controls                                                  | Sliding active indicator; smooth content transition                                                |
| Achievement / winner highlight | Amber accent, medal or pennant motif                                     | Brief celebratory pop; no continuous confetti                                                      |
| Modal / drawer                 | Large rounded panel                                                      | Slide/scale with restrained spring settling; focus management and Escape support                   |
| Loading / empty / error states | Friendly concise copy and simple graphical motifs                        | Useful feedback; non-blocking animation; clear recovery actions                                    |

Shared text actions use a 12–15 degree forward-slanted parallelogram background and outline layer, while labels and icons remain upright. Centralize the slant, fill, border, text, spacing, state, and focus tokens in the shared Button primitive. Primary is electric blue with slate-white type, secondary is transparent with a surface-appropriate outline, ghost receives restrained angular hover feedback, destructive is saturated red with white type, and accent is amber with navy type. Keep icon-only buttons, inputs, selectors, checkboxes, radio controls, switches, cards, and dialogs in their existing rounded geometry. Disabled and loading actions retain the same silhouette; reduced-motion users receive the same states without nonessential transition movement.

Only implement patterns relevant to actual product functionality. Do not invent features just to fit the aesthetic.

### Public navbar behavior

Authenticated public navigation replaces the blue Sign in CTA with a compact college-crest profile trigger. Preserve crest proportions with `object-fit: contain` and internal padding; users without an affiliation receive the shared generic-user fallback. Its compact menu shows identity and affiliation, then Profile, Dashboard, and Sign out actions. It must support keyboard focus, Escape, outside-click dismissal, and the same responsive dark-menu treatment as the navbar.

The public landing navbar is a single reusable header with three desktop groups: College Cup bilingual brand at the left, campaign navigation independently centered, and language plus the electric-blue Sign in action at the right. At the top of the page it is a 60px transparent header, inset 24px from the hero top, with a wide 32px minimum viewport gutter and no field, border, shadow, or backdrop blur. Its wider 1240px content boundary intentionally pulls the brand and utilities outward while the navigation remains centered, giving each of the three groups clear breathing room. After a scroll threshold with hysteresis (enter at 80px; restore below 48px), it continuously morphs over 360ms into a 54px, full-width, square-cornered fixed header with roughly 95% navy opacity and a subtle bottom border. Ordinary pages, including the design-system reference, use that same compact rectangular header from first paint rather than a floating pill. Use the established strong Kanit brand treatment and Inter 700 navigation/action typography; navigation is slate white with amber active/underline feedback, and language remains a muted slate Inter 500 utility. Keep the blue logo and electric-blue Sign in pill. The mobile header uses proportionate 58px/54px states and retains the same transition and dark material; its controls move into an accessible, Escape-dismissable dark drawer. Respect reduced motion, maintain visible focus, and set homepage section scroll offsets so fixed navigation never obscures a heading.

For public campaign navigation, English labels are uppercase Inter 700–800 with restrained 0.04–0.06em tracking; Chinese labels retain natural upright Noto Sans SC spacing. Replace the campaign’s active underline with one amber, forward-slanted parallelogram background and centered navy text. The measured indicator slides between labels over 250–350ms while text remains stationary, respects reduced motion, and must not flicker during scroll-spy updates. Inactive labels remain slate white with restrained amber hover feedback. Use a compact bilingual `中 / EN` toggle: it is one keyboard-selectable control, its selected option is amber, its inactive option muted slate, and the slash is neutral.

The design-system reference uses the compact navy header from first paint and matches the campaign header’s uppercase, tracked slate-white navigation and restrained amber hover feedback. It retains its own application-route links rather than linking to landing-page section anchors.

For public campaign navigation, English labels are uppercase Inter 700–800 with restrained 0.04–0.06em tracking; Chinese labels retain natural upright Noto Sans SC spacing. Replace the campaign’s active underline with one amber, forward-slanted parallelogram background and centered navy text. The measured indicator slides between labels over 250–350ms while text remains stationary, respects reduced motion, and must not flicker during scroll-spy updates. Inactive labels remain slate white with restrained amber hover feedback. Use a compact bilingual `中 / EN` control: the toggle is keyboard-selectable, its selected option is amber, its inactive option muted slate, and the slash is neutral.

### Featured competition cards

Landing competition cards use the reusable student `CompetitionCard` composition: a single accessible link with information on the left (about 60–65%) and an image surface on the right (about 35–40%). Use 24–32px information padding, a slightly lifted navy surface, a restrained slate border, Kanit 900 Italic uppercase titles, Inter category/body/metadata, and a 44px lower-right arrow target. Do not use decorative item numbers or right-edge accent strips. Reuse the shared dark `SpotlightCard` so the card surface and localized border highlight share one pointer position; hover may gently elevate the card, zoom the image, and translate the arrow, while touch and reduced-motion modes remain static. Use approved CUHK-Shenzhen event photography when supplied; until then, use the local `sports-photo-fallback.png` without implying it documents a real event. On small screens, stack the information above the image while preserving the card link and focus treatment.

## 5. Motion design

Motion is a core design feature, not a decorative afterthought. Prefer animation that communicates hierarchy, state changes, navigation, or physical interaction. Avoid using the same fade-up effect for every section.

| Motion            | Suggested behavior                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| Hero lettering    | Individual letters enter with 20–50px translation, small rotation, and staggered spring settling |
| Scroll reveals    | 16–32px translation, opacity, optional rotation or mask reveal; trigger once by default          |
| Stagger           | 60–120ms between related elements                                                                |
| Hover             | 3–6px lift, 1.02–1.04 scale, optional 2–4 degree tilt on decorative cards                        |
| Press             | Scale to 0.96–0.98 or move down 2–4px, then spring back                                          |
| Menu              | Slide from an edge with initial rotation; settle into a readable, reachable position             |
| Layout changes    | Shared-element or spring transitions for expanding cards, filters, and tab indicators            |
| Ambient motion    | Slow 4–8s floating cycles, 4–8px drift; only a few decorative elements                           |
| Parallax          | Small foreground/background movement relative to scroll; no scroll hijacking                     |
| Scene transitions | Coordinated movement of large shapes and titles, without blocking navigation                     |

### Timing tokens

- Micro feedback: 120–180ms.
- Hover and press transitions: 180–300ms.
- Component transitions: 300–500ms.
- Hero and scene entrances: 500–850ms.
- Default easing: `cubic-bezier(0.22, 1, 0.36, 1)`.
- Suggested spring starting point: stiffness `260`, damping `24`, mass `0.9`; tune by visual testing.

Use subtle overshoot, squash-and-stretch, and bounce for selected game-like elements. Important text and controls must settle quickly. Keep continuous motion away from reading-heavy sections. Never delay access to information until an animation finishes.

## 6. Reference experience

A possible landing-page sequence (adapt to the actual application):

1. **Opening scene:** oversized championship title, layered arena-inspired atmosphere, a prominent action, and integrated campaign navigation. The public landing-page title uses the controlled charged treatment defined in section 15.
2. **Explore scene:** asymmetric, rounded feature cards enter like game objects; each card offers a clear destination.
3. **Competition scene:** a clean scoreboard, schedule, bracket, or other relevant functional content framed by the same playful visual language.
4. **Closing scene:** a bold championship-inspired panel with a clear next step.

Navigation should feel like opening a game menu; entering a new view should feel like moving between scenes. Functional views should be calmer than the landing page.

## 7. Responsive and accessible behavior

- Support mobile, tablet, and desktop. Test at 320, 390, 768, 1024, and 1440px widths.
- On small screens, reduce hero letter sizes and any page-specific decorative rotations, stack content, and convert floating navigation to an accessible anchored panel or drawer.
- Provide touch equivalents for hover interactions. No essential information should be hover-only.
- Use semantic HTML, visible keyboard focus, accessible labels, logical focus order, and touch targets of at least 44×44px where practical.
- Honor `prefers-reduced-motion`: remove parallax, continuous floating, strong rotation, and spring overshoot; use short fades or immediate state changes instead.
- Ensure animation does not flash, trap focus, obscure content, or cause unexpected layout shifts. Provide controls for nonessential persistent motion when needed.

## 8. Implementation guidance

Prefer the project's existing framework and dependencies. For a React/Next.js implementation:

- Tailwind CSS or CSS variables for shared design tokens and responsive styles.
- Motion for React (`motion/react`) for springs, gestures, staggered entrances, and layout transitions.
- CSS transitions and keyframes for simple interactions and lightweight ambient motion.
- GSAP/ScrollTrigger only for genuinely complex scroll choreography; do not install multiple motion libraries unnecessarily.
- Lucide icons or original SVG illustrations with consistent stroke weight.

Animate `transform` and `opacity` whenever possible. Avoid expensive layout-driven animations, excessive blur, large animated shadows, and unnecessary 3D rendering. Reserve space for assets, lazy-load noncritical imagery, and suspend offscreen animation. Aim for smooth interactions on ordinary mobile devices, not just powerful desktops. Self-host essential assets and avoid dependencies on third-party CDNs where possible.

## 9. Do / don't

| Do                                                          | Don't                                                       |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| Create distinctive, scene-based compositions                | Default to a generic SaaS dashboard or template             |
| Use chunky shapes, deliberate rotation, and layered objects | Rotate every card or compromise text readability            |
| Use playful physical motion and responsive feedback         | Add gratuitous animation to every element                   |
| Maintain a consistent championship visual identity          | Introduce random colors, gradients, or visual motifs        |
| Make functional screens calm and efficient                  | Sacrifice usability for spectacle                           |
| Use original graphics and design interpretations            | Copy the reference site's assets, branding, or exact layout |

## 10. Acceptance checklist

- [ ] The four supplied palette colors define a coherent theme across all views.
- [ ] The first screen has a distinctive, expressive composition rather than a generic centered hero.
- [ ] Rounded geometry, asymmetric placement, and layered graphics are visible where appropriate.
- [ ] At least one signature interaction feels like a game menu or physical object interaction.
- [ ] Motion is consistent, purposeful, and varied; state changes remain understandable without it.
- [ ] Functional content is readable, responsive, and easy to navigate.
- [ ] Keyboard, touch, and reduced-motion behavior are supported.
- [ ] No horizontal overflow, broken transitions, or unnecessary animation-related performance issues.

**Design reference:** https://2026.igem.wiki/cuhk-shenzhen/team — visual inspiration from the supplied screenshot; motion specifications in this document are proposed implementation guidance, not a claim about the reference site's exact animation code.

## 11. Finalized typography system

The application self-hosts WOFF2 files through Fontsource packages; production pages must not request fonts from Google Fonts or another runtime CDN.

| Token | Family and weight | Use |
|---|---|---|
| `--font-display` | Kanit 900 Italic | Campaign heroes, championship banners, major scene headings |
| `--font-heading` | Kanit 600–700 | Event titles, secondary headings, card names |
| `--font-body` | Inter 400–700 | Body copy, navigation, controls, labels |
| `--font-score` | Teko 600–700 | Scores, ranks, points, timers and statistical numerals |
| Chinese fallback | Noto Sans SC 400–700 | Simplified Chinese interface text at the corresponding hierarchy |

Display text uses tight line height and letter spacing, responsive `clamp()` sizing, and uppercase/italic styling only where it reinforces the sports hierarchy. Body text, forms, announcements and dense functional content remain upright. Teko numerals always use tabular figures. Do not simulate a missing weight in the browser.

## 12. Reusable interaction patterns

## Responsive layout foundations

Build production layouts from the shared container and spacing tokens rather than one-off viewport calculations. The standard content container is `--content-width` (1160px); wide public compositions may use `--content-width-wide` (1240px). Keep a 16px minimum page gutter on narrow screens and 24px on the design-system/wide documentation surface. Use the 4px-based `--space-*` rhythm: responsive sections step from 48px desktop (`--space-12`) to 40px on small screens, and component grids use 24px / 20px / 16px gaps as their available width changes.

Desktop layouts begin with a 12-column intent, tablet layouts use 8 columns, and mobile layouts use 4 columns. Equal-card groups divide their available columns evenly; primary-content/sidebar layouts use 8/4 on desktop and stack at tablet width. Preserve dense comparison tables in an intentional horizontal-scroll wrapper rather than collapsing their columns into unreadable text. Navigation and action groups wrap or stack before controls fall below their 44px minimum target. Use container queries for reusable compositions that must respond to their allocated width (including embedded previews); do not use CSS zoom or transform scaling to simulate a breakpoint.

The design-system responsive preview renders an unscaled 1440px, 768px, or 390px container with these same grid rules. It must demonstrate actual shared card, match, table, navigation, and action components. `EventTimeline` is the shared schedule primitive: Teko times, Kanit headings, Inter descriptions, a single terminating connector, and explicit `completed`, `active`, or `upcoming` marker states. Its content columns may shrink for narrow space, but long bilingual descriptions must wrap naturally.

Shared pointer primitives live in `src/components/motion/interactions.tsx`:

- `TiltCard`: restrained pointer-relative 3D rotation using motion values and the shared championship spring.
- `MagneticButton`: moves selected campaign actions a maximum of roughly 14px toward a fine pointer.
- `ParallaxLayer`: requestAnimationFrame-throttled viewport pointer response for a few decorative hero layers.
- `CursorSpotlight`: CSS-variable spotlight without React re-rendering on pointer movement.
- `ImageReveal`: one-time clip reveal for image or placeholder surfaces.
- `AnimatedScore`: accessible score wrapper around the shared counter.
- `ImagePlaceholder`, `EventPhotoCard`, and `PhotoGallery`: replaceable, explicitly labeled media surfaces and an accessible expanded view.

Use these selectively. Campaign pages may combine two or three depth layers; functional student views should use only focused tilt, score, or reveal feedback; management forms and tables should avoid cursor parallax. Touch input disables pointer-dependent effects. Reduced motion removes parallax, tilt, continuous pulses, strong rotation and nonessential transforms while preserving content and state.

Timing is centralized through `--motion-micro`, `--motion-ui`, `--motion-scene`, `--ease-out`, and `championshipSpring`. Pointer tracking must write motion values or DOM CSS variables rather than React state. Animate transform, opacity and clip paths; avoid scroll hijacking, large blur animation, layout-driven animation and heavy 3D dependencies.

## 13. Photography and placeholder standard

Prefer authorized CUHK-Shenzhen sports photography with a recorded source, permission/usage basis, descriptive alt text, event/date context and visible credit. An official webpage is not by itself evidence that its images can be republished. Do not download or ship a photograph until usage rights are confirmed.

Until authorized media is supplied, use the code-native `ImagePlaceholder` component. Placeholders must preserve responsive dimensions and never imply that fictional media depicts a real university event. Keep replacement instructions in development tooling or asset metadata, not normal user-facing copy; provide accessible alternative text appropriate to the intended content. When real assets arrive:

1. Store optimized, responsive local files under `public/images/` or the approved media backend.
2. Record source, credit, permission, event and alt text alongside the media record.
3. Reserve dimensions to avoid layout shift; lazy-load below-the-fold media.
4. Preserve a gradient/scrim where required for WCAG AA text contrast.
5. Provide a graceful local fallback if an upload is missing or fails.

The standard fallback for image-driven cards, galleries, news surfaces, and dialogs is `public/images/placeholders/sports-photo-fallback.png`: a neutral gray mountain-and-sun bitmap displayed inside the real image container with `object-fit: cover`. It must reserve the same dimensions and inherit the same radius, crop, hover zoom, and loading treatment as a real photograph. Use descriptive alt text for the intended image; never substitute a blank or white rectangle, developer-facing placeholder copy, or invented event imagery.

## 14. Student and management expression

The signed-out `/` campaign is the most expressive surface: oversized display type, controlled overlap, code-native sports geometry, selective parallax and editorial media layouts. The signed-in `/home` view prioritizes personalized college identity, live or upcoming matches, standings, upcoming matches, college announcements and highlights in a compact dashboard composition. It shares typography and geometry but uses stable grids and calmer motion so scores and schedules remain readable.

Management pages retain the same tokens, font hierarchy and status language but prioritize tables, forms, validation, audit context and keyboard speed. Do not add magnetic controls, ambient parallax, tilted form surfaces or decorative gallery transitions to management workflows.

## Dashboard art direction

Consult the professional references in `public/images/references/designs/` and any existing `docs/design-references/dashboard/README.md` before major dashboard work. The previous generated `dashboard-target.png` is deprecated and must not be treated as a pixel-level target. These references establish visual direction; they do not override the shared component system, documented tokens, reliable domain contracts, accessibility requirements, or this file's media-rights rules.

### Student dashboard

The signed-in student dashboard is a premium digital championship experience rather than a generic SaaS or administrative portal. Its primary purpose is engagement, college identity, sporting excitement, and personal relevance. Use an intentional asymmetric bento composition on the 12-column foundation: establish a clear focal surface, vary card spans by importance, and combine immersive editorial media, standing data, functional controls, and personal context. Do not turn the page into an equal-sized grid of white cards.

Prioritize the composition according to available, reliable data: personalized college and season overview; championship standings; live or featured matches; meaningful performance visualizations; upcoming matches; sporting moments; college announcements; and personal participation or contribution history. Dark navy featured surfaces may sit alongside lighter functional surfaces. Use layered foreground type, low-contrast background typography, oversized ranks or values, local college identity, restrained diagonal speed geometry, and localized blue/amber illumination only where they improve the hierarchy. Decorative layers stay non-interactive, clipped, low contrast, and below content.

Photography is central to this surface. Prefer authorized CUHK-Shenzhen sports-event photography of athletes, teams, competitions, venues, and college communities. Use full-bleed crops with an appropriate gradient or translucent scrim whenever text overlays an image. Never present stock or generated imagery as university coverage, and never substitute a generic sports icon for event photography. When approved photography is unavailable, use the shared `ImagePlaceholder` without developer-facing replacement labels in production.

Visualizations must answer a product question, not decorate empty space. Depending on reliable available data, use appropriate accessible charts for season points progression, college comparisons, points by competition or category, rank movement, participation, individual contributions, or match statistics. Use semantic colors, readable labels, responsive containers, Teko tabular numerals for data emphasis, and meaningful loading, empty, and error states. Do not imply facts, trends, or results that the data does not support.

Use approved shared motion selectively: score transitions, chart entrances or updates, focused cursor illumination, image reveal/parallax, card expansion, and restrained scroll reveals. The dashboard must remain visually compelling without hover. Fine-pointer effects never gate content; touch and reduced-motion modes retain an equally complete static experience, and motion must remain performant and secondary to reading tasks.

### Admin dashboard

The admin dashboard shares the Modern Championship palette, type roles, angular action language, rounded component geometry, and shared controls, but it is deliberately more functional and information-dense. Favor stable tables, filters, forms, audit context, bulk or operational actions, and clear status feedback. Minimize large photographic surfaces and decorative or cursor-reactive motion. Use editorial hierarchy only where it improves scanning or prioritization; never compromise accuracy, keyboard speed, or readability for spectacle.

### Showcase status

The responsive dashboard in the design-system showcase is a temporary component-composition demonstration. It validates shared primitives and responsive behavior only; its temporary content hierarchy, bento layout, and visual composition are not approved as the final student dashboard design. Do not use it as a product-design brief or reproduce it as the production dashboard.

## 15. Public landing hero and electric title

The signed-out landing hero uses a deep-navy field, a centered single-column composition, the integrated transparent campaign navigation, and centered actions. Preserve the hierarchy of “ONE CAMPUS · EIGHT COLLEGES,” the large Kanit 900 Italic “COLLEGE CUP” title, and the amber “OWN THE MOMENT” tagline. Do not insert descriptive copy between the title and actions. The Chinese locale may translate supporting lines, but “COLLEGE CUP” remains the stable brand title.

`HeroBackground` layers reduced-scale, opposing dragon and phoenix contours behind the title using the original geometry from `public/images/hero/dragon-contour.svg` and `phoenix-contour.svg`. The dragon faces right from the left edge; the phoenix faces left from the right, with heads framing the central title. Their open silhouettes extend beyond the hero viewport and remain behind readable content. In the idle state, use a broad, clipped amber horizon glow rising from the bottom center, 7–9% amber silhouette fill, 15–25% selected amber contour illumination, guardian-local glow, restrained navy depth, light vignette, and near-imperceptible grain; the arena must feel cinematic without a strike but remain predominantly clean `#0F172A`. The horizon has no hard edge or literal disc and stays behind both guardians and title.

The hero also includes one aria-hidden, horizontal oversized Chinese text layer in self-hosted Noto Sans SC 900. It is a stationary background treatment that spans about the full hero height, may crop naturally at the viewport edges, and remains behind the guardian silhouettes. Its restrained slate-navy-to-amber text gradient receives only a subtle additive response from the existing shared cursor coordinates; it has no independent pointer system, motion, solid panel, or outline. Keep its resting-state opacity low enough that the metallic COLLEGE CUP wordmark remains the dominant foreground title.

Guardian base silhouettes are fully opaque, normal-compositing dark navy/slate SVG gradient fills using the original paths. Their lower portions receive restrained warm sunrise shading; opacity, animated surfaces, cursor illumination, rim glow, and lightning belong only to separate masked overlay layers. The bases must never animate opacity or allow the decorative Chinese background typography to show through.

A single visibility-aware controller schedules sparse lightning strikes and synchronizes each bolt with a localized radial surface gradient, contour rim, atmospheric bloom, nearby energy trails, and a title-surface reflection. The contour paths are inlined so they can be used as local SVG mask content; their geometry matches the public hero SVG assets. Each event provides position, radius, intensity, duration, and decay/afterglow through shared CSS properties, rather than independent random flashes. Vary strike side, anatomical target, intensity, decay, and interval. Use `--color-amber`, `--color-gold`, and `--color-pale-gold` for the shared glow system; reserve electric blue for UI such as the primary action. Reveal surface areas as well as edges, then decay gradually to the idle scene. Avoid persistent neon outlines, disconnected decorative arcs, rapid flashing, or illumination that competes with the title.

The same controller also provides one fine-pointer environmental light: one cursor position, broad radius, and intensity model are written as CSS properties without React render work. The cursor position is measured from `clientX`/`clientY` against the hero `getBoundingClientRect()`; do not use element-relative pointer coordinates or interpolate the light center. Render one full-hero SVG radial field, then project the actual rendered guardian SVG bounds into that field for masks and rims. This avoids separate creature-local gradients and ensures exactly one spatial illumination center through the title, guardians, and atmosphere. Cursor light is medium-intensity and local; it coexists with low ambient contour visibility and high-intensity lightning. Fade its intensity smoothly on hero exit, disable it for coarse pointers and reduced motion, and pause its work with the hero when offscreen or hidden. Never replace the user’s cursor or apply a hard-edged spotlight.

Hero cursor performance is part of that controller contract: pointer events only record the latest coordinates, and one requestAnimationFrame coordinator applies all visual writes. Cache hero/title geometry through resize or layout lifecycle work rather than reading bounding rectangles on each pointer event. Project the shared guardian light from each guardian SVG's actual rendered transform matrix, not reconstructed viewBox or CSS offsets; while a fine pointer is active, refresh only those two matrices in the shared frame so the light continues to follow the restrained guardian float. Keep the single shared SVG illumination source; do not add component state, duplicate pointer listeners, or independent animation loops for individual guardians or title layers. Prefer transform/opacity movement for ambient layers, reserve expensive SVG blur for brief lightning moments, and cancel the frame, timers, observers, and listeners when the hero is offscreen, hidden, reduced-motion, or unmounted.

The guardian layers use independent, small cursor offsets with interpolated requestAnimationFrame updates, restrained CSS float/breathing, slow amber haze drift, and capped scroll parallax. Pointer handlers must not trigger React renders. Touch devices use lower-frequency strikes without cursor tracking. Pause strikes and ambient motion when the hero is offscreen or the document is hidden. Reduced-motion mode keeps the static navy composition and disables strikes, parallax, floating, and haze drift.

The title stays upright and readable as a large Kanit 900 Italic championship billboard (about 80–85% of desktop viewport width where space permits). Give the italic wordmark sufficient inline padding and slightly open tracking so its first and last letters, surface reflections, and slant retain breathing room without overflow. Its idle material is a bright, restrained satin gradient from white through slate-white to silver (`#FFFFFF`, `#F1F5F9`, `#CBD5E1`), with only a fine highlight and soft depth—never a dark bevel, outline, or embossed treatment. Separate aria-hidden, additive text-clipped layers receive broad local amber/gold/pale-gold illumination from the shared cursor or strike position; lightning fades over roughly 1–2 seconds. These reflections must not darken the title or turn it orange. Fine-pointer hover may produce sparse, branching amber-and-pale-gold discharges confined to the text bounds, with subtle jitter and no large displacement or scaling. Coarse pointers and reduced-motion mode do not simulate title hover.
## 16. Shared-system contract for parallel work

Shared UI lives in `src/components/ui`; shared College Cup presentation components live in `src/components/shared`; product data and feature workflows remain in their owning feature modules. Feature teams must import these public modules before creating a feature-local primitive. Keep production data in repositories/contracts and use clearly marked mock data only in the design-system route.

Foundations are CSS custom properties: semantic navy/blue/amber surfaces, the 4/8px spacing rhythm, `--border-hairline`/`--border-strong`, five standard radii, `--shadow-offset`/`--shadow-elevated`/`--shadow-floating`, z layers (`0`, `10`, `30`, `50`), and the existing motion tokens/spring. The breakpoints are 620px (mobile), 900px (tablet), and the existing 1000px/1440px campaign tuning points. Page content uses the shared container; `html` provides a fixed-header scroll offset and in-page sections retain a local `scroll-margin-top`.

Form controls must use the custom `Select`, `Combobox`, `ListSelector`, `SegmentedControl`, `Radio`, `RadioCard`, `Checkbox`, and `Switch` components. They preserve native button/input semantics, visible focus, 44px targets, disabled/error states, keyboard access, and reduced-motion-safe transitions. Do not reintroduce browser-native select visuals in product surfaces. `Select` supports a label, controlled or uncontrolled value, description, leading content, error, disabled options, Escape, and arrow-key movement. Use `SegmentedControl` for mutually exclusive filters, not tab panels; `Tabs` retains tab semantics.

Shared inputs use a 44–48px target, Inter typography, a two-pixel quiet border, `--radius-sm`, and the common electric-blue focus ring. Search fields remain pill-shaped; selects, comboboxes, date pickers, and text inputs use rounded rectangles. `Combobox` is one trigger with an in-panel search field, rather than adjacent search and select controls. Segmented controls are horizontal single-row pills by default; use a non-pill rectangular container only for an explicitly vertical variant. Date selection uses the shared `DatePicker` popover and its validated `YYYY-MM-DD` manual entry, never a browser-native calendar popup.

Selection indicators have fixed square metrics, no intrinsic padding, `flex-shrink: 0`, and centered block SVGs so checked and unchecked states never shift. A segmented-control parent must not override its flex display or direction: its adjacent options remain in one unwrapped row with a four-pixel inset around the selected blue pill at every breakpoint.

`COLLEGE_PRESENTATION` provides non-official UI presentation accents alongside local emblem assets. It must never be represented as official college branding. Use shared `CollegeIdentityCard`, `StandingsTable`, `MatchCard`, `AnnouncementCard`, `EventTimeline`, `ImpactCard`, and `PointsBreakdown` for presentational domain surfaces. Mock records must be clearly identified within dedicated development/showcase environments. Never expose mock records as verified production information or add development labels to normal production UI.

In grouped domain showcases and dashboard summaries, hierarchy comes from composition and type: the featured college leader is dominant; a live match is secondary; standings stay compact, stable, and directly comparable; notices are quiet informational surfaces. Use Teko with tabular numerals for ranks, points, scores, and timers. Live-match team logos use the supplied plain local PNG files directly beside the team names—never in a badge, ring, or decorative container.

The sports graphic language for reusable domain cards uses clipped CSS geometry: layered diagonal panels, thin speed stripes, and oversized arcs stay behind content and never receive pointer events. The leader card derives its amber championship treatment from rank, while other cards retain the same navy-and-electric-blue structure without claiming an achievement. Preserve the asymmetric 7/5 then 5/7 showcase composition on desktop and stack the four cards at small widths.

Motion primitives are opt-in: tilt, spotlight, magnetic, parallax, image reveal, scroll reveal, and counters use the shared timing/spring tokens. Use them only for decorative or confidence-building feedback; never make functional controls depend on pointer motion. Fine-pointer effects disable on touch and reduced motion removes continuous transforms while retaining content and state. `SpotlightCard` uses one card-relative cursor position for a broad Electric Blue surface glow and a masked border highlight. Keep its white or dark surface, rounded geometry, navy base border, and offset shadow; the light fades over 300ms on leave, stays beneath content, and must never become a uniform neon outline or a second independent light source.

Generic showcase cards use the reusable `showcase-card` hierarchy: a compact informational `StatusBadge` precedes a left-aligned Kanit 900 Italic uppercase title (24–28px desktop, 1.12 line height), followed by Inter 400 muted supporting text. Use 20–24px card padding, 12px label-to-title spacing, and 8px title-to-description spacing. Preserve the card’s existing navy border, rounded geometry, and offset shadow; labels stay visually subordinate and do not replace the title as the primary scanning cue.

Shared data displays offer neutral and sport variants. Sport tables use a clipped navy header, compact Inter labels, Teko rank/value columns, aligned numerical cells, a light-blue first-place row with amber rank, and only a quiet row-hover state. `ImpactCard` supports light and expressive navy-to-blue variants with prop-driven label, value, unit, detail, and achievement emphasis. `PointsBreakdown` supports an optional heading, data-derived contribution bars, semantic positive/negative values, bonus emphasis, and an additive total; do not show bars without a meaningful nonzero comparison.

On the public landing page, the single campaign navbar is transparent and integrated into the hero at the top: no pill field, outer border, shadow, or backdrop blur. Keep its shared content-width alignment, white navigation, amber active state, and three-group layout. The existing hysteresis changes it after 80px of scroll (restoring below 48px) into the fixed, full-width, square-corner dark navy header with 95% opacity, subtle blur, bottom border, and restrained shadow. Other pages retain the dark rectangular header; mobile preserves the same transparent-at-top campaign state and existing accessible drawer.

Motion primitives are opt-in: tilt, spotlight, magnetic, parallax, image reveal, scroll reveal, and counters use the shared timing/spring tokens. Use them only for decorative or confidence-building feedback; never make functional controls depend on pointer motion. Fine-pointer effects disable on touch and reduced motion removes continuous transforms while retaining content and state.

## Domain sports-graphic system

Domain cards use a dedicated, non-interactive background layer for sports graphics. The layer is absolutely positioned inside the card, clips at the card's rounded outer boundary, uses `pointer-events: none`, and remains below all functional content through the shared z-layer tokens. Do not place decorative shapes in the content flow or allow them to overlap labels, emblems, scores, actions, or status indicators.

Centralize the domain treatment through `--sports-graphic-angle` (132deg), stripe width, gap, and opacity tokens. Use a restrained family of diagonal speed stripes, large angular panels, layered translucent shapes, and directional gradients. Keep them low contrast and consistent in angle; fade stripes toward content with a mask or gradient instead of abruptly clipping a pattern inside a card. Decoration should adapt to available card area and extend past its outer edge only where the card itself clips it.

Featured college cards use the transparent emblem asset directly, with no circular container, halo, ring, arc, or logo shadow. Preserve the navy-to-electric-blue field and amber first-place rank/points, while using a small number of broad overlapping angular panels behind content. Leaderboard first place may use a light-blue row and a thin far-edge accent only; numerical data and its PTS label always retain clear space. Match cards may select a sport-specific icon from sport data only when useful; teams and scores remain above any subtle background accent.

## 17. Premium campaign title-screen refinement

The opening hero is a premium championship title screen, not an informational panel. Keep its centered hierarchy compact: a minimal translated campus identifier, followed directly by the metallic title, amber tagline, and two actions. The title must never sit in a frosted, white, or glass panel; its silver-white material is text-clipped to the glyphs and remains crisp against the navy field. Never invent a season, score, sponsor, or event fact. Keep the primary blue action clearly dominant while retaining its accessible 44px target; the secondary action stays visually quieter.

Hero entrances are coordinated and brief: atmosphere and the title are immediately available; only supporting tagline and action content may use a short stagger. The hero remains completely usable before each animation finishes. Keep the background deliberately sparse: subtle atmosphere, grain, and restrained amber/blue illumination stay behind the title; do not add long framing lines, extra ornamental UI, or haze that softens legibility. Guardian silhouettes hold a visible but restrained idle presence with soft amber rims; all guardian and headline cursor illumination remains one broad hero-space light source. Reduced motion removes entry transforms while retaining all content.

### Signature entrance animations

Guardian Awakening is the one-session public landing entrance. It uses the resting hero's actual guardian geometry, Chinese watermark, emblem, and metallic title rather than a duplicate loading scene. Across roughly eight seconds, a navy horizon and watermark appear, guardians enter deliberately, then localized amber contour energy gathers through directional trails into one central field. A restrained pale-gold release wave reveals the actual College Cup emblem at a monumental responsive height; hold it long enough to read before it resolves continuously into the metallic title and supporting content. It must be skippable by a visible keyboard-accessible control and Escape, never replay in the same browser-tab session, and immediately yield the full static hero for reduced motion or failed essential artwork. Ambient lightning and cursor interaction begin only after the entrance ends. Keep it transform- and opacity-led, cancel timers/listeners on skip or unmount, and do not reuse it on dashboard surfaces until a separately approved dashboard entrance exists.

## 18. Bilingual typography contract

Locale changes translate content but never replace role typography. Every role stack is Latin-first: display and headings use `Kanit, Noto Sans SC, sans-serif`; body and controls use `Inter, Noto Sans SC, sans-serif`; scores use `Teko, Noto Sans SC, sans-serif`. This preserves the COLLEGE CUP title, College Cup wordmark, English college names, and numerical displays in their established fonts in both locales, while Noto Sans SC supplies Chinese glyphs through normal font fallback.

Keep `html[lang]` accurate for accessibility, but never apply a locale-wide `font-family` override. Noto Sans SC is self-hosted at 400, 700, and 900 weights. Chinese display headings use upright 900 weight with modest tracking and a more open line height; secondary Chinese headings use 700–800, controls use 600–700, and body/metadata remain 400–600. Do not force English and Chinese into identical line breaks or dimensions; preserve hierarchy, targets, spacing, and interaction behavior while allowing each script to occupy its natural width.

## Shared dialog system

The shared `Dialog` is a compact, content-led surface for confirmation, information, destructive, and form workflows. It uses a white or slate-white field, navy border, 20–28px rounded corners, and a soft navy shadow—never a thick blue offset shadow. A single, low-opacity group of light-blue diagonal stripes may sit in the top-right background and fade toward the content; clip it within the dialog radius and keep it below all content and controls.

Use 24–32px padding, an upright left-aligned content block, and natural content height. Standard confirmation dialogs are responsive up to 620px wide. Titles use Kanit 900 Italic in navy; descriptions use Inter in muted slate with an 8–12px gap. Footer actions align right with a 24–32px gap from the description; use existing outlined secondary and electric-blue primary buttons, or semantic destructive styling where appropriate. Do not add a visual header divider, label, badge, underline, or redundant icon.

The close control is a navy X in a 44px transparent hit target at the top right, with quiet hover/focus feedback and no circular chrome, border, or offset shadow. The dialog must use modal semantics, trap focus, close with Escape, restore focus to its trigger, and honor reduced motion with no transform animation. The translucent navy backdrop uses only a subtle blur.

## 19. Feedback and component state language

Use shared `StatusBadge`, `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`, and `Toast` primitives for loading and feedback rather than feature-local imitations. Status badges use a compact forward-slanted silhouette with subtly clipped corners, formed by a clipped background layer; keep the text and LIVE dot undistorted and centered, with no heavy border, offset shadow, or bevel. English labels are uppercase Kanit 900 Italic with restrained tracking; Chinese labels use Noto Sans SC 700 or 900 without synthetic slant. Width follows content while height and padding remain consistent. LIVE is saturated red with white type and a centered white activity dot; published uses saturated green with white type, draft uses amber with navy type, and issue uses saturated red with white type. Maintain WCAG AA text contrast and never use pastel-only status fills as the primary semantic signal.

Loading surfaces reserve final content space with purposeful skeleton bars and a contained spinner; shimmer is subtle and respects reduced motion. Empty and error cards use a clear visual marker, concise hierarchy, and one recoverable next action where applicable. Success toasts are compact, retain a clear dismiss target, and use a quiet green surface with strong readable type. Feedback motion is short and functional; reduced-motion users receive the same content without repeating shimmer, pulse, or entrance effects.

## 20. Shared dashboard components

The shared `StandingsTable` owns standings presentation, including aligned rank/college/points columns, local emblems, bilingual names, Teko numerical hierarchy and first-place highlighting. Reuse or extend it with a compact dashboard variant; retain the detailed sport-table variant for dedicated views. Never duplicate standings logic. Championship points are cumulative with no fixed upper bound; comparison bars normalize against the current leading total, not 100 points, and handle all-zero totals safely. `ImpactCard` foregrounds are surface-semantic: light cards use navy label/value/unit text and muted slate support text; featured cards use slate-white foregrounds, with amber reserved for the explicit `achievement` accent. Responsive dashboard compositions use shared cards, badges, actions, and feedback states, with `minmax(0, 1fr)`/`min-width: 0` for adaptable grids; table scrolling is local and only used where comparison columns require it.

## 21. Brand visual language — guardians, atmosphere and authentic photography

The existing landing hero is the reference for College Cup's signature visual identity, not a template to reproduce on every page. The dragon and phoenix contours, oversized Chinese background typography, satin-white athletic lettering, deep navy field, amber illumination and slanted geometry form a recognizable family of treatments. Actual CUHK-Shenzhen photography provides the human, local and documentary dimension of that identity. **Photography and brand graphics are complementary, not substitutes.**

### Reusable brand treatments

- Reuse the original `public/images/hero/dragon-contour.svg` and `phoenix-contour.svg` assets. Crop or scale portions of the silhouettes to frame a composition; never redraw them into generic sports ornaments or distort their proportions.
- Use oversized Noto Sans SC background typography selectively on championship-scale compositions. Keep it low contrast, stationary, clipped locally and `aria-hidden`; do not add readable duplicate headings or slogans as decoration.
- Use a restrained amber horizon glow, soft contour illumination or a static localized highlight to connect surfaces to the hero. Reserve metallic text treatments for major display moments; do not apply them to body text or every heading.
- Extend existing shared presentation and motion primitives with configurable backdrop variants when reuse is justified. Suggested variants: campaign, banner, watermark and minimal. Reuse assets, geometry, tokens and motion code rather than copying the full hero controller. Keep the public hero behavior intact.
- Compose in layers: base surface or photograph, directional scrim as necessary, restrained brand artwork, then readable content. Decorative layers must never obscure the subject, intercept interaction or create page overflow.
- Prefer one dominant graphic idea per composition. Avoid stacking generic stripes, halftone patterns, gradients, laurels, icons and guardian artwork merely to fill space.

### Photography-led composition

Use authorized photographs of actual campus buildings, athletes, competitions, teams, venues and college communities whenever they make a surface more informative, engaging or locally recognizable. Photography is a first-class design material, not an optional decoration added after layout work.

- Inspect the existing college-building and sports-event assets before choosing imagery. Match college, sport and event metadata where available; do not infer a specific event or college solely from a filename or visual resemblance.
- Use full-bleed photographic feature cards, editorial crops, galleries and media-led competition compositions. Preserve recognizable buildings, faces and sports action; choose focal positioning intentionally instead of applying a uniform center crop everywhere.
- Use a directional navy scrim behind text and leave the rest of the photograph as vivid as practical. Avoid uniformly darkening images until they become muddy or unrecognizable. Preserve natural colors unless a deliberate, restrained brand treatment improves legibility.
- Let a strong photograph carry the composition on its own. A photo-led card often needs no guardian silhouette, oversized watermark or additional decoration. Conversely, a brand-led campaign surface can use artwork without photography.
- Distinguish decorative representative imagery from verified event coverage and actual livestream footage. Use accurate captions and required credits for documentary media; do not place development-oriented descriptions on decorative backgrounds.
- Follow section 13 for permission, credits, alt text, local optimization, responsive sizing, fallbacks and loading. Uploaded assets are not automatically cleared for publication; confirm rights before shipping.

### Branding intensity by surface

| Surface | Treatment |
|---|---|
| Public landing hero | Full guardian artwork, typography watermark, cinematic lighting and existing controlled motion |
| Major campaign/competition feature | Either a photo-led editorial composition or a brand-led banner; combine selectively |
| Student college identity banner | Actual college building photograph, official crest and bilingual identity; optional cropped guardian or subtle amber lighting |
| My College / competition detail | Authentic local photography and a compact branded introduction where useful |
| Live Arena | Sports photograph or actual video as focal media, athletic scoreboard and status language; restrained graphics only |
| Highlights | Authentic event photography, concise titles and unobtrusive required credits |
| Sidebar | Low-opacity guardian watermark integrated into the glass surface; no competing ornament |
| Standings, schedules, announcements, forms, dialogs | Calm functional surfaces; typography, spacing and meaningful data take priority |
| Management views | Minimal decorative branding; stable operational controls |

Brand the larger compositions, not every individual card. A recognizable College Cup experience should not depend on repeating the shield logo everywhere. Functional surfaces must remain compelling without hover or animation.

## 22. Student dashboard — current implementation direction

These requirements refine the student-specific expression without changing the public campaign or management shell.

### Dark mode

Use semantic theme tokens, scoped to the student experience where needed; retain the existing light palette and brand accents.

| Role | Target |
|---|---|
| Page canvas | `#080B12` |
| Sidebar | `#0D1422` |
| Card surface | `#101827` |
| Nested surface | `#162237` |
| Hover surface | `#1B2A40` |
| Subtle border | `#202C3D` |
| Primary text | `#F8FAFC` |
| Secondary text | `#94A3B8` |
| Interactive blue | `#2563EB` |
| Amber accent | `#F59E0B` |

Use near-black and deep navy as the foundation; avoid washed-out medium-blue cards. Use solid electric-blue compact header actions with opaque white type in both themes. Header actions share slanted geometry and uppercase athletic typography; preserve a visible focus indicator and accessible target. Use navy text on bright amber; where a white-text amber WATCH variant is required, use a sufficiently dark amber and verify WCAG AA. Disabled actions must be distinct from enabled actions. Red LIVE badges communicate actual live status only.

### Layout and hierarchy

- Use a viewport-persistent, floating glass sidebar with compact original logo/wordmark, student navigation, and bottom account control. On desktop, activating the already-selected tab toggles expansion; selecting a different tab navigates without changing the expansion state. No separate collapse button. Provide accessible tooltips and keyboard behavior. Fully hide labels in collapsed mode, never clip them. Keep the account menu compact and use a portal or equivalent to avoid clipping.
- Use the active localized navigation name as the page heading; no promotional eyebrow or redundant dashboard title.
- College identity banner: large unframed official crest, uppercase English name with a larger Chinese subtitle directly beneath (approximately 45–55% of English display size), compact amber MY COLLEGE action to the right, divider, amber rank and white cumulative championship points. Preserve the building photograph and adapt naturally to long names and smaller screens.
- Align outer card heights within each desktop grid row; allow natural heights when stacked. Preserve responsive grids and avoid forced empty space.
- Live Arena: unframed official crests, large VS or real score, appropriate status badge within the media composition, compact centered glass metadata pill containing time and venue, and a clear WATCH action when a valid stream is available. Keep the pill content-sized with breathing room. Never fake a livestream; provide truthful unavailable/upcoming states and a functional schedule action.
- Upcoming matches: compact date-grouped rows with readable times and balanced college crest/name areas. Use `object-fit: contain` and do not crop, mask or distort crests. Use shared presentation variants rather than nesting full-size public cards.
- College updates: concise clickable announcement rows; open full content in an accessible shared dialog with scrolling, focus restoration and appropriate mobile behavior.
- Highlights: compact photo-led cards; no generic photography captions or play controls without actual playable content.

### Content and icon discipline

Every visible label must inform or enable an action. Remove unnecessary text rather than replacing it with a synonym. No demo, mock, preview, placeholder, generic media descriptions, redundant eyebrows or filler in normal production UI. Keep mock-data identification in a dedicated preview/development environment and do not pass simulated facts off as verified. Preserve required credits, disclosures, accessibility text and meaningful feedback. Use match/schedule rather than fixture in student-facing localization; internal contracts remain unchanged.

Do not add icons by default beside headings, labels, buttons or statistics. Keep meaningful navigation, playback, close and theme controls; use official college crests as identity elements. Badges communicate real states rather than decorate space. Prefer intentional whitespace to filler content.

### Broadcast hub

The authenticated Live & Matches route uses the existing dashboard shell and presents one selected match in a 16:9 media surface beside a compact match queue on desktop; the queue stacks below the player on small screens. Reuse the existing fixture, competition, result, crest, status-badge, and button contracts. Use sport photography only as decorative, correctly associated media when no verified stream or competition thumbnail is available. Do not invent video, replay, scores, viewers, clocks, or telemetry: if the current contracts have no stream or replay URL, display a concise unavailable-stream state and retain a match-details action. Live badges are reserved for actual `live` fixture status. College crests retain their aspect ratio with `object-fit: contain`; never crop them to fill media tiles.

## 23. Design review and implementation handoff

Before implementing a visual change, inspect the relevant existing design-system primitives and professional references. Do not build a parallel visual language or use the deprecated generated dashboard target. Preserve feature ownership and shared contracts; coordinate shared changes with other developers. Use actual browser screenshots at 100% zoom where tooling permits, in both themes and responsive widths. Check media cropping, contrast, spacing, hierarchy, keyboard behavior, motion and performance. Passing lint or typecheck is not evidence of visual fidelity. Report limitations honestly and update the owning developer's AI collaboration log.

For the next Developer B pass, prioritize the reusable brand backdrop treatments and college identity banner, then selectively extend the same language to student detail pages. Audit actual imagery before choosing the composition. Avoid duplicating hero lightning, pointer controllers or continuous animations outside the landing hero. Keep functional components calm and preserve the current dashboard structure unless a specific improvement is justified.
