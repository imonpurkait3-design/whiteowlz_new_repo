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

## Vercel deployment

The root `vercel.json` builds the React app from `frontend/`, deploys
`api/index.py` as a Python serverless function, and routes `/api/*` to that
function. The React app uses `/api` in production, so no frontend backend URL
is required when both are hosted on the same Vercel project.

1. Import this repository into Vercel.
2. Keep the project root as the repository root.
3. Add these environment variables in Vercel:

```text
MONGO_URL=mongodb+srv://...
DB_NAME=whiteowlz_db
MONGO_MAX_POOL_SIZE=10
MONGO_SERVER_SELECTION_TIMEOUT_MS=10000
JWT_SECRET=<long-random-secret>
EMERGENT_EMAIL_KEY=<email-provider-key>
EMAIL_FROM_NAME=White Owlz
EMAIL_REPLY_TO=support@example.com
ADMIN_EMAIL=admin@example.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<long-random-password>
CORS_ORIGINS=https://your-project.vercel.app
STRIPE_API_KEY=<stripe-secret-key>
STRIPE_WEBHOOK_SECRET=<stripe-webhook-signing-secret>
```

4. Deploy. Vercel will serve the frontend at `/` and the FastAPI backend at
   `/api/*`.
5. In Stripe, set the webhook endpoint to
   `https://your-project.vercel.app/api/webhook/stripe`.

For a custom domain, update `CORS_ORIGINS` to that domain and set the Stripe
webhook URL to the custom-domain API endpoint. MongoDB must be hosted outside
Vercel, such as MongoDB Atlas, and its network access must allow Vercel.
