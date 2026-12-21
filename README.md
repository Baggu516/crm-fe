# crm-fe

React UI for Hisab: dashboard, people, loans, and reminders.

## Setup

```bash
npm install
copy .env.example .env
npm run dev
```

The app runs at `http://localhost:5173`. The browser calls `/api` on the same origin. Set `VITE_API_URL` in `.env` to the backend the Vite dev server should proxy to, for example `http://localhost:4000`. Restart `npm run dev` after changing `.env`.
