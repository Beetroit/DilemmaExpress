# Dilemma Express

A 60-second comic-noir daily survival game built natively for Reddit Interactive Posts with **Devvit Web**.

You are the conductor of the last evacuation train out of Sector 9. At six stations before the Citadel, desperate passengers—and 2-seat families—beg to board while the horde closes in behind you.

## How to Play
- **2-Beat Station Clock:** Read the passenger's portrait tells and dossier clues during **Beat 1 (Observe)**, then commit before **Beat 2 (Door Lock)** runs out.
- **Tactical Split-Scanner:** Spend limited scanner charges (`-1.0s` clock cost) on **Bio-Scan** (check for infection) or **Check Bag** (discover spare fuel, medkits, batteries, or contraband).
- **Competing Pressures:** Balance **Fuel** (`-14%` to `-19%` per stop), **Hull**, **Humanity**, and **5 Cabin Seats**.
- **Shared Daily Route:** Every Redditor faces the exact same seeded 6-stop route each day (`00:00 UTC`), with live **"What Did Reddit Do?"** hive-mind percentages, daily leaderboards, streaks, milestone flairs, and 1-click spoiler-free comment recaps.
- **30s Training Run & Archive:** New conductors can play the paused-clock 2-stop guided tour or replay yesterday's and practice routes anytime.

## Development
```bash
pnpm install
pnpm run typecheck
pnpm run test:engine
pnpm run build
pnpm exec devvit playtest <your_subreddit>
```
