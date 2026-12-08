# KhelSetu — PostgreSQL Database Setup

## Overview

KhelSetu uses **PostgreSQL 18.4** as its primary relational database.

- **Database Name:** `khelsetu_db`
- **Default Port:** `5432`
- **Phase 1 Scope:** Empty database creation and connection verification only. Application tables and relationships will be added in a later phase.

---

## Prerequisites

1. Verify the PostgreSQL service (`postgresql-x64-18`) is running:
   ```powershell
   Get-Service -Name "*postgres*"
   ```
2. On this machine, `psql` is located at:
   ```text
   C:\Program Files\PostgreSQL\18\bin\psql.exe
   ```
   *(Optional)* Add `C:\Program Files\PostgreSQL\18\bin` to your Windows `PATH` so you can run `psql` from any terminal.

---

## Creating the Database

Connect to PostgreSQL as the `postgres` superuser:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -p 5432
```

Then create the empty database:

```sql
CREATE DATABASE khelsetu_db;
```

Verify the database exists:

```sql
\l khelsetu_db
```

Exit `psql`:

```sql
\q
```

---

## Connecting to `khelsetu_db`

### Using `psql`

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -p 5432 -d khelsetu_db
```

### Using `DATABASE_URL` in `backend/.env`

Copy `backend/.env.example` to `backend/.env` and set your credentials:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/khelsetu_db
```

Never commit `backend/.env` or hardcode database passwords in source code.
