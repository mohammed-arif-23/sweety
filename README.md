# Sweety

A blood glucose journal built with React, Express and PostgreSQL for the Kenpath junior full stack developer assessment.

## Features

- Patient registration and login with bcrypt password hashing and signed JWTs.
- Create, edit and delete personal readings with four daily slots.
- Integer glucose values of 40–600 mg/dl, no future dates and one reading per user, date and slot.
- Daily, month-to-date and previous calendar month reports with high, low, average and count.
- Paginated reading history, responsive screens and Recharts daily-average trends.
- Read-only doctor reports restricted to assigned patients.

## Local setup

Requirements: Node.js 20 or newer, npm and PostgreSQL.

```bash
git clone https://github.com/mohammed-arif-23/sweety.git
cd sweety
npm install
cp .env.example .env
```

Create the `sweety` PostgreSQL database (and `sweety_test` for integration checks) with your PostgreSQL tools. Edit `.env` with your own database credentials and a random JWT secret of at least 32 characters. Generate a secret using:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

```bash
npm run db:setup
npm run db:seed
npm run dev:server
```

In a second terminal:

```bash
npm run dev:client
```

Open http://localhost:5173. The Vite proxy forwards API requests to port 4000. The default timezone is Asia/Kolkata.

## Synthetic demo data

Use the seed script only with a disposable development database, not production. It creates or resets three demo accounts and inserts up to 62 days of fictional glucose readings for the assigned patient. Re-running it does not duplicate readings.

| Role | Email | Demo password |
| --- | --- | --- |
| Patient | patient@example.test | SweetyDemo123! |
| Doctor | doctor@example.test | SweetyDemo123! |
| Unassigned patient | other@example.test | SweetyDemo123! |

The doctor is assigned to Demo Patient only. Newly registered accounts are patients.

## API

All endpoints except health, registration and login require an Authorization header with a Bearer token.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | Health response |
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Authenticate |
| GET | /api/me | Current user |
| GET | /api/readings?page=1&limit=20 | Paginated personal readings |
| POST | /api/readings | Create reading |
| PUT | /api/readings/:id | Update own reading |
| DELETE | /api/readings/:id | Delete own reading |
| GET | /api/reports?date=YYYY-MM-DD | Personal report |
| GET | /api/patients | Doctor's assigned patients |
| GET | /api/reports?date=YYYY-MM-DD&patientId=ID | Assigned patient report |

Reading input: `{"date":"2026-12-01","slot":"morning","value":105}`. Slots are morning (fasting), breakfast, lunch and dinner (after the meal).

## Verification

Run `npm run build` to check the client production build. The verification workflow, when available, runs domain and database integration checks against a disposable database and captures browser screenshots as an Actions artifact. See [Actions](https://github.com/mohammed-arif-23/sweety/actions) for actual results; a workflow definition is not proof of a successful run.

## Notes

- Previous month means the complete calendar month before the selected report date. Month-to-date ends at the selected date.
- Chart points are daily averages; days without readings are gaps.
- The database uniqueness constraint also protects against concurrent duplicate submissions.
- Doctor assignments are provisioned in the database; there is no public doctor registration or assignment management screen.
- JWTs expire after eight hours and are stored in session storage. Production improvements include secure cookie-based sessions, HTTPS, password recovery, auditing and configurable timezone handling.
- All seed data is fictional. The journal is not a medical diagnosis or treatment tool.
