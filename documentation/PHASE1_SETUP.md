# Phase 1 Technical Setup Notes

This document summarizes the Phase 1 setup decisions for **KhelSetu**:

1. **Node.js Runtime**: Running on installed `v24.15.0` LTS (approved over blueprint's `23.6.0` EOL release).
2. **Frontend**: React `19.2.7` + Tailwind CSS `4.3.x` (`@tailwindcss/vite`) + Vite.
3. **Backend**: Node.js + Express.js (`^5.1.0`) + `dotenv` (`^16.4.7`), with `node --watch src/app.js` for development.
4. **Database**: PostgreSQL `18.4` (`khelsetu_db`), empty in Phase 1.
5. **Environment Configuration**: `.env.example` files at root and `backend/`; local `.env` files are excluded via `.gitignore`.
