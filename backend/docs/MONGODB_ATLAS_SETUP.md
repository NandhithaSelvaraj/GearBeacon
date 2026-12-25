# MongoDB Atlas Free (M0) Cluster Setup Guide

**Current Status:** MongoDB Atlas integration has been configured and verified locally. The backend successfully connected to Atlas, required indexes were verified, and live database read/write/cleanup tests passed (3/3). Each teammate must configure their own local `.env` and obtain authorized database access before running the backend.
---

## Remaining Setup Steps

### 1. Create a Free M0 Cluster
1. Sign in at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a Project (e.g., `GearBeacon`).
3. Click **Build a Database** → choose **M0 Free** tier → pick the region closest to your team → name the cluster (e.g., `gearbeacon-dev`).

### 2. Create a Least-Privilege Database User
1. Open **Security → Database Access → Add New Database User**.
2. Choose **Password** authentication.
3. Set a strong username/password (avoid special characters or URL-encode them with `encodeURIComponent`).
4. Assign **Built-in Role:** `Read and write to any database` (or scope specifically to the `gearbeacon` database).

### 3. Configure Network Access (IP Allowlist)
1. Open **Security → Network Access → Add IP Address**.
2. Add each authorized developer's current public IP address.
3. Do not use `0.0.0.0/0` for team or production access.
4. Remove outdated IP entries when access is no longer required.

### 4. Copy the Connection String into Local `backend/.env`
1. Click **Database → Connect → Drivers → Node.js**.
2. Copy the `mongodb+srv://...` connection string.
3. Create your local untracked `.env` file from the template:
   ```bash
   cd backend
   cp .env.example .env
   ```
4. Replace the placeholder values in `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<real-user>:<real-password>@<your-cluster>.mongodb.net/gearbeacon?retryWrites=true&w=majority&appName=GearBeacon
   MONGODB_DB_NAME=gearbeacon
   JWT_ACCESS_SECRET=<random-string-at-least-32-chars>
   JWT_REFRESH_SECRET=<distinct-random-string-at-least-32-chars>
   ```
5. **Never commit `backend/.env`** (it is already listed in `backend/.gitignore`).

### 5. Verify Live Connection & Seed Development Data
```bash
cd backend
npm run seed
npm run dev
```
Then confirm health check returns `"mongodb": "connected"`:
```bash
curl http://localhost:5000/api/v1/health
```

### 6. Run Live MongoDB Integration Tests
```bash
cd backend
npm run test:live
```
Once `MONGODB_URI` is configured with a real Atlas URI, the 3 live tests in `tests/live/mongodb.live.test.js` will run automatically instead of skipping.

### 7. Recommended Post-Connection Verification
- Verify MongoDB multi-document transactions work (Atlas M0 supports replica-set transactions natively).
- Verify concurrent double-booking prevention with two simultaneous `POST /api/v1/matching/bookings` requests targeting the last remaining slot.
- Confirm `2dsphere` geospatial workshop discovery returns accurate nearby results sorted by score.
- Share only `.env.example` (never `.env`) with teammates.
