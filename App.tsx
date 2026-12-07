import React, { useEffect } from 'react';
import { ActivityIndicator, StatusBar, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { AuthProvider, useAuth } from './utils/AuthContext';
import RootNavigator from './Navigation/RootNavigator';
import { navigationRef } from './Navigation/navigationRef';

import NotificationService from './Notifications/notificationService';
import NotificationHandler from './Notifications/NotificationHandler';
import NotificationNavigator from './Notifications/NotificationNavigator';
import { NotificationProvider } from './Notifications/NotificationContext';

const Splash = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFF' }}>
    <ActivityIndicator size="large" color="#1A3A5C" />
  </View>
);

function AppContent() {
  const { isLoggedIn, isLoading } = useAuth();

  // Keep NotificationNavigator in sync with login state
  useEffect(() => {
    NotificationNavigator.setLoginState(isLoggedIn);
  }, [isLoggedIn]);

  // Firebase setup (runs once)
  useEffect(() => {
    NotificationService.init();                       // permission, channels, FCM token
    NotificationHandler.registerForegroundHandler();  // foreground messages
    const unsubscribeTokenRefresh = NotificationService.listenForTokenRefresh();

    return () => {
      unsubscribeTokenRefresh();
    };
  }, []);

  // Navigation tree mounted → login state is already known here
  const onNavigationReady = () => {
    NotificationNavigator.setNavigator(navigationRef.current);
    NotificationHandler.handleQuitState(); // app opened by tapping a notification
  };

  // Wait for keychain check / token refresh before mounting navigation
  if (isLoading) return <Splash />;

  return (
    <NavigationContainer ref={navigationRef} onReady={onNavigationReady}>
      <RootNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#1A3A5C" />
      <AuthProvider>
        <NotificationProvider>
          <AppContent />
          <Toast />
        </NotificationProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}