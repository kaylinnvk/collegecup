# College Cup | 书院杯

[English](README.md) | [简体中文](README-CN.md)

Bilingual, mock-first foundation for a campus engagement and inter-college championship platform. All bundled events, rankings, accounts, emblems, and results are simulated—not official CUHKSZ information.

Depending on your network, you may need a VPN to access the deployed website.

![College Cup home page](docs/screenshots/home-hero.jpg)

## Contents

- [Features](#features)
  - [Public site](#public-site)
  - [Accounts](#accounts)
  - [Student dashboard](#student-dashboard-home)
  - [Language, themes, and devices](#language-themes-and-devices)
- [Routes](#routes)
- [Start](#start)

## Features

Everything is available in English and Chinese (switch at the top right), and layouts adapt to desktop, tablet, and phone. Animations respect the reduced-motion setting.

### Public site

#### Home (`/`)

The landing page introduces the championship in four sections:

1. **Hero**: the championship title for the 2026/2027 season. Signed-in visitors get a Dashboard button here.
2. **Meet the colleges**: all eight colleges with their crests. Each card opens the college's profile.
3. **Featured competitions**: ongoing and recent competitions with dates, status, and sports. "Explore the schedule" opens the competitions page at the top.
4. **Sporting highlights**: a ring carousel of recent events. It turns on its own and pauses while you hover, touch, or use the keyboard. Each card shows photos, a short description, and the winning colleges.

The closing section invites visitors to join. Signed-in visitors don't see the sign-up prompts.

| Meet the colleges | Featured competitions |
| --- | --- |
| ![Colleges section](docs/screenshots/home-colleges.jpg) | ![Competitions section](docs/screenshots/home-competitions.jpg) |

![Highlights carousel](docs/screenshots/home-highlights.jpg)

#### Competitions (`/competitions`)

Every competition with its dates, status, description, and sports, filterable by ongoing, upcoming, or past.

![Competitions page](docs/screenshots/competitions.jpg)

Each competition page (`/competitions/:id`) lists its fixtures, filterable by sport and division. Scores appear once results are published. Each match has its own page (`/matches/:id`) with the teams, status, time, and venue.

| Competition | Match |
| --- | --- |
| ![Competition page](docs/screenshots/competition.jpg) | ![Match page](docs/screenshots/match.jpg) |

#### Standings (`/standings`)

The college table, ranked by championship points.

![Standings](docs/screenshots/standings.jpg)

#### Colleges (`/colleges`)

Every college with its crest and English and Chinese names. Each one has a profile page (`/colleges/:slug`).

| Colleges | College profile |
| --- | --- |
| ![Colleges](docs/screenshots/colleges.jpg) | ![College profile](docs/screenshots/college-profile.jpg) |

#### Highlights (`/highlights`)

Past events, newest first, filterable by sport. Each event has a photo carousel, a description, and its winners by division.

![Highlights](docs/screenshots/highlights.jpg)

### Accounts

- Create an account with your email, password, and password confirmation. Follow the confirmation link, then sign in.
- Choose and confirm your college during onboarding. The selection takes effect immediately, then you can continue to the dashboard.
- Edit your display name from your profile.
- The profile menu in the header links to your profile and dashboard, and signs you out.

| Page | Screenshot |
| --- | --- |
| Sign in | ![Sign in](docs/screenshots/login.jpg) |
| Create account | ![Create account](docs/screenshots/register.jpg) |
| Onboarding | ![Onboarding complete](docs/screenshots/onboarding.jpg) |

### Student dashboard (`/home`)

The dashboard is personalized to the signed-in student's college. The sidebar links to each section, and the College Cup logo returns to the home page.

#### Overview

Your college's rank and points, the live or next match, the full table, upcoming matches, and your college's latest updates.

![Dashboard overview](docs/screenshots/dashboard-overview.jpg)

#### Live & Matches (`/home/matches`)

Every match, filterable by sport, competition, college, and status.

![Live and matches](docs/screenshots/dashboard-matches.jpg)

#### Standings (`/home/standings`)

Your college's points history beside the full table. Each award or correction shows:

- the reason (a win, a podium finish, participation, volunteering, or a score correction);
- the points before and after;
- the rank before and after;
- which colleges it passed.

It also notes when another college moved above yours. Totals always match the current table.

![Dashboard standings](docs/screenshots/dashboard-standings.jpg)

#### Announcements (`/home/announcements`)

University-wide notices and notices for your own college, newest first. Open one to read it in full.

| Announcements | Announcement |
| --- | --- |
| ![Announcements](docs/screenshots/dashboard-announcements.jpg) | ![Announcement dialog](docs/screenshots/dashboard-announcement-dialog.jpg) |

### Language, themes, and devices

- **English and Chinese**: every page and notice is translated. The language switch is in the header, or in the sidebar on the dashboard.
- **Light and dark themes**: available on the dashboard, along with a collapsible sidebar.
- **Phones and tablets**: layouts reflow for smaller screens, and the dashboard uses a tab bar on phones.

![Chinese home page](docs/screenshots/home-zh.jpg)

![Dashboard dark theme](docs/screenshots/dashboard-dark.jpg)

| Dashboard on a phone | Standings on a phone |
| --- | --- |
| <img src="docs/screenshots/mobile-dashboard.jpg" alt="Dashboard on a phone" width="300"> | <img src="docs/screenshots/mobile-standings.jpg" alt="Standings on a phone" width="300"> |

## Routes

| Route | Page |
| --- | --- |
| `/` | Home |
| `/competitions`, `/competitions/:id` | Competitions and competition detail |
| `/matches/:id` | Match detail |
| `/standings` | College standings |
| `/colleges`, `/colleges/:slug` | Colleges and college profile |
| `/highlights` | Highlights |
| `/login`, `/register`, `/onboarding` | Sign in, account creation, and college onboarding |
| `/profile` | Profile |
| `/home` | Student dashboard overview |
| `/home/matches`, `/home/standings`, `/home/announcements` | Dashboard sections |

`/events` redirects to `/competitions`, and `/rankings` redirects to `/standings`.

## Start

```bash
nvm use
npm ci
copy .env.example .env.local
npm run dev
```

Mock mode works without credentials. See `CONTRIBUTING.md` for the three-developer workflow, `FEATURE_OWNERSHIP.md` for surface boundaries, `docs/DEVELOPMENT.md` for local development, `docs/DATABASE.md` for the local Supabase Auth and profile foundation, `docs/DEPLOYMENT.md` for hosting, and `AGENTS.md` for repository rules. Run `npm run check` for the full local verification pipeline. Supabase mode supports the account flows. Sports data adapters remain deferred.
