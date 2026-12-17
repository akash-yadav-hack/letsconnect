# BaatCheet

A real-time 1-to-1 chat application built with Next.js, Socket.IO, PostgreSQL, and Drizzle ORM.

## Features

- Email + OTP registration and password reset (via Nodemailer)
- Username or email sign-in with Better Auth sessions
- Real-time 1-to-1 messaging, typing indicators, delivery/seen ticks, replies, and message deletion
- Online/offline presence and last seen timestamps
- Contact info drawer, user blocking (hides DP, online status, and blocks delivery), and one-click clear chat
- Profile settings drawer with inline editing, ImageKit avatar uploads, password change, and light/dark mode
- OpenAPI / Swagger UI documentation at `/api-docs`

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript) + custom Node server (`server.ts`)
- **Real-time:** Socket.IO
- **Database:** PostgreSQL + Drizzle ORM
- **Auth:** Better Auth + Zod
- **State & UI:** Zustand, Tailwind CSS, Lucide icons, `next-themes`
- **Media & Email:** ImageKit, Nodemailer

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```

3. Start PostgreSQL (or use Docker):
   ```bash
   docker run -d --name baatcheet-db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=baatcheet -p 5432:5432 postgres:16-alpine
   ```

4. Push the database schema:
   ```bash
   npx drizzle-kit push
   ```

5. Run the development server:
   ```bash
   npm run dev
   ```

Open `http://localhost:3000` in your browser. API docs are available at `http://localhost:3000/api-docs`.

## Deployment

Because `server.ts` runs Socket.IO alongside Next.js, deploy on a Node.js host that supports persistent WebSockets (such as Railway, Render, Fly.io, or a VPS):

```bash
npm run build
npm start
```
