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
