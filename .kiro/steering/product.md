---
inclusion: always
---

# Product: Kiroween 2026 website

## What it is
A cinematic, single-page Halloween website for the Kiroween 2026 hackathon. It is front-end only: Vite + React + TypeScript, no backend, no database, no calls to third-party services at runtime. The page has six parts in this order: Hero, About, Dates, Registration, Rules, Footer. Any path other than the home path shows an interactive 404 page.

## Audience
- Developers and students deciding whether to join (beginner-friendly, teams of up to 3).
- Hackathon judges reading the live site, the repo and the `.kiro` folder.

## Hackathon facts (source of truth in the repo: `src/content/event.ts`)
- Organiser: Kiro by AWS, managed on Devpost. Fully online.
- Teams of up to 3 people.
- Projects must be new, built between Oct 30 and Dec 4, 2026.
- Submission deadline: Dec 4, 2026, 2:00 PM PST.
- Categories: Resurrection, Frankenstein, Skeleton Crew, Costume Contest.
- Prize pool: $100,000. Judging Dec 16, 2026 to Jan 29, 2027. Winners announced Feb 3, 2027.
- Hashtag: #KiroweenHackathon26.
- Repo requirement in the official rules: public GitHub repo, open-source licence file, and a `/.kiro` folder at the root that is not git-ignored.

## Rules for working on this product
- **Verify final rules on kiroween.devpost.com.** Devpost overrides anything in this repo. Re-check dates, prizes and rule text before submitting.
- The registration card is a demo. It validates input and shows a confirmation, but it sends nothing and stores nothing. The real sign-up happens on Devpost, and the success panel links there.
- Event facts must be real. No placeholder dates, prizes, names or lorem ipsum.
- Tone: gothic, playful, confident. Copy lives in `src/content/event.ts` (see `structure.md` for the few strings that are still inline).
