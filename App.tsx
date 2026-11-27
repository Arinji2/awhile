import './global.css';
import * as SplashScreen from 'expo-splash-screen';

import { Root } from '@/app/Root';

SplashScreen.preventAutoHideAsync();

export default function App() {
  return <Root />;
}
