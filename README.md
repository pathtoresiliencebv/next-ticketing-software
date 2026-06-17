# Helpin bknd template

![Preview](https://raw.githubusercontent.com/mvpstack/helpin/main/dashboard-preview.png)

Self-hosted support ticketing software built with Next.js and bknd.

## Setup

1. Create or run a bknd backend.
2. Create the entities listed in `BKND_SCHEMA.md`.
3. Copy `.env.local.example` to `.env.local`.
4. Set `NEXT_PUBLIC_BKND_URL` and `BKND_URL` to your bknd instance URL.
5. Run `npm install --legacy-peer-deps`.
6. Run `npm run dev`.

## Deployment

Deploy the frontend anywhere Next.js runs and add the same environment variables from `.env.local.example`.
