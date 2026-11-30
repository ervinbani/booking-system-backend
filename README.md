# booking-system

Multi-tenant hotel booking API built with Node.js, Express 5 and MongoDB (Mongoose).
Each hotel (tenant) manages its own rooms, bookings and staff accounts; data is
isolated per tenant.

## Requirements

- Node.js 22+
- MongoDB running locally (or a connection string)

## Setup

```bash
npm install
cp .env.example .env   # then fill in JWT_SECRET and JWT_REFRESH_SECRET (min 32 chars each)
npm run dev            # or: npm start
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Environment variables

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `production` or `test` |
| `PORT` | `3000` | |
| `MONGODB_URI` | (required) | e.g. `mongodb://localhost:27017/hotel-booking` |
| `JWT_SECRET` | (required) | at least 32 characters |
| `JWT_EXPIRES_IN` | `7d` | access token lifetime |
| `JWT_REFRESH_SECRET` | (required) | at least 32 characters |
| `JWT_REFRESH_EXPIRES_IN` | `30d` | refresh token lifetime |
| `CORS_ORIGIN` | `http://localhost:5173` | frontend origin |

## Tests

```bash
npm test             # run once
npm run test:watch   # watch mode
```

Tests use Vitest and Supertest against a real MongoDB. Each test file creates its
own temporary database (`booking-system-<id>-test`) on `mongodb://localhost:27017`
and drops it when done. Set `MONGODB_TEST_URI` to use a different server
(server address only, without a database name).

## API

All responses are JSON with a `success` flag. Validation errors return `400` with an
`errors` array of `{ path, message }`.

Error responses look like this:

```json
{ "success": false, "code": "room.notFound", "message": "Camera non trovata" }
```

- `code` is a stable key; use it in client logic. The full list is in
  `src/i18n/messages.js`.
- `message` is in the language from the `Accept-Language` header: `en`, `it` or `es`.
  Regional variants such as `it-IT` work, and unsupported languages fall back to English.
- Validation messages in `errors` are translated too.

To add a message, add the key to all three languages in `src/i18n/messages.js` and
throw `new AppError('your.key', status, { param })`. A test checks that every
language has the same keys and placeholders.

Authenticated endpoints need `Authorization: Bearer <accessToken>`. The refresh
token is stored in an httpOnly cookie scoped to `/api/auth`.

### Auth: `/api/auth`

| Method | Path | Description |
|---|---|---|
| POST | `/register` | Create a hotel and its first `tenant_admin` |
| POST | `/login` | Log in; returns access token and sets refresh cookie |
| POST | `/refresh` | New access token from the refresh cookie |
| POST | `/logout` | Clear the refresh cookie |
| GET | `/me` | Current user |
| PATCH | `/password` | Change own password (`currentPassword`, `newPassword`) |

Refresh tokens are stored in the `refreshtokens` collection (one per logged-in
device) and removed automatically when they expire:

- Each `/refresh` replaces the token with a new one (rotation).
- `/logout` revokes the current device's token.
- Reusing a token that was already rotated or revoked ends all of that user's
  sessions, since it suggests the token was stolen.
- Changing or resetting a password, or deactivating a user, revokes all their
  sessions; access tokens issued before a password change are rejected too.

### Rooms: `/api/rooms`

| Method | Path | Roles |
|---|---|---|
| GET | `/` (filters: `type`, `isActive`, `page`, `limit`) | any |
| GET | `/available?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=N` | any |
| GET | `/:id` | any |
| POST | `/` | admin, manager |
| PATCH | `/:id` | admin, manager |
| DELETE | `/:id` (fails if the room has active bookings) | admin, manager |

### Bookings: `/api/bookings`

| Method | Path | Description |
|---|---|---|
| GET | `/` (filters: `status`, `roomId`, `from`, `to`, `page`, `limit`) | List |
| GET | `/:id` | Detail |
| POST | `/` | Create (`roomId`, `checkIn`, `checkOut`, `guestCount`, `guest`, `notes`) |
| PATCH | `/:id` | Change dates, room, guests or notes (pending/confirmed only) |
| PATCH | `/:id/status` | Change status |

Rules:

- A room can't be booked for overlapping dates. The check-out day is free for a new check-in.
  Creating or changing a booking takes a short per-room lock, so simultaneous
  requests for the same room can't both succeed. If the lock stays busy the API returns `503`.
- `guestCount` can't exceed room capacity.
- Price = nights × nightly price, fixed at booking time; recalculated when dates or room change.
- Status flow: `pending` → `confirmed` → `checked_in` → `checked_out`; `pending` and
  `confirmed` can also go to `cancelled`.

### Users: `/api/users` (admins and managers only)

| Method | Path | Description |
|---|---|---|
| GET | `/` (filters: `role`, `isActive`, `search`, `page`, `limit`) | List hotel users |
| GET | `/:id` | Detail |
| POST | `/` | Create a user (default role `staff`) |
| PATCH | `/:id` | Update name, role or `isActive` |
| PATCH | `/:id/password` | Reset a user's password |

Role hierarchy: `super_admin` > `tenant_admin` > `manager` > `team_leader` > `staff`.
You can only create, edit or assign roles strictly below your own, and you can't
edit your own account through these endpoints. `super_admin` can't be assigned via the API.

## Project structure

```
server.js              entry point
src/app.js             Express app and middleware
src/config/            env validation, DB connection
src/controllers/       request handlers
src/middleware/        auth, error handler, language detection
src/models/            Mongoose models
src/routes/            routers
src/services/          availability, room locks, refresh tokens
src/validators/        zod schemas
tests/                 Vitest + Supertest suites
```
