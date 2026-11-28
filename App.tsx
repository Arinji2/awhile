import { useEffect } from 'react';
import './global.css';
import * as SplashScreen from 'expo-splash-screen';

import { Root } from '@/app/Root';
import { registerServiceWorker } from '@/web/registerServiceWorker';

SplashScreen.preventAutoHideAsync();

export default function App() {
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return <Root />;
}
