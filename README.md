# DevPath — Curated Developer Learning Platform

DevPath is a structured, curated learning platform designed to help developers learn software engineering without falling into tutorial hell. An Admin organizes hand-picked YouTube videos, official documentation links, learning objectives, and practice assignments into ordered learning paths and modules. Students follow lessons sequentially, track their individual progress, and resume exactly where they left off.

## Tech Stack

- **Backend:** Node.js, Express.js (v5)
- **Database:** MongoDB, Mongoose
- **Frontend:** EJS server-rendered templates, Tailwind CSS (v3), vanilla JavaScript
- **Icons:** Lucide Icons (bundled locally from `node_modules/lucide` into `public/vendor/lucide.min.js`)
- **Authentication & Sessions:** `express-session`, `connect-mongo`, `bcrypt`
- **Validation & Security:** `express-validator`, `helmet` (CSP), `express-rate-limit`, synchronizer-token CSRF protection, safe YouTube embed parsing, URL sanitization, escaped EJS output
- **Deployment:** Render + MongoDB Atlas

## Project Structure

```text
DevPath/
├── config/db.js                  # MongoDB connection helper
├── controllers/                  # MVC request handlers
├── middleware/                   # Auth, Admin RBAC, CSRF, Flash, Rate Limit, Validation, Errors
├── models/                       # Mongoose schemas (User, LearningPath, Module, Lesson, Progress)
├── routes/                       # Express routers
├── scripts/
│   ├── seedAdmin.js              # Creates initial Admin account from env vars
│   └── seedDemo.js               # Optional starter learning paths & lessons
├── src/input.css                 # Tailwind CSS entry point
├── utils/                        # Safe URL/YouTube helpers, slug generator, formatters, progress stats
├── views/                        # Reusable EJS partials, public, auth, student, admin, error views
├── public/                       # Built CSS, vanilla JS, images, vendored Lucide script
├── app.js                        # Express application factory
├── server.js                     # HTTP entrypoint with graceful shutdown
├── render.yaml                   # Render blueprint deployment config
├── tailwind.config.js            # Tailwind theme configuration
└── .env.example                  # Required environment variables template
```

## Features

### Public Pages
- **Landing Page** (`/`) — Platform overview, stats, and featured published paths
- **About Page** (`/about`) — Philosophy behind curated learning
- **Login & Registration** (`/login`, `/register`) — Rate-limited auth with server-side validation

### Student Experience
- **Dashboard** (`/dashboard`) — Active paths, completed lessons, overall progress, Continue Learning card, recently completed lessons, and available paths
- **Learning Paths** (`/paths`, `/paths/:slug`) — Browse, search, filter by difficulty, inspect full module/lesson curriculum with completion progress
- **Lesson Player** (`/lessons/:id`) — Privacy-enhanced YouTube embed (`youtube-nocookie.com`), safe plain-text notes, learning objectives, practice assignments, external resources, Previous/Next navigation, live curriculum sidebar, and instant **Mark as Completed** toggle (CSRF-protected AJAX with graceful form fallback)

### Admin Dashboard
- **Overview** (`/admin`) — Totals for students, paths, modules, lessons, completions, recent students, and recent paths
- **Learning Paths CRUD** (`/admin/paths`) — Create, edit, publish/unpublish, and delete (with confirmation modal and cascade cleanup)
- **Modules CRUD** (`/admin/modules`) — Create under a path, filter, edit, reorder up/down, delete with confirmation
- **Lessons CRUD** (`/admin/lessons`) — Create under a module, live YouTube URL preview, objectives, assignments, dynamic resource link builder, publish/unpublish, reorder up/down, delete with confirmation
- **Students & Progress** (`/admin/students`, `/admin/students/:id/progress`, `/admin/progress`) — Searchable, paginated student directory, learner progress matrix, and per-student breakdown
- **Settings** (`/admin/settings`) — Admin account summary and password update form

## Security Highlights

