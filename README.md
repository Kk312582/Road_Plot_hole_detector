# Road Quality and Hazard Reporter

An advanced full-stack road safety application that identifies road defects, analyzes road surface quality using Gemini AI, tracks real-time vehicle geolocation, and auto-tags hazard alerts on an interactive, completely free and open-source **Leaflet Map** (powered by OpenStreetMap CartoDB Dark Matter tiles) with an offline SVG telemetry backup grid.

No Google Maps API keys or private billing accounts are needed to run these live interactive vector map decks! This makes it ideal for quick, high-performance hackathon prototypes and free deployments.

This guide provides instructions to run the application locally inside **Visual Studio Code (VS Code)**.

---

## 📋 Prerequisites

To run this application locally on your computer, ensure you have the following installed:

1. **Node.js** (v18.x or higher recommended) - [Download Node.js](https://nodejs.org/)
2. **NPM** (normally bundled with Node.js)
3. **Visual Studio Code** - [Download VS Code](https://code.visualstudio.com/)
4. *(Optional)* **Gemini API Key** - Get a key from the [Google AI Studio Console](https://aistudio.google/) to enable real-time AI image analysis of road surfaces.

---

## 🚀 Steps to Run in VS Code

### 1. Open the Project in VS Code
- Download and extract the project files to a folder on your machine.
- Open VS Code, go to `File > Open Folder...` (or `Open...` on macOS), and select the project root folder.

### 2. Configure Environment Variables
- In the file explorer inside VS Code, find the `.env.example` file.
- Create a new file in the root folder named `.env` (without `.example`).
- Copy the content of `.env.example` into `.env` and fill in your Gemini API key:
  ```env
  GEMINI_API_KEY="YOUR_ACTUAL_GEMINI_API_KEY"
  APP_URL="http://localhost:3000"
  ```
  *(If you do not have a Gemini API key yet, the application will automatically run in high-fidelity mock fallback mode so you can still fully test the system!)*

### 3. Open the Integrated Terminal in VS Code
- Open the built-in terminal in VS Code using the shortcut:
  - **Windows/Linux**: ``Ctrl + ` `` (control + backtick)
  - **macOS**: ``Cmd + ` `` (command + backtick)
  - Or via the top menu: `Terminal > New Terminal`

### 4. Install Dependencies
In the VS Code terminal window, run the following command to download and install all the required Node.js libraries:
```bash
npm install
```

### 5. Launch the Development Server
Once the installation finishes, start the full-stack development server with:
```bash
npm run dev
```

### 6. Open the Application
- The server will boot up and bind to `http://localhost:3000`.
- Hold `Ctrl` (or `Cmd` on macOS) and click the `http://localhost:3000` link printed in your VS Code terminal, or manually type it into your web browser.

---

## 🛠️ Package Script Commands
You can execute these standard scripts in the VS Code Terminal:
- `npm run dev`: Boots up the React frontend (via Vite middleware) and Express backend simultaneously under a single node process at `http://localhost:3000`.
- `npm run build`: Bundles both client-side static assets and the server file to production-ready formats inside the `dist/` directory.
- `npm run start`: Starts the compiled production bundle.
- `npm run lint`: Validates the TypeScript codebase for any compilation errors.

---

## 🌐 Deploying with Git (GitHub)

To publish your code to GitHub and host your application, follow these deployment steps:

### 1. Create a Repository on GitHub
- Go to [GitHub](https://github.com/) and create a new **public** or **private** repository.
- Do **not** check the boxes to initialize with a `README`, `.gitignore`, or license, as these files are already configured in this project.

### 2. Push Existing Local Repository to GitHub
In your local terminal (VS Code terminal), run the following commands to link and push your code:
```bash
# Rename default branch to main
git branch -M main

# Link your local repo to your remote GitHub repo (Replace with your actual repo URL)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY_NAME.git

# Push your code to GitHub
git push -u origin main
```

### 3. Deploy to Cloud Hosting (Render, Heroku, or railway)
Once your code is pushed to GitHub, you can connect it to a free cloud hosting platform:

#### Option A: Render.com (Recommended)
1. Log in to [Render](https://render.com/) and click **New > Web Service**.
2. Connect your GitHub account and select your repository.
3. Configure the following build & start settings:
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
4. Add your Environment Secrets in the **Environment** tab:
   - `GEMINI_API_KEY`: `YOUR_ACTUAL_GEMINI_API_KEY`
   - `NODE_ENV`: `production`

#### Option B: Export from AI Studio Interface
- You can also export this repository directly as a `.ZIP` file or push it to a connected GitHub repo using the **Export to GitHub / ZIP** action in the AI Studio side navigation panel settings.

