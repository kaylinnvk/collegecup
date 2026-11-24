# DESIGN.md — Modern Championship

## 1. Design vision

Build a youthful, energetic, sports-oriented web experience that feels like a polished indie game's interface combined with a modern championship event website. Inspired by the playful composition of the CUHK-Shenzhen iGEM 2026 Team page, use oversized rounded shapes, expressive typography, tilted floating panels, layered scenery, and physical-feeling motion. Adapt the visual language, not the reference site's branding or assets.

**Core principle:** Make users feel like they are exploring a championship, not operating a generic dashboard.

The interface should be creative, tactile, competitive, welcoming, and easy to navigate. Game-inspired presentation does not require points, rewards, or other gamification mechanics.

## 2. Color system

| Token         | Hex       | Role                                                     |
| ------------- | --------- | -------------------------------------------------------- |
| Deep navy     | `#0F172A` | Primary text, dark surfaces, outlines, depth             |
| Electric blue | `#2563EB` | Primary actions, active navigation, major graphics       |
| Amber         | `#F59E0B` | Highlights, achievements, key moments, secondary accents |
| Slate white   | `#F1F5F9` | Light canvas, cards, text on dark surfaces               |

Use navy and slate white as the foundation, blue as the primary interactive color, and amber sparingly for emphasis. Alternate light and dark scenes where useful; do not make every section visually identical. Derive subtle borders, shadows, and hover states from these tokens rather than introducing unrelated colors.

