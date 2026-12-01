// Cubby Crew on the iPhone: the app is a full-screen window onto the game's web page, so every
// change pushed to the game shows up with no new install. The page loads a new version only between
// rooms (js/main.js, checkForUpdate); coming back to the front, the app asks it to check. When iOS
// has stopped the page's process in the background, the app loads it again and the page puts the
// room back as it was, from what it saved when it was hidden.
import { useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';

const GAME = 'https://chrisshawyeah.github.io/cubby-crew/';
const SKY = '#a9d6ff';

export default function App() {
  const web = useRef(null);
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
