# Modqueue Prioritizer

A Devvit moderation tool that scores and ranks modqueue items so moderators can
triage the highest-risk content first.

## Features

- **Risk scoring** based on reports, account age, karma, crowd control signals,
  spam flags, and suspicious domains.
- **Subreddit menu action** to generate a prioritized modqueue list on demand.
- **Explainable results** with top reasons and one-click navigation to each
  item.
- **Configurable weights** per subreddit via install settings.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure your app in `devvit.json` (name, settings defaults).
3. Start development:
   ```bash
   npm run dev
   ```
4. Run the tool from the **Subreddit menu → Prioritize modqueue**.

## How It Works

1. A moderator selects **Prioritize modqueue** from the subreddit menu.
2. The app fetches the modqueue and scores each item using configured weights.
3. A results form shows the highest-risk items with clear reasons and links.

## Configuration

The following settings are defined in `devvit.json` under `settings.subreddit`:

- **reportWeight**: score added per report
- **newAccountDays / newAccountWeight**
- **lowKarmaThreshold / lowKarmaWeight**
- **suspiciousDomains / domainWeight**
- **crowdControlWeight**
- **spamWeight**

Update these to reflect your subreddit’s risk tolerance and patterns.

## Tech Stack

- [Devvit](https://developers.reddit.com/)
- [Vite](https://vite.dev/)
- [Hono](https://hono.dev/)
- [TypeScript](https://www.typescriptlang.org/)

## Commands

- `npm run dev`: Playtest in your test subreddit
- `npm run build`: Build the app
- `npm run deploy`: Upload a new version
- `npm run launch`: Submit for review
- `npm run type-check`: Type checking
- `npm run lint`: Linting
- `npm test`: Run tests
