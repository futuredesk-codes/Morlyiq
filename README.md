# MorlyIQ

## Project Setup

### Prerequisites

- Node.js 20.9 or later
- npm
- MongoDB (local or a hosted cluster)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/futuredesk-codes/Morlyiq.git
cd Morlyiq
```

### 2. Install dependencies

Each application is installed from its own folder.

```bash
cd backend && npm ci
cd ../MorlyCLient && npm ci
cd ../Admin && npm ci
cd ../Morlyiq-website && npm ci
```

### 3. Configure environment variables

**Backend**: copy `backend/.env.example` to `backend/.env` and fill in the values.

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
CLIENT_URL=http://localhost:5173,http://localhost:5174,http://localhost:3000

JWT_SECRET=<long-random-secret>
CLIENT_JWT_SECRET=<long-random-secret>
ADMIN_JWT_SECRET=<long-random-secret>
```

**Client Panel**: create `MorlyCLient/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

**Admin Console**: create `Admin/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

**Website** (optional): create `Morlyiq-website/.env.local`

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Seed the database

Set the `ADMIN_SEED_NAME`, `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` values in `backend/.env`, then run:

```bash
cd backend
npm run seed:admin-roles
npm run seed:admin
npm run seed:admin-features
npm run seed:admin-cdt
npm run seed:admin-plans
```

### 5. Run the applications

Open four terminals:

```bash
# API: http://localhost:5000
cd backend
npm run dev

# Client Panel: http://localhost:5173
cd MorlyCLient
npm run dev -- --port 5173

# Admin Console: http://localhost:5174
cd Admin
npm run dev -- --port 5174

# Website: http://localhost:3000
cd Morlyiq-website
npm run dev
```

Check that the API is running at `http://localhost:5000/api/health`.
