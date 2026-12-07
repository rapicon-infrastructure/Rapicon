import { ActivityIndicator, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

// Shared screens (opened from more than one tab)
import ProductInfo from '../Screens/ProductInfo';
import PackageDetails from '../Screens/PackageDetails';
import Products from '../Screens/Products';
import { brandHeader } from "./navigationOptions";

import BottomTab from './BottomTab';
import NotificationScreen from '../Notifications/NotificationScreen';

// Auth screens
import WelcomeScreen from '../Screens/WelcomeScreen';
import SignIn from '../Screens/SignIn';
import SignUp from '../Screens/SignUp';
import OTPScreen from '../Screens/OTPScreen';

import { useAuth } from '../utils/AuthContext';

const RootStack = createNativeStackNavigator();

const Splash = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' }}>
    <ActivityIndicator size="large" color="#1A3A5C" />
  </View>
);

export default function RootNavigator() {
  const { isLoggedIn, isLoading } = useAuth();

  // Wait for keychain check → no Login screen flash on app start
  if (isLoading) return <Splash />;

  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      {!isLoggedIn ? (
        // ── Logged out ──────────────────────────────
        <RootStack.Group>
          <RootStack.Screen name="Welcome Screen" component={WelcomeScreen} />
          <RootStack.Screen name="Sign In" component={SignIn} />
          <RootStack.Screen name="Sign Up" component={SignUp} />
          <RootStack.Screen name="OTP Screen" component={OTPScreen} />
        </RootStack.Group>
      ) : (
        // ── Logged in ───────────────────────────────
        <>
          <RootStack.Screen name="BottomTab" component={BottomTab} />

          {/* Shared screens: above the tabs, so back always returns
              to the exact screen the user came from */}
          <RootStack.Group screenOptions={{ headerShown: true, ...brandHeader }}>
            <RootStack.Screen name="ProductInfo" component={ ProductInfo } options={{ title: 'Product' }} />
            <RootStack.Screen name="Package Details" component={PackageDetails} options={{ title: 'Packages' }} />
            <RootStack.Screen name="AllProduct" component={Products} options={{ title: 'Products' }} />
            <RootStack.Screen name="Notification" component={NotificationScreen} options={{ title: 'Notifications' }} />
          </RootStack.Group>
        </>
      )}
    </RootStack.Navigator>
  );
}