- **No self-registration as Admin:** `/register` always forces `role: 'student'`.
- **No hardcoded credentials:** Admin account is seeded strictly from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
- **Password hashing:** `bcrypt` with 12 salt rounds; password field excluded by default (`select: false`).
- **Sessions:** Stored persistently in MongoDB (`connect-mongo`), `httpOnly`, `sameSite: 'lax'`, `secure: true` in production, regenerated on login/registration to prevent session fixation.
- **CSRF protection:** Timing-safe session-bound synchronizer token checked on every state-changing request (`_csrf` field or `X-CSRF-Token` header).
- **Safe embeds & links:** Only validated 11-character YouTube video IDs are embedded; only `http://` and `https://` URLs are accepted for thumbnails and resources.
- **XSS prevention:** All user content is rendered using escaped EJS tags (`<%= ... %>`); strict Helmet Content Security Policy allows only self-hosted scripts and YouTube embeds.
- **Duplicate progress prevention:** Unique compound index `{ user: 1, lesson: 1 }` plus atomic `findOneAndUpdate` upsert.

## Local Setup

### 1. Prerequisites
- Node.js 20+ (tested on Node.js 26)
- MongoDB running locally or a MongoDB Atlas connection string

### 2. Install & Configure
```bash
git clone git@github.com:exe64bit/DevPath.git
cd DevPath
npm install
cp .env.example .env
```

Edit `.env` with your local or Atlas values:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/devpath
SESSION_SECRET=use-a-long-random-string-at-least-32-chars
ADMIN_NAME=Your Name
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=YourStrongPassword123
```

### 3. Build Frontend Assets
```bash
npm run build
```
This copies Lucide icons into `public/vendor/lucide.min.js` and compiles minified Tailwind CSS into `public/css/styles.css`.

During development, you can watch Tailwind CSS changes with:
```bash
npm run watch:css
```

### 4. Seed Admin Account (and Optional Demo Paths)
```bash
npm run seed:admin
# Optional starter paths with curated YouTube videos:
npm run seed:demo
```

### 5. Run the Server
```bash
# Development (auto-restart via nodemon)
npm run dev

# Production
npm start
```

Open `http://localhost:3000`. Health check is available at `GET /health`.

## Deploying on Render + MongoDB Atlas

### 1. Set Up MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access.
3. Under **Network Access**, allow connections from Render (e.g., `0.0.0.0/0` for dynamic Render outbound IPs, or Render's static outbound IPs if available).
4. Copy the connection string (`mongodb+srv://...`) and include the database name (e.g., `/devpath`).

### 2. Deploy to Render
You can use the included `render.yaml` Blueprint or create a **Web Service** manually:

- **Repository:** `exe64bit/DevPath`
- **Branch:** `main`
- **Runtime:** Node
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`

Set these **Environment Variables** in Render:
| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your MongoDB Atlas connection string |
| `SESSION_SECRET` | Strong random secret (at least 24+ characters; Render can auto-generate) |
| `ADMIN_NAME` | Admin display name |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD` | Strong admin password (8+ chars) |

> `PORT` is automatically injected by Render and read via `process.env.PORT`.

### 3. Seed the Production Admin Account
Once deployed, run the seed script once from Render's **Shell** tab (or locally pointing `MONGODB_URI` at Atlas):
```bash
npm run seed:admin
```
Optionally add the starter curriculum:
```bash
npm run seed:demo
```

## Available npm Scripts

| Script | Purpose |
| --- | --- |
| `npm start` | Start production Express server |
| `npm run dev` | Start dev server with `nodemon` |
| `npm run build` | Copy vendor Lucide icons and compile minified Tailwind CSS |
| `npm run build:css` | Compile minified Tailwind CSS (`public/css/styles.css`) |
| `npm run watch:css` | Watch and recompile Tailwind CSS |
| `npm run copy:vendor` | Copy `lucide.min.js` into `public/vendor/` |
| `npm run seed:admin` | Create initial Admin user from environment variables |
| `npm run seed:demo` | Seed optional sample learning paths and lessons |

## License

ISC
