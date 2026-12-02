// Tiddier on the iPhone: the app is a full-screen window onto the game's web page, so every
// change pushed to the game shows up with no new install. The page loads a new version only between
// rooms (js/main.js, checkForUpdate); coming back to the front, the app asks it to check. When iOS
// has stopped the page's process in the background, the app loads it again and the page puts the
// room back as it was, from what it saved when it was hidden.
import { useEffect, useRef } from 'react';
import { AppState, Linking, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';

const GAME = 'https://chrisshawyeah.github.io/cubby-crew/';
const SKY = '#7fcbff';
const RETRY_MS = 4000; // wait before loading the game again after a load failed

export default function App() {
  const web = useRef(null);
  // Offline at launch, or the server failing: the page never arrives and nothing else would load it
  // again (the check on coming back needs the page), so try again until it does.
  const retry = () => setTimeout(() => web.current?.reload(), RETRY_MS);
  // A page outside the game (the other games listed on the rooms page) opens in Safari: this window
  // has no back button or swipe, so one opened in it would leave no way back to Tiddier.
  const open = req => {
    if (req.url.startsWith(GAME)) return true;
    Linking.openURL(req.url);
    return false;
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') web.current?.injectJavaScript('window.cubby && window.cubby.checkForUpdate(); true;');
    });
    return () => sub.remove();
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: SKY }}>
      <StatusBar style="dark" />
      <WebView
        ref={web}
        source={{ uri: GAME }}
        onContentProcessDidTerminate={() => web.current?.reload()}
        onError={retry}
        onHttpError={retry}
        onShouldStartLoadWithRequest={open}
        style={{ flex: 1, backgroundColor: SKY }}
        bounces={false}
        scrollEnabled={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures={false}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}
