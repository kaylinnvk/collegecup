# Architecture

Feature modules own pages and behavior; shared application, components, contracts, adapters, types, and localization provide stable boundaries.

```mermaid
flowchart LR
  UI[React routes and feature UI] --> Q[TanStack Query]
  Q --> C[Async repository contracts]
  C --> M[Deterministic mock adapters]
  C --> S[Supabase adapters - unfinished]
  S --> R[(PostgreSQL + RLS)]
```

Feature code imports shared code or another feature's public index only. `VITE_DATA_MODE` chooses a mode at startup; invalid/unimplemented Supabase mode fails explicitly. Client role guards improve navigation only—RLS/functions are authoritative.

```mermaid
flowchart LR
  Draft --> Pending -->|admin approval| Approved --> Registration --> Attendance --> Results -->|admin approval| Points
  Pending -->|reject| Draft
```

## Route layouts

`PublicLayout` is the persistent shell for public and account-facing routes. It owns the shared route-aware navbar, footer, language control, Dashboard CTA, and scroll restoration. Its canonical navigation targets are `/`, `/colleges`, `/competitions`, `/standings`, and `/highlights`; `/events` and `/rankings` remain redirects for existing inbound links. Detail routes retain their parent navigation state.

`/home` and its nested routes retain the authenticated dashboard layout and sidebar. The public navigation and footer are not rendered inside dashboard routes.
