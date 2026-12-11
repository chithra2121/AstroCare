# Smart Community Health Camp Management System

A full-stack, MongoDB-backed healthcare camp operations platform connecting **Patients**, **Doctors**, **Camp Staff**, and **Administrators**.

## Technology Stack

- **Frontend:** React.js (Vite), JavaScript, React Router DOM, Axios, Tailwind CSS, Lucide React, Recharts
- **Backend:** Node.js, Express.js, REST API, JWT Authentication, `bcrypt`
- **Database:** MongoDB (`mongoose`) with unique & partial indexes, atomic slot reservation (`findOneAndUpdate`), and atomic sequence counters

---

## Project Structure

```
Smart_Community_Health_Camp_Management_System/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Shared UI & role-based DashboardLayout
│   │   ├── context/         # AuthContext (JWT session state)
│   │   ├── pages/           # Landing, Auth, Patient, Doctor, Staff, Admin, Shared
│   │   └── services/        # Axios API client
│   └── package.json
├── server/                  # Node.js + Express backend
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── migrations/          # MongoDB index synchronization script
│   ├── models/              # Mongoose schemas & indexes
│   ├── routes/
│   ├── seeds/               # Development seed script
│   ├── services/
│   ├── utils/
│   ├── validators/
│   ├── app.js
│   ├── server.js
│   ├── db.js
│   └── package.json
└── README.md
```

---

## Setup & Execution Instructions

### 1. Ensure MongoDB is Running

Ensure MongoDB is running locally on `mongodb://127.0.0.1:27017`.

### 2. Configure Environment Variables

Copy the example `.env` files if not already created:

```bash
cd server
cp .env.example .env
```

`server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/smart_health_camp
JWT_SECRET=your_strong_random_jwt_secret_key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
NEAR_EXPIRY_DAYS=30
```

`client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 4. Sync MongoDB Indexes & Seed Data

```bash
cd server
npm run migrate
npm run seed
```

### 5. Start Backend & Frontend Simultaneously

In terminal 1 (Backend):

```bash
cd server
npm run dev
```

In terminal 2 (Frontend):

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Development-Only Test Accounts

> **Security Note:** These accounts are seeded strictly for local development and demonstration. Never use default passwords in production.

| Role              | Email                       | Password       | Notes                                |
| ----------------- | --------------------------- | -------------- | ------------------------------------ |
| Admin             | `admin@healthcamp.local`    | `Admin@1234`   | Full system administration           |
| Camp Staff        | `staff@healthcamp.local`    | `Staff@1234`   | Camp operations, check-in, pharmacy  |
| Doctor (Approved) | `doctor1@healthcamp.local`  | `Doctor@1234`  | General Medicine                     |
| Doctor (Approved) | `doctor2@healthcamp.local`  | `Doctor@1234`  | Pediatrics                           |
| Doctor (Approved) | `doctor3@healthcamp.local`  | `Doctor@1234`  | Cardiology                           |
| Doctor (Pending)  | `doctor4@healthcamp.local`  | `Doctor@1234`  | Awaits admin approval                |
| Patient           | `patient1@healthcamp.local` | `Patient@1234` | Has historical visit & today's token |
| Patient           | `patient2@healthcamp.local` | `Patient@1234` | Registered patient                   |
| Patient           | `patient3@healthcamp.local` | `Patient@1234` | Pediatric patient                    |
