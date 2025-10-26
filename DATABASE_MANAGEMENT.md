# Database Management

## 🚨 Never commit database files (already in .gitignore)

## 🔧 Commands

**Reset database:**
```bash
rm -f dev.db* && source .venv/bin/activate && alembic upgrade head
```

**Create migration (after model changes):**
```bash
alembic revision --autogenerate -m "description"
```

**Fix locked database:**
```bash
pkill -f uvicorn && rm -f dev.db* && source .venv/bin/activate && alembic upgrade head
```

**Fix migration conflicts:**
```bash
alembic stamp head && alembic upgrade head
```

## 📋 Indications
- Reset database frequently - don't be afraid to start fresh
- Always use migrations for schema changes
- Use separate databases for different environments
