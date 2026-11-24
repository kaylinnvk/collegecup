# Data and scoring contracts

Contracts in `src/data/contracts` cover auth/current user, rankings/colleges, event listing/details, registration, attendance, results, point awards/transactions, and student statistics/history. All are asynchronous. Mock implementations are usable now; Supabase repository operations are explicitly unfinished.

Personal defaults are 10 attend, 20 participate, 20 volunteer, 30 organize, 50 third, 75 second, 100 first. Achievement may stack with eligible participation; roles do not stack unless configured. Championship score is `0.6 × achievement + 0.4 × participation`, each 0–100. Missing components yield no combined score. Population gaps, eligibility cohorts, ties, missing categories, and final achievement normalization require explicit policy approval.
