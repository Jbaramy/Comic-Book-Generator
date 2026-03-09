<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1LhZR_a-l_mX2tvELyG1pQkWq4ATKJ-ww

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
   `npm install`
2. Set your keys in `.env.local` (see below)
3. Run the app:
   `npm run dev`

## AI Provider Setup (Gemini + Hugging Face)

You can now choose which provider generates images:

```env
# default: gemini
IMAGE_PROVIDER=gemini

# Gemini
GEMINI_API_KEY=your_gemini_key

# Hugging Face (optional)
HUGGINGFACE_API_KEY=your_hf_token
HF_IMAGE_MODEL=stabilityai/stable-diffusion-xl-base-1.0
```

### Provider behavior
- `IMAGE_PROVIDER=gemini`: uses Gemini image generation first, then falls back to Hugging Face if configured.
- `IMAGE_PROVIDER=huggingface`: uses Hugging Face first, then falls back to Gemini.

## Installable app options (Windows + Android)

Yes — you can ship this as an installable app:

1. **PWA route (recommended first)**
   - Host the app with HTTPS.
   - Add a web app manifest + service worker.
   - Users can “Install app” in Chrome/Edge on Windows and Android.

2. **Windows desktop package**
   - Wrap with Electron or Tauri.
   - Good if you want native installers (`.exe`, MSI) and filesystem access.

3. **Android package**
   - Wrap with Capacitor (using this React web app).
   - Build/sign APK/AAB in Android Studio and publish/install directly.
