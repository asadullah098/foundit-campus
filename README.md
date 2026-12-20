# FoundIt

FoundIt is a campus lost-and-found board. A finder posts an item, its owner submits a private identifying detail, and the finder records the return after handing it over. The board replaces scattered group chat messages with searchable listings and a clear status for each item.

![FoundIt's light theme with the campus board and sample listings](docs/board.png)

[Dark theme screenshot](docs/board-dark.png)

## What you can do

- Browse by item name, location, category, or status.
- Post an item with a location, found date, description, and optional photo.
- Submit a private claim with an email and an identifying detail.
- Review claims with the listing’s access code, contact a claimant, and confirm the return.
- Switch between light and dark themes. The interface adapts to mobile and respects reduced motion.

## Run the demo

Requires Node.js 22.12 or newer and npm.

```bash
npm ci
npm run demo
```

Open [FoundIt on port 3001](http://127.0.0.1:3001). The demo starts a temporary MongoDB server and loads six fictional listings. The first run may download a MongoDB binary. Demo data resets when the process stops.

To try the full workflow, post a new item, save its private code, and submit a claim from another browser window. In the first window, open **My listings**, select the item, and choose **Review claims**. Confirm the return after selecting the matching claim. The stock demo listings are for browsing and filtering.

## Run with persistent storage

Start a local MongoDB server or create a MongoDB Atlas database. Copy `.env.example` to `.env` and set `MONGODB_URI` to its connection string. Include a database name in the URI.

```bash
npm ci
npm run seed   # optional sample listings
npm run dev
```

Open [the Vite development server](http://127.0.0.1:5173). Vite proxies requests under `/api` to Express. For a local production build, run `npm run build` followed by `npm start` and open port 3001. The server binds to loopback for local evaluation.

## Architecture

| Layer | Responsibility |
| --- | --- |
| React + Vite (`src/`) | Responsive board, search and filters, posting and claim dialogs, theme and listing-code preferences |
| Node.js + Express (`server/`) | REST routes, validation, photo serving, private claim access, and JSON errors |
| MongoDB (`items` collection) | Listing documents with embedded claims, state, and photo data |
| Shared catalog (`shared/`) | Category names and display status |

The listing creation endpoint returns a random, per-listing access code to the finder. MongoDB stores a SHA-256 hash of the code. Public responses expose the claim count and return status. The code grants access to the private claim details for that listing.

The return update matches an authorized listing, a valid claim, and a still-open return status in one MongoDB operation. If two requests race, the second returns HTTP 409 after the first closes the listing. Claim creation similarly checks that the listing is open and blocks a duplicate email before adding the claim.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/items` | List public item summaries |
| POST | `/api/items` | Create a listing and receive its access code |
| GET | `/api/items/:id/photo` | Serve an uploaded image |
| POST | `/api/items/:id/claims` | Submit a claim |
| GET | `/api/items/:id/claims` | Review claims with an `x-listing-key` header |
| POST | `/api/items/:id/return` | Confirm the return with a claim ID and an `x-listing-key` header |

## Testing

```bash
npm test
npx playwright install chromium
npm run test:e2e
```

The Node tests exercise Express over HTTP against a temporary MongoDB server. They verify invalid input, photo persistence, privacy of claim evidence, duplicate claims, simultaneous approvals, and closed listings. Playwright exercises posting, searching, claiming, owner review, recording a return, mobile layout, and theme persistence. Set `FOUNDIT_BROWSER_CHANNEL=chrome` to use a locally installed Google Chrome.

## Known limitations

- Listing access codes are the only finder credentials. A lost access code cannot be recovered. My listings reflects the codes saved on the current browser.
- Finders arrange the handoff by email outside FoundIt. The prototype stores up to 20 claims per item and does not verify campus affiliation.
- Search and filters run in the browser over the full listing collection. A larger deployment would need server-side pagination and moderation.
- Photos are resized in the browser and saved in MongoDB for the small demo. A larger deployment would use object storage.

## AI development experience

OpenAI Codex assisted with implementation. During the testing and debugging phase, I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) with OpenRouter to review three parts of the local project. Code0 read the source and suggested checks. I compared those suggestions with the implementation and ran the checks separately.

| Development activity | Code0’s contribution | Independent verification and outcome |
| --- | --- | --- |
| Claim privacy | Traced the public listing response and the finder-only claim endpoint. It spotted that the test covered a wrong access code but skipped the missing-header case. | Checked the public projection and the access-code parser in `server/app.js`. Added a MongoDB-backed HTTP assertion that an omitted access code returns 403 with only the error message. |
| Concurrent returns | Explained how the conditional MongoDB update closes the listing atomically. It suggested racing two submissions for the same claim, which models a repeated click or retry. | Sent two concurrent HTTP requests for one claim against a fresh listing. Checked for one 200 and one 409, then read MongoDB to verify the persisted claim ID and timestamp matched the successful response. |
| Mobile claim dialog | Suggested explicit overflow handling for long content and a custom keyboard focus trap. | Added vertical overflow and scroll containment. Verified in Chrome that a short mobile viewport can reach the submit button and that the native dialog automatically places focus inside and restores focus on Escape. The existing native dialog handles focus without a custom trap. |

The six images in `public/photos/` were generated with built-in ImageGen from a studio flat-lay contact-sheet prompt. They depict headphones, a bottle, an umbrella, keys, a notebook, and a cap on separate pastel backgrounds.
