# KhelSetu — Sports Event Management and E-Commerce Platform

KhelSetu is a centralized platform designed to help users manage sports events and purchase sports-related products.

> **Current Stage:** Phase 1 — Project Setup (Development environment, folder structure, initial frontend/backend verification, PostgreSQL database preparation, and Git setup).

---

## Project Objectives

- Provide a unified platform for managing sports events, participant registrations, and volunteer coordination.
- Support an integrated sports e-commerce store with order management and payments.
- Deliver role-based experiences for Admins, Organizers, Volunteers, Participants, Customers, and Visitors.
- Enable future reporting, AI-based budget insights, recommendations, and achievement tracking.

---

## Technology Stack

| Component | Technology | Version |
|---|---|---|
| Frontend | React.js | 19.2.7 |
| CSS Framework | Tailwind CSS | 4.3.x |
| Build Tool | Vite | Compatible with React 19 & Tailwind v4 |
| Backend Runtime | Node.js | v24.15.0 LTS |
| Backend Framework | Express.js | 5.x / 4.x |
| Database | PostgreSQL | 18.4 |
| Cloud Storage | Cloudinary | Configured in later phases |
| Operating System | Windows 11 | Local development |

---

## Project Directory Structure

```text
Khelsetu/
├── frontend/          # React.js + Tailwind CSS + Vite application
├── backend/           # Node.js + Express.js backend application
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── routes/
│       ├── services/
│       ├── middleware/
│       ├── utils/
│       └── app.js
├── database/          # PostgreSQL setup notes and future SQL scripts
├── documentation/     # Project setup and technical documentation
├── .gitignore
├── .env.example
└── README.md
```

---

## Prerequisites

- **Node.js** (v24.15.0 LTS) and **npm**
- **PostgreSQL** (18.4)
- **Git**
- **Visual Studio Code** (recommended)

---

## Installation Instructions

### 1. Frontend Setup

```bash
cd frontend
npm install
```

### 2. Backend Setup

```bash
cd backend
npm install
```

---

## Running the Project Locally

### Start the Backend

```bash
cd backend
npm run dev
```

For production mode:

```bash
cd backend
npm start
```

Health-check endpoint: `GET http://localhost:5000/api/health`

### Start the Frontend

```bash
cd frontend
npm run dev
```

Build for production and preview:

```bash
cd frontend
npm run build
npm run preview
```

---

## PostgreSQL Setup

1. Ensure the `postgresql-x64-18` service is running.
2. Create the empty database `khelsetu_db` (see [database/README.md](./database/README.md) for detailed commands).
3. Update `backend/.env` with your PostgreSQL username and password.

---

## Environment Variables

1. Never commit `.env` files to Git.
2. Copy `backend/.env.example` to `backend/.env`:
   ```bash
   copy backend\.env.example backend\.env
   ```
3. Fill in your local PostgreSQL credentials in `backend/.env`.

---

## Git Workflow

- Git is initialized in the root `Khelsetu/` directory.
- `.gitignore` excludes `node_modules/`, `.env`, `.env.*` (while keeping `.env.example`), `dist/`, `build/`, and log files.
- Check repository status anytime with:
  ```bash
  git status
  ```
