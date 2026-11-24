# PRODUCT.md — College Cup | 书院杯

**Status:** Proposed sports-first MVP (team review)
**MVP target:** December 2, 2026 | **Submission:** December 6, 2026

## 1. Product vision

College Cup is a bilingual sports hub for CUHK-Shenzhen, bringing inter-college standings, competitions, match schedules, sporting moments and college updates together. Students can follow and support their college even when they are not competing. Sports is the focus of this release; other campus activity categories are future extensions.

## 2. Users and colleges

Three distinct experiences share one authoritative dataset: the public brand landing page, authenticated student portal and management portal. Guests can browse selected published content without signing in (proposed default); signed-in students receive a college-personalized homepage and can view their own account and participation status. Administrators manage competitions, fixtures, results, points, galleries and announcements. A restricted organizer role is optional after MVP. No student can edit standings or privileged data. Admin authorization must be enforced on the backend.

| College     | Chinese name |
| ----------- | ------------ |
| Shaw        | 逸夫书院     |
| Diligentia  | 学勤书院     |
| Muse        | 思廷书院     |
| Harmonia    | 祥波书院     |
| Ling        | 道扬书院     |
| Minerva     | 厚含书院     |
| Duan Family | 永平书院     |
| Eighth      | 第八书院     |

## 3. Competition structure

An academic-year season contains multiple competition editions, such as the annual Sports Festival (体育节), Freshman Cup (新生杯), University Basketball League and other sport-specific competitions. These are competition series, not individual fixtures. Each edition can contain sport divisions, individual or team contests, fixtures and final placements. Support gender, eligibility and division labels where relevant. Do not assume every event includes all eight colleges or that every match is head-to-head.

Suggested sports: basketball, football, volleyball, badminton, tennis, table tennis, swimming, track and field, billiards and running. Actual competition schedules, rules and official results require verified sources or authorized staff input.

## 4. Public landing page and student portal

### 4.1 Public brand landing page (`/`)

The default experience for signed-out visitors must be a dedicated College Cup brand homepage, not the personalized dashboard or a login form. Introduce the project, celebrate CUHKSZ sports culture and encourage visitors to sign in or register.

Required sections, in order:

1. **Brand hero:** prominent College Cup | 书院杯 title, tagline, championship-inspired visual identity, and clear login/register CTA. Suggested tagline: “Eight colleges. One campus. One championship.”
2. **About College Cup:** concise explanation of the sports hub, cumulative college standings and community purpose.
3. **Meet the colleges:** interactive showcase of all eight residential colleges, linking to their profiles.
4. **Featured competitions:** Sports Festival, Freshman Cup, University Basketball League and other relevant sporting competitions, with links to details.
5. **Sporting highlights:** selected past event photographs, memorable results and links to published recaps.
6. **Closing CTA and footer:** invite students to follow their college; provide login/register links and project information.

Use real CUHKSZ event photography and college assets whenever available and authorized; otherwise use clearly identifiable placeholders. Do not present unrelated stock images as actual campus events. Include image credits and accessible alt text.

This is the most expressive, immersive and interactive part of the application. Follow DESIGN.md for kinetic typography, cursor-responsive decorative objects, layered sporting visuals, scroll-linked motion and scene transitions. Provide touch and reduced-motion equivalents; never make essential navigation dependent on animation or hover. Maintain a calmer, information-oriented student dashboard and a functional admin layout.

Public navigation: About, Colleges, Competitions, Highlights, and Login/Register. As a proposed default, guests may also browse published standings, schedules and selected moments; private student information and management tools remain protected.

### 4.2 Authentication and navigation flow

- Signed-out visitors arriving at `/` see the public brand landing page.
- Login/register CTAs lead to `/login` or `/register`.
- After successful student authentication and required affiliation setup, navigate to `/home`.
- Authorized administrators navigate to `/admin` after login; enforce authorization on the backend.
- Logging out returns the user to `/`. Protected routes require authentication and appropriate permissions.
- Public, student and admin layouts share branding, design tokens, data contracts and backend, but have distinct navigation and purposes.

### 4.3 Logged-in homepage (`/home`)

Display sections in this exact order:

