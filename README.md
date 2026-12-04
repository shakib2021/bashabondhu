## Frontend

Install dependencies with `npm install`, then start the React app with `npm start`.
Set `REACT_APP_GOOGLE_CLIENT_ID`, the Firebase web app values from `.env.example`, and `REACT_APP_API_URL` in `.env.local`. Enable Email/Password under Firebase Console **Authentication > Sign-in method**, configure the Firebase email verification template, and turn on password reset emails so users can receive reset links when they forget their password. New email/password users must verify their address before registration can finish or they can sign in.

Run frontend unit tests once with `npm test`, or use `npm run test:watch` while developing. Run `npm run test:coverage` to produce a V8 coverage report; it enforces at least 80% frontend line and branch coverage. The frontend test suite uses Vitest; backend tests use Node's built-in test runner.

## Backend

The Express and MongoDB API is in [backend](./backend). Follow [backend/README.md](./backend/README.md) to configure MongoDB Atlas, Google OAuth, Firebase Admin credentials, and the API environment before starting it.
Run `npm test` from the backend directory for its test suite, or `npm run test:coverage` there to report backend coverage and enforce 70% line coverage.

## Deployment

- Frontend: https://bashabondhu.netlify.app/ (Netlify, publish directory `build`)
- Backend API: https://bashabondhu-api.onrender.com (Render web service, root directory `backend`)
- Health check: https://bashabondhu-api.onrender.com/api/health

`netlify.toml` sets the production `REACT_APP_API_URL` and the single-page-app redirect, so a Netlify build points at the Render API automatically. `render.yaml` describes the Render web service. See [backend/README.md](./backend/README.md#deploying-the-api-to-render) for the backend environment variables. Render's free plan spins down after inactivity, so the first request after a quiet period can take about 50 seconds.

## Community marketplace

Signed-in users of any account role can list room-related items for sale, browse and search available items, make price offers, respond to offers, and place order requests. Sellers can accept or reject requests from My listings; buyers can track their orders there. Listings do not require admin approval. Buyers and sellers arrange pickup and payment offline.