<div align="center">
  <img src="public/app_icon.ico" width="80" height="80" alt="terX Logo">
  <h1>terX</h1>
  <p><b>A modern, secure, and fast SSH management tool for Windows and macOS.</b></p>
  
  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
  [![Platform: Windows & macOS](https://img.shields.io/badge/Platform-Windows%20%26%20macOS-0078d7.svg)](#)
  [![Built with Electron](https://img.shields.io/badge/Built_with-Electron-4B8BBE.svg?logo=electron&logoColor=white)](https://electronjs.org/)
  [![Built with React](https://img.shields.io/badge/UI-React-61DAFB.svg?logo=react&logoColor=black)](https://reactjs.org/)

</div>

---

**terX** is an open-source SSH manager built with Electron, React, and TypeScript. It leverages your system's native OpenSSH client to provide robust, tabbed terminal sessions. Designed with a heavy emphasis on security, terX ensures your credentials are encrypted at rest using OS-level security APIs.

## ✨ Features

- 🖥️ **Modern Workspace** — A beautifully crafted dark theme with draggable tabs, a resizable sidebar, and ghost preview tooltips. Features native macOS glassmorphism effects for a seamless platform experience.
- 🔐 **Zero-Knowledge Encryption** — All credentials are encrypted via AES-256-CBC. The master key is securely locked inside your OS's native secure storage (Windows DPAPI or macOS Keychain via `safeStorage`), meaning only your specific user profile can decrypt it.
- 🗂️ **Smart Organization** — Group, tag, and arrange your hosts using intuitive drag-and-drop.
- 📑 **Tabbed Sessions** — Run multiple SSH sessions concurrently. Instantly duplicate or reconnect tabs.
- ⚡ **Native OpenSSH Integration** — No bundled protocol stacks. terX uses your system's `ssh.exe`, meaning it natively respects your `~/.ssh/config` and `~/.ssh/known_hosts`.
- 📤 **Secure Portable Exports** — Need to move hosts to another PC? Export them with an optional **Transfer Password**. This encrypts the file using AES-256-CBC with a PBKDF2-derived key, making it safe to transfer anywhere.

## 📸 Screenshots

<div align="center">
  <img src="public/screenshot-mac.png" width="48%" alt="macOS Glassmorphism UI">
  <img src="public/screenshot-windows.png" width="48%" alt="Windows Dark Mode UI">
</div>

## 🚀 Getting Started

### Prerequisites

- **OS:** Windows 10 / 11 (x64) and macOS (Intel / Apple Silicon)
- **Runtime:** [Node.js](https://nodejs.org/) (v18+) and npm
- **SSH Client:** Native OpenSSH Client

> **Note:** OpenSSH Client is natively built into macOS. On Windows, if it's not enabled, go to:
> *Settings → Apps → Optional Features → Add a feature → OpenSSH Client*

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/rrlabz/terX.git
cd terX
npm install
```

### Development

To run the application locally with hot-reloading (Vite + Electron):

```bash
npm start
# or
npm run start:dev
```

### Testing

Run the unit test suite (Vitest):

```bash
npm test
```

### Building for Production

To compile the renderer and Electron TypeScript bundles:

```bash
npm run build
```

To package standalone executables:

```bash
# Windows
npm run build:portable
npm run build:setup

# macOS
npm run build:mac
```
The compiled binaries will be located in the `dist/` folder.

### Troubleshooting

**macOS: "App is damaged and can't be opened"**
Since terX is open-source and distributed without a paid Apple Developer certificate, macOS Gatekeeper may flag the downloaded app as damaged. To fix this, move `terX.app` to your `Applications` folder and run the following command in your terminal to remove the quarantine attribute:

```bash
sudo xattr -dr com.apple.quarantine /Applications/terX.app
```

## 🛡️ Security Architecture

terX was built from the ground up to handle your server credentials responsibly.

1. **Local-Only Storage:** Your data never leaves your computer. There are no remote syncs, telemetry, or analytics tracking.
2. **Native OS Key Protection:** The master AES-256 encryption key is protected by the Windows Data Protection API (DPAPI) or macOS Keychain. Even if another user on the same machine accesses your app data folder, they cannot decrypt the keychain.
3. **Strict Electron Sandboxing:** 
   - `contextIsolation: true` prevents the React frontend from accessing Node APIs.
   - A strict IPC whitelist ensures the renderer can only perform explicitly permitted backend actions.
4. **PBKDF2 Export Portability:** JSON exports use an optional user-provided Transfer Password. If provided, the data is encrypted via AES-256-CBC using a key derived from 100,000 PBKDF2 iterations with a random salt.

## 🛠️ Tech Stack

- **Framework:** Electron 42
- **Frontend:** React 18, Vite 8, TypeScript
- **Terminal:** `@xterm/xterm` (v6) with `@xterm/addon-fit`
- **Testing:** Vitest
- **Process Management:** `node-pty` (using prebuilt binaries to bypass Windows C++ compilation)
- **Cryptography:** Node `crypto` module + Electron `safeStorage`

## 🤝 Contributing

Contributions, bug reports, and feature requests are welcome!

### 1. Fork & Clone

```bash
git clone https://github.com/<your-username>/terX.git
cd terX
npm install
```

### 2. Create a Branch

```bash
git checkout -b fix/your-change-name
# or
git checkout -b feat/your-feature-name
```

### 3. Make Your Changes

- Run the app in dev mode with `npm run start:dev`.
- Keep Electron IPC channels explicitly whitelisted in `src/preload/index.ts`.
- Never log decrypted passwords, passphrases, or private key contents.
- Add or update unit tests under `src/shared/__tests__/` when modifying shared utilities.

### 4. Verify Before Opening a PR

Ensure all tests and both production builds pass:

```bash
npm test && npm run build
```

### 5. Submit a Pull Request

- Open a pull request against `main` with a clear summary of the problem and solution.
- Note which OS (`Windows` / `macOS`) you tested on, and include screenshots or recordings for UI changes.
- For larger changes or new features, consider opening an issue first to discuss the approach.

## 🏷️ Releasing (Maintainers)

terX's built-in updater checks GitHub `releases/latest` for `v<version>` tags and matching platform artifacts (`terX-v<version>-macos-<arch>.zip` and `terX-v<version>-win-<arch>.exe`).

1. **Bump the version** in `package.json` (e.g. `1.1.3` → `1.1.4`) and sync `package-lock.json`:

   ```bash
   npm version 1.1.4 --no-git-tag-version
   ```

2. **Verify tests and builds**:

   ```bash
   npm test && npm run build
   ```

3. **Build platform artifacts** (outputs to `dist/`):

   ```bash
   # macOS (.dmg and .zip)
   npm run build:mac

   # Windows (.exe setup and portable)
   npm run build:setup
   npm run build:portable
   ```

4. **Commit and push the git tag**:

   ```bash
   git add package.json package-lock.json
   git commit -m "chore: release v1.1.6"
   git tag -a v1.1.6 -m "Release v1.1.6"
   git push origin main --follow-tags
   ```

5. **Publish the GitHub Release**:
   - Create a new release on GitHub targeting tag `v1.1.6`.
   - Upload the generated artifacts from `dist/` (keep the `terX-v1.1.6-...` filenames intact so auto-update downloads match).

## 👨‍💻 Developer

**Rahul R**  
GitHub: [@rrlabz](https://github.com/rrlabz)

## 📄 License

This project is open-sourced under the **[MIT License](LICENSE)**.