1. **Current college standings (hero / primary highlight).** Show season, all eight colleges, rank, accumulated championship points, user's college highlight, and last update. Provide link to full standings and competition breakdown. Optionally show the user's college rank and gap to leader prominently.
2. **Live matches.** Show currently live fixtures, competition, sport/division, participants, available score and match status, venue and last update. If none, display “No live matches right now” and a link to upcoming fixtures. Admin-entered scores are sufficient for MVP; clearly mark sample live data. Never imply an automatic live feed exists.
3. **Upcoming events and matches.** Show chronological fixtures and competition dates, teams/colleges, sport, venue and time. Distinguish registration events from scheduled fixtures. Link to full schedule and details; provide all-college/my-college filters where useful.
4. **Championship moments.** Image-led cards featuring past competitions, match highlights, celebrations and captions. Link to event recap/gallery. Use authorized images, source/credit and alt text; use clearly labeled placeholders when unavailable.
5. **From your college.** College-specific announcements, team recruitment, match reminders, results and achievements. Most recent first, with publication date and pinned notices. University-wide notices can also appear with explicit labels. Only published content is visible.

Keep the homepage readable on mobile; standings remain the first substantive section. Provide section-specific loading, empty and error states. Follow DESIGN.md for visual expression.

### 4.4 Other pages

| Route                                | Functionality                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `/`                                  | Public brand landing page: hero, about, colleges, competitions, highlights and login/register CTA  |
| `/home`                              | Authenticated personalized sports dashboard with five ordered sections                             |
| `/rankings`                          | Overall and per-competition standings, score breakdown, season, scoring explanation                |
| `/events`                            | Competition directory and fixture schedule; filter by sport, competition, college, date and status |
| `/events/:id`                        | Competition edition details, schedule, published results, related gallery                          |
| `/matches/:id`                       | Fixture/contest details, participants, scores/results, venue and timestamps                        |
| `/colleges`, `/colleges/:slug`       | College identity, standing, points breakdown, fixtures, announcements and moments                  |
| `/moments`                           | Published sports recaps and galleries; filter by competition or college                            |
| `/profile`                           | Account, college affiliation, personal participation/registration status where recorded            |
| `/login`, `/register`, `/onboarding` | Authentication and college affiliation setup                                                       |

My College links to the affiliated college. Students may browse other colleges. MVP does not require personal championship points, badges or an individual leaderboard. Personal participation history and event registration can be added after core sports tracking works; do not show invented participation as verified.

## 5. Management portal

| Route                 | Required functionality                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| `/admin`              | Overview, live/upcoming fixtures, recent results and quick actions                                |
| `/admin/competitions` | Manage competition series, editions, sport/division and publication                               |
| `/admin/matches`      | Create fixtures; set participants, schedule, venue, status and score/result                       |
| `/admin/standings`    | Record/publish college point awards per competition; review totals and correct awards with reason |
| `/admin/moments`      | Manage image uploads, captions, credits and event/college links; publish/unpublish                |
| `/admin/colleges`     | Edit college information and manage announcements with college or university-wide audience        |
| `/admin/users`        | Basic account/affiliation management and authorized role assignments                              |
| `/admin/audit-log`    | Inspect point awards, corrections and privileged publication changes                              |

An administrator can directly publish results and points for the MVP. No separate approval chain is necessary unless organizers are introduced. Management UI should prioritize efficient forms and tables over elaborate animation.

## 6. Standings and results

College championship points accumulate across eligible competitions in the selected season. Replace the previous proposed 60/40 normalized participation model with a simple cumulative total:

`college season points = sum of published championship point awards for that college and season, including signed corrections`

Admin records awards using competition-specific rules. An award identifies season, competition edition, college, optional result/division, points, reason/source, actor and publication timestamp. Sport-specific rules and weights are configurable or recorded per competition; do not invent official point schedules. A match score (e.g. basketball 48–42) is NOT a championship point award. Competition placements and championship credits are separate records. A result may have no award, or multiple explicitly defined awards for different colleges.

Standings are derived from the published award ledger, not independently editable totals. Draft awards do not count. Prevent duplicate publication/retry awards with a stable award identifier and transactional updates. Corrections retain audit history (e.g. reversing or adjusting the original award). Only authorized admins can publish or correct awards. All eight colleges appear, including zero-point colleges in a complete demo season; unknown official data must be labeled unavailable rather than zero. Proposed tie policy: shared ranks (1, 2, 2, 4), pending team approval. Provide per-competition breakdown; no cross-season accumulation.

### Match lifecycle

Scheduled → live → completed; postponed and canceled are explicit alternatives. Admin can update scores/status manually. Published live scores may be provisional. Completion alone does not automatically award championship points unless a documented competition rule exists. Admin publication of awards triggers standings updates. Use refetch/query invalidation for MVP; cross-client automatic refresh/polling is optional. Show last update and no-live empty state.

### Content lifecycle

Announcements and moments: draft → published → archived/unpublished. Only published items appear in student views. Announcements include audience, title/body, publication time, author and optional related event. Moments include title, caption, image, credit/permission, alt text, competition/date and relevant colleges.

