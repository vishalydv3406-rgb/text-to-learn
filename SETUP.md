# Connect Text to Learn

**Quick entry** — Once you have the five values below run `npm run setup` in your local terminal. This prompts for the Gemini key and Atlas URI with echo disabled, then your Auth0 domain, SPA client ID and API identifier. It derives the issuer and duplicates the audience where needed. Enter leaves a setting unchanged. Supplying all three Auth0 values together avoids a partial configuration. Run `npm run check:env` afterwards. This wizard only writes the local .env. Hosting providers need their own settings.

Work from the project root. Open the existing .env in your editor. On a fresh clone copy .env.example to .env once. Never share this file, paste its contents into chat, or prefix a secret with VITE_. Keep LOCAL_ONLY=true locally. Vite reads .env when building, so restart Express and rebuild after changes.

## 1 · Gemini

1. Open [Google AI Studio](https://aistudio.google.com/apikey) and sign in. Accept the terms if prompted. Choose a project or import one under Projects.
2. Choose **Create API key**, select the project and name the key. Copy it into GEMINI_API_KEY in .env. Use a key restricted to Gemini. Check quotas and pricing for the chosen model before enabling billing.
3. Leave GEMINI_MODEL unset to use the project's default or enter an available GenerateContent model supporting JSON schema. See [Google's key guide](https://ai.google.dev/gemini-api/docs/api-key).

## 2 · MongoDB Atlas

1. Sign in to [Atlas](https://cloud.mongodb.com/), create a project and choose **Create a cluster**. Select Free if available and choose a region near your backend.
2. Under Security → Database Access, create a password database user, e.g. ttl_app. Give it readWrite on text_to_learn. Save its generated password in a password manager. This is a database account, separate from your Atlas login.
3. Under Network Access → IP Access List add your current IP for local development. Later add the Render service's outbound ranges. Avoid opening access to all addresses.
4. From the cluster choose **Connect → Drivers → Node.js**. Copy the connection string, replace the database username and password placeholders, and insert text_to_learn between the slash and question mark. Preserve Atlas's query options. Percent-encode reserved characters in the username and password only (for example @ becomes %40). Never use an online encoder for a password.
5. Replace the local MONGO_URI in .env with this URI. See [Atlas connection steps](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/).

## 3 · Auth0

1. Open [Auth0](https://manage.auth0.com/). Select a tenant, then **Applications → Applications → Create Application**. Name it Text to Learn and choose Single Page Application.
2. Under Settings, copy **Domain** and **Client ID**. No client secret is required. Set Allowed Callback URLs, Allowed Logout URLs and Allowed Web Origins to http://localhost:5000,http://localhost:5173 in each field. Save changes. Always open localhost when testing these origins.
3. Under **Applications → APIs → Create API**, set the name to Text to Learn API, the identifier to https://text-to-learn.example/api and signing algorithm to RS256. This identifier need not resolve. Copy it exactly to both audience variables. If API access requires explicit application authorization, authorize the SPA for user access.
4. Use the same domain in both places, with https and trailing slash only in AUTH0_ISSUER. See the [Auth0 React guide](https://auth0.com/docs/quickstart/spa/react).

## 4 · Check the local file

Replace the examples with your own values, one assignment per line. Remove a leading # on any active line. Do not duplicate keys.

```dotenv
PORT=5000
LOCAL_ONLY=true
GEMINI_API_KEY=your-private-Gemini-key
MONGO_URI=mongodb+srv://ttl_app:encoded-password@your-cluster.mongodb.net/text_to_learn?retryWrites=true&w=majority
AUTH0_ISSUER=https://your-tenant.auth0.com/
AUTH0_AUDIENCE=https://text-to-learn.example/api
VITE_AUTH0_DOMAIN=your-tenant.auth0.com
VITE_AUTH0_CLIENT_ID=your-SPA-client-id
VITE_AUTH0_AUDIENCE=https://text-to-learn.example/api
```

Run npm run check:env to validate the file locally. This checks formatting only. Stop the old server before restarting. Run npm run build and npm start. Visit http://localhost:5000/api/health and look for ready true and generation gemini. That indicates configuration, not key validity. Open http://localhost:5000, sign in, generate a fresh astronomy course, open a lesson and ask the tutor about a term from that lesson. These live actions use provider quota.

## 5 · Connect and deploy

To authorize deployment from chat, connect Render and Vercel in the app's Apps directory if available. During authorization select the intended workspace. For dashboard deployment, follow the steps below. Grant each hosting provider GitHub access to vishalydv3406-rgb/text-to-learn. Never upload .env.

1. In [Vercel](https://vercel.com/new) import the repository, select main and keep the repository root. Choose Vite and use npm run build with output client/dist. Set VITE_AUTH0_DOMAIN, VITE_AUTH0_CLIENT_ID and VITE_AUTH0_AUDIENCE for Production. Leave VITE_DEMO unset. Deploy to reserve the production domain. The API will be connected in step 4. [Vercel setup](https://vercel.com/docs/getting-started-with-vercel)
2. In [Render](https://dashboard.render.com/) choose New → Blueprint, connect the same repository and review render.yaml. Confirm the free plan if available. Set GEMINI_API_KEY, MONGO_URI, AUTH0_ISSUER and AUTH0_AUDIENCE from .env and CLIENT_ORIGIN to the exact https Vercel production origin without a trailing slash. Do not set LOCAL_ONLY on Render. Optional YOUTUBE_API_KEY enables embedded video searches. [Render Blueprints](https://render.com/docs/infrastructure-as-code)
3. Open the Render service → Connect → Outbound and add its outbound CIDR ranges to the Atlas IP access list. If the first deploy timed out while connecting, redeploy. Check /api/health on the Render URL. [Render outbound addresses](https://render.com/docs/outbound-ip-addresses)
4. In Vercel → Project → Settings → Environment Variables add VITE_API_URL equal to the Render https origin, no trailing slash or /api. Redeploy Production. In Auth0 append the exact Vercel production origin to all three URL lists from step 3 of the local setup. Save. Use a separate production tenant or remove local origins for production-only use.
5. Visit the stable Vercel domain and repeat the login, new course, lesson and tutor test. Verify a second account cannot see the first account's new course. GitHub Pages remains a separate static demo with local search only.

If sign-in loops, compare the exact callback origin and issuer. For 401 responses compare audiences. For CORS errors check CLIENT_ORIGIN. For database timeouts check Atlas network rules and the database user's access. If generation fails, check model access and quota. Do not share tokens or unredacted logs.

