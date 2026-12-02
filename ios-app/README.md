# Tiddier, the iPhone app

An Expo app whose one screen is a full-screen web view of the game at
https://chrisshawyeah.github.io/cubby-crew/ . Game changes need no new install. The page loads a
new version only between rooms (nothing picked yet, or the room just tidied); the app asks it to
check each time it comes back to the front (`checkForUpdate` in `js/main.js`). When iOS has
stopped the page in the background, the app loads it again and the page puts the room back.

Build (on a build Mac, never the MacBook): make a blank Expo app, copy `App.js`, `app.json`
and `assets/` over it, add `react-native-webview`, `npx expo prebuild -p ios`, then build
Release for `generic/platform=iOS` unsigned. Sign on the MacBook and install with
`xcrun devicectl device install app`.

Bundle id `com.everdonestudio.cubbycrew` (kept from the game's first name, Cubby Crew, so an installed
app updates in place; the name on the home screen is Tiddier, `expo.name` in `app.json`). `install-iphone.sh` signs and installs; it reads the
team, certificate, profile and phone from `signing.env`, which is not in the repository.
Not built yet: `assets/icon.png` is the game's 512 px icon.
