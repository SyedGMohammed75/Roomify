# Roomify

**Roomify** is an AI-first architectural visualization workspace that converts 2D floor plans into photorealistic, top-down 3D renders. Built with React Router v7, React 19, Tailwind CSS v4, TypeScript, and [Puter.js](https://developer.puter.com).

## Features

- **Drag & Drop Floor Plan Upload**: Supports JPG and PNG floor plans up to 50 MB with file validation and progress feedback.
- **AI 3D Architectural Rendering**: Converts 2D floor plans into orthographic top-down 3D renders via `puter.ai.txt2img` (`gemini-2.5-flash-image-preview`) using strict geometry-preserving architectural prompts.
- **Style Presets & Custom Notes**: Customize renders with built-in interior styles (*Modern Daylight*, *Scandinavian*, *Japandi*, *Industrial Loft*, *Luxury Stone*) and optional architectural notes, then regenerate anytime.
- **Interactive Before & After Comparison**: Inspect alignment between your original 2D plan and generated 3D render using a draggable/keyboard-accessible **Split Slider** or **Side-by-Side** view.
- **Studio Inspection & Export**: Toggle between 3D render and 2D plan views, expand in a fullscreen lightbox, rename projects inline, and export high-resolution PNG renders.
- **Puter Cloud Persistence & Hosting**: Authenticate via Puter (`puter.auth`), store project metadata in Puter KV (`puter.kv`), and host source/rendered assets on a dedicated Puter subdomain (`puter.hosting` + `puter.fs`).
- **Workspace Gallery & Community Sharing**: Search and filter between *All*, *My Spaces*, and *Community* projects, toggle public sharing with clipboard link copy, delete personal projects, or explore the built-in *Project Brooklyn* demo without signing in.

## Tech Stack

- **Framework**: React Router v7 (SSR enabled) & React 19
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with Instrument Serif & Inter typography
- **Language**: TypeScript 5.9
- **Cloud & AI Backend**: `@heyputer/puter.js` (Auth, AI `txt2img`, KV, Filesystem, Hosting)
- **Icons**: `lucide-react`

## Project Structure

```text
Roomify/
├── lib/
│   ├── ai.action.ts        # AI 3D render generation & style prompt builder
│   ├── constants.ts        # App constants, render prompt, style presets, demo data
│   ├── puter.action.ts     # Puter auth & KV/worker project CRUD actions
│   ├── puter.hosting.ts    # Puter subdomain initialization & asset uploads
│   └── utils.ts            # Blob, base64, URL, and PNG download helpers
├── roomifyMod/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── home.tsx            # Hero uploader, project gallery, filters, demo CTA
│   │   │   └── visualizer.$id.tsx  # Visualizer studio, style controls, compare & export
│   │   ├── app.css                 # Tailwind v4 theme & component styles
│   │   ├── root.tsx                # Root layout, fonts, and Puter auth context
│   │   └── routes.ts               # Route definitions
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   └── Card.tsx
│   │   ├── AuthRequiredModal.tsx
│   │   ├── CompareSlider.tsx
│   │   ├── Navbar.tsx
│   │   └── Upload.tsx
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── package.json            # Root workspace scripts proxying to roomifyMod
├── type.d.ts               # Shared TypeScript interfaces and types
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### 1. Install Dependencies

Install dependencies inside `roomifyMod`:

```bash
cd roomifyMod
npm install
cd ..
```

### 2. Environment Configuration (Optional)

Copy the example environment file in `roomifyMod/` if you want to configure a custom Puter Worker URL:

```bash
cp roomifyMod/.env.example roomifyMod/.env
```

> **Note:** Roomify works directly via client-side Puter.js (`puter.auth`, `puter.kv`, `puter.hosting`, `puter.ai`) even without running a separate worker server. If `VITE_PUTER_WORKER_URL` is set to a deployed remote worker, project saves will also sync to that endpoint.

### 3. Run in Development

From the repository root:

```bash
npm run dev
```

Or inside `roomifyMod/`:

```bash
npm --prefix roomifyMod run dev
```

### 4. Typecheck, Build, and Production Start

From the repository root:

```bash
npm run typecheck
npm run build
npm run start
```

### Docker Deployment

From `roomifyMod/`:

```bash
cd roomifyMod
docker build -t roomify .
docker run -p 3000:3000 roomify
```
