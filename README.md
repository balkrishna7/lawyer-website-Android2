# Ashwani Tripathi & Associates Mobile App

React Native + Expo Android app for the existing lawyer website/backend.

## Setup

1. Install dependencies:

```powershell
cd mobile
npm install
```

2. Check the backend URL in `src/config.js`.

```js
export const API_BASE_URL = "https://ashwani-tripathi-associates.onrender.com";
```

If your Render URL is different, replace it there.

You can also run Expo with an environment override:

```powershell
$env:EXPO_PUBLIC_API_BASE_URL="https://your-render-service.onrender.com"
npm start
```

3. Start the app:

```powershell
npm start
```

Then scan the QR code with Expo Go, or run:

```powershell
npm run android
```

## Android APK Build

Install and login to EAS:

```powershell
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

The preview profile creates an APK. The production profile creates an AAB for Play Store release.

If EAS project is not initialized yet, run this once first:

```powershell
npx eas-cli init
```

For direct APK output, use the `preview` profile, not `production`.

## Features

- BCI legal disclaimer with local device acceptance.
- Premium dark and gold UI.
- Profile photo and logo integrated.
- AI legal news via backend API with fallback UI.
- Blog listing and admin blog publishing.
- Admin login/setup and dashboard stats.
- Online consultation request form.
- WhatsApp appointment shortcut.
- Newsletter subscription.