## 7. Core data requirements

Shared contracts should cover colleges, profiles, roles, seasons, competition series/editions, sports/divisions, fixtures/contest participants, match scores/results, championship point awards, announcements, media/moments and audit records. Optional participation/registration entities must not block MVP. Use stable IDs, consistent timestamps (display campus local time), publication states and explicit demo/source metadata. Store bilingual titles/content where available. Media uploads require access control, file type/size validation and authorized publication. Protect private student records; public data must not contain private identities or contact details.

## 8. Scope

**P0 — Required:** dedicated public brand landing page with six required sections; role-aware student and admin portals; eight colleges; homepage sections in specified order; season and competition standings derived from admin-managed awards; competition directory; match schedules and results; live-match section with honest empty/demo state and manual status/score updates; past moments/gallery; college announcements; basic authentication and college affiliation; responsive bilingual UI; audit history and meaningful demo data.

**P1 — If time allows:** automatic polling or subscriptions for live scores, richer brackets, registration and personal participation status, organizer permissions, team rosters, favorites, richer gallery interactions and animations.

**P2 — Future:** non-sports categories, personal points and badges, participation-normalized scoring, QR attendance, AI recommendations, university SSO, external official feeds and historical season browsing.

## 9. Three-person ownership

| Member                  | Student-facing features                                                                  | Management-facing features                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A — Championship        | Standings, college profiles, points breakdown                                            | Point awards, corrections, college information, announcements                      |
| B — Sports competitions | Competition directory, fixture schedule, match details, live match components            | Competition editions, fixtures, scores and results                                 |
| C — Student experience  | Public brand landing page, logged-in homepage composition, auth/profile, moments/gallery | Shared portal layouts, admin shell/overview, users/roles, moments/media management |

A owns award and ranking contracts; B provides competition/result identifiers and match data; C consumes shared contracts and composes the homepage using A/B components. A supplies college announcement and standings widgets; B supplies live/upcoming match widgets; C supplies moments and integration. Use shared mock adapters so all can develop independently. Each member owns their module tests, translations, documentation and **mandatory per-member AI collaboration log for every substantive AI-assisted task**, including prompts, human decisions, failures and actual verification results. Follow AGENTS.md; shared changes require coordination.

## 10. Acceptance demo

0. Signed-out visitor opens `/` and sees the College Cup brand hero, college showcase, featured competitions, highlights and login/register CTA. Verify public navigation, responsive interactions and reduced-motion behavior.
1. Student logs in as a member of a demo college and sees current standings, live section, upcoming schedule, moments and college notices in the prescribed order at `/home`; logging out returns to the public landing page.
2. Admin creates a fixture in a competition edition and publishes it; student sees it in upcoming matches after refetch.
3. Admin marks fixture live and enters a score; student sees a live fixture with last-update time. Admin completes it and publishes a result.
4. Admin publishes a competition point award; student sees updated season standings and competition breakdown. Repeat submission does not duplicate points.
5. Admin corrects an award with a reason; standings reconcile and audit history remains.
6. Admin publishes a photo recap and college announcement; appropriate student views display them. Unpublished content stays hidden.
7. Student attempts an unauthorized privileged change; backend denies it. Both portals work in English/Chinese and on mobile/desktop.

Use clearly labeled demo fixtures, scores and imagery. A mock demo is not proof of real backend security or cross-device synchronization. Verify hosting/backend access from mainland China before claiming accessibility.

## 11. Decisions to confirm

- Guest access to published standings, schedules and moments (proposed public access; personalization requires login).
- Final brand tagline and authorized landing-page imagery.

- Whether cumulative standings follow an academic year (proposed) or semester.
- Official or demo competition-specific award rules, eligible colleges/divisions and tie handling.
- Whether the basketball league is college-based or contains other team types; only attributable college awards count.
- Whether P0 needs event registration/personal participation tracking (proposed P1; basic profile remains P0).
- Authorized historical photos, competition records and college assets; use placeholders until available.
- Whether automatic cross-device updates are needed for the demo or refresh is sufficient.

## 12. Delivery

Nov 25: shared contracts, role layouts and mock data; Nov 26–Dec 1: parallel feature development and daily integration; Dec 2: functional MVP; Dec 3–4: testing/polish; Dec 5: demo and submission preparation; Dec 6: submission.

PRODUCT.md defines behavior; DESIGN.md defines appearance; AGENTS.md defines collaboration and AI logging. This sports-first specification supersedes the earlier multi-category scoring and participation-first MVP; update architecture, migrations, mocks and initialization instructions accordingly after team agreement.
