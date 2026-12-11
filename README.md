# White Owlz ecommerce

## Production setup

1. Copy `backend/env.example` to `backend/.env` and replace every placeholder.
   - `JWT_SECRET` must be a long random value.
   - `CORS_ORIGINS` is a comma-separated allowlist; wildcard origins are rejected.
   - Use a MongoDB deployment with authentication and TLS for production.
2. Copy `frontend/env.example` to `frontend/.env`.
   - Set `REACT_APP_BACKEND_URL` to the public API origin.
   - Leave it empty only when the frontend and API share one origin.
3. Install and build:

```powershell
cd frontend
npm ci
npm run build

cd ..\backend
python -m pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8000
```

Run the backend behind HTTPS and an application server/process manager. Do not
commit `.env`, credentials, or generated build output.