```css
:root {
  --color-navy: #0f172a;
  --color-blue: #2563eb;
  --color-amber: #f59e0b;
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

### Geometry and composition

- Use chunky rounded rectangles, capsule-shaped navigation, and oversized rounded panels. Prefer 20–32px radii for cards and 32–48px for large feature panels.
- Treat important elements as physical objects: cards can overlap, tilt, unfold, slide, or stack like collectible cards.
- Embrace controlled asymmetry. Use varied sizes, staggered positions, and occasional rotations of 3–12 degrees for decorative elements.
- Create depth through layered foreground and background shapes, subtle offset shadows, and deliberate overlap. Avoid excessive glassmorphism and gradients.
- Let oversized decorative graphics extend beyond section boundaries. Clip decorative overflow locally; never introduce horizontal page scrolling or clip functional content.
- Keep functional content aligned to a reliable grid. Scores, schedules, form fields, and readable body text should remain upright and stable.
- Use sporting visual motifs selectively: arena lines, pennants, ticket stubs, scoreboards, podiums, collectible team cards, and championship brackets. Avoid generic trophy imagery everywhere.

### Typography

- Use expressive, heavy, rounded or sporty sans-serif display typography. Suggested fonts: Bricolage Grotesque or Outfit for headings; Inter or a system sans-serif for body copy. Self-host fonts when possible.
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
| Primary button                 | Electric-blue pill or chunky rounded rectangle; strong label             | Small lift on hover; physical press on click; optional arrow movement                              |
| Secondary button               | Navy outline or slate-white surface                                      | Subtle fill, lift, or border change                                                                |
| Feature card                   | Large radius, strong hierarchy, offset composition                       | Gentle tilt/lift; expand into detailed view where useful                                           |
| Team card                      | Collectible-card-inspired portrait or emblem layout                      | Staggered entrance; optional stack/fan interaction                                                 |
| Scoreboard / standings         | Stable, readable, high-contrast rows; tabular scores                     | Animate changed values briefly; do not move rows while users read them unless sorting is requested |
| Tabs / filters                 | Segmented pill controls                                                  | Sliding active indicator; smooth content transition                                                |
| Achievement / winner highlight | Amber accent, medal or pennant motif                                     | Brief celebratory pop; no continuous confetti                                                      |
| Modal / drawer                 | Large rounded panel                                                      | Slide/scale with restrained spring settling; focus management and Escape support                   |
| Loading / empty / error states | Friendly concise copy and simple graphical motifs                        | Useful feedback; non-blocking animation; clear recovery actions                                    |

Only implement patterns relevant to actual product functionality. Do not invent features just to fit the aesthetic.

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

1. **Opening scene:** oversized championship title, layered arena-inspired atmosphere, a prominent action, and a capsule navigation bar. The public landing-page title uses the controlled charged treatment defined in section 15.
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

Until authorized media is supplied, use the code-native `ImagePlaceholder` component. Every placeholder must state that it should be replaced with an authorized event photo, remain visually attractive at responsive aspect ratios and never imply that a fictional image or result depicts a real university event. Placeholder text is part of the accessibility label. When real assets arrive:

1. Store optimized, responsive local files under `public/images/` or the approved media backend.
2. Record source, credit, permission, event and alt text alongside the media record.
3. Reserve dimensions to avoid layout shift; lazy-load below-the-fold media.
4. Preserve a gradient/scrim where required for WCAG AA text contrast.
5. Provide a graceful local fallback if an upload is missing or fails.

## 14. Student and management expression

The signed-out `/` campaign is the most expressive surface: oversized display type, controlled overlap, code-native sports geometry, selective parallax and editorial media layouts. The signed-in `/home` view keeps standings first, followed by live matches, upcoming fixtures, moments and college announcements. It shares typography and geometry but uses stable grids and calmer motion so scores and schedules remain readable.

Management pages retain the same tokens, font hierarchy and status language but prioritize tables, forms, validation, audit context and keyboard speed. Do not add magnetic controls, ambient parallax, tilted form surfaces or decorative gallery transitions to management workflows.

## 15. Public landing hero and electric title

The signed-out landing hero uses a centered, single-column composition with generous negative space and a clean dark navy field. Do not add a dither or dot texture. Keep the floating capsule navigation and centered calls to action. The hierarchy is “ONE CAMPUS · EIGHT COLLEGES,” the large—but breathing-room-conscious—“COLLEGE CUP” brand title in Kanit 900 Italic, then the larger amber “OWN THE MOMENT.” No descriptive paragraph sits between the title and actions. The Chinese locale may translate the supporting lines, but “COLLEGE CUP” remains the stable brand title.

The title remains upright and readable, but fine-pointer hover gives it controlled charged motion: sub-pixel irregular jitter, tiny elastic skew, and very small perspective pulses. Avoid large tilt, obvious displacement, strong scaling, or any motion that destabilizes the hierarchy. Hover immediately creates multiple short, independent, randomized SVG discharges around different parts of the typography. Each 75–175ms discharge follows a curved, bent, irregular main path with one or two smaller branch forks, using a thin bright-white core and restrained electric-blue halo. Continue producing discharges only while hovered; on leave, stop new arcs and allow existing ones to expire naturally. A single subtle brightness flash may mark activation, but the entire title must not pulse repeatedly.

Arcs must read as organic electrical discharges rather than flat polylines or a continuous rectangular border. Avoid long perimeter traces, large lightning strikes, heavy blur, excessive glow, or effects that reduce legibility. Coarse pointers do not need a simulated hover effect because the interaction conveys no essential information.

Behind the title, use occasional low-opacity amber energy trails loosely evocative of rising wings and a coiling creature from the CUHK-Shenzhen crest. These are abstract atmospheric curves, never a traced or literal logo. Their short visible windows dissolve into the dark background and must not compete with the headline. Pause their animation whenever the hero is outside the viewport or the document is hidden. Reduced-motion mode hides ambient trails and disables the title flash, charged motion, and generated arcs while preserving the complete static hierarchy.

Interaction reference: https://codepen.io/OfigenusMaximus/pen/wvRKMoO — use only its crisp white/blue voltage character; do not copy its continuous perimeter paths, long dash sweep, or particle flight.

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

Until authorized media is supplied, use the code-native `ImagePlaceholder` component. Every placeholder must state that it should be replaced with an authorized event photo, remain visually attractive at responsive aspect ratios and never imply that a fictional image or result depicts a real university event. Placeholder text is part of the accessibility label. When real assets arrive:

1. Store optimized, responsive local files under `public/images/` or the approved media backend.
2. Record source, credit, permission, event and alt text alongside the media record.
3. Reserve dimensions to avoid layout shift; lazy-load below-the-fold media.
4. Preserve a gradient/scrim where required for WCAG AA text contrast.
5. Provide a graceful local fallback if an upload is missing or fails.

## 14. Student and management expression

The signed-out `/` campaign is the most expressive surface: oversized display type, controlled overlap, code-native sports geometry, selective parallax and editorial media layouts. The signed-in `/home` view keeps standings first, followed by live matches, upcoming fixtures, moments and college announcements. It shares typography and geometry but uses stable grids and calmer motion so scores and schedules remain readable.

Management pages retain the same tokens, font hierarchy and status language but prioritize tables, forms, validation, audit context and keyboard speed. Do not add magnetic controls, ambient parallax, tilted form surfaces or decorative gallery transitions to management workflows.
