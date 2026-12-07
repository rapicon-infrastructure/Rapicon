import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { getAuthData, saveAuthData, saveRefreshToken, updateUserName } from './authStorage';
import { clearSession, getValidToken, isAuthFailure, onSessionExpired } from './apiClient';
import { userService } from '../Service/UserService';
import { clearChatStorage } from '../AI-ChatBot/Storage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null); // { userId, name, phone }
  const [isLoading, setIsLoading] = useState(true);

  // App start: restore the saved session, refresh the token if expired
  const restoreSession = useCallback(async () => {
    try {
      const auth = await getAuthData();
      if (!auth?.token) {
        setUser(null);
        return;
      }

      try {
        await getValidToken();
      } catch (error) {
        if (isAuthFailure(error)) {
          setUser(null); // refresh token rejected → login again
          return;
        }
        // Network error: stay logged in, the next API call retries the refresh
      }

      const { userId, name, phone } = auth;
      setUser({ userId, name, phone });
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();

    // Refresh failed anywhere in the app → log out everywhere
    const unsubscribe = onSessionExpired(() => {
      clearChatStorage();
      setUser(null);
    });

    // App returns from background → refresh proactively if expired
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') getValidToken().catch(() => {});
    });

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [restoreSession]);

  // Call after OTP verification succeeds
  const signIn = useCallback(async ({ accessToken, refreshToken, userId, name, phone }) => {
    await saveAuthData(accessToken, userId, name, phone);
    await saveRefreshToken(refreshToken);
    setUser({ userId, name, phone }); // navigator switches to MainTabs
  }, []);

  // Call from the logout button
  const signOut = useCallback(async () => {
    try {
      // Tell the server; ignore failures (offline, token already expired)
      await userService.logoutUser().catch(() => {});
    } finally {
      await clearSession();
      await clearChatStorage();
      setUser(null); // navigator switches to Welcome
    }
  }, []);

  const updateUser = useCallback(async (name) => {
    const next = await updateUserName(name);
    if (next) setUser(prev => ({ ...prev, name: next.name }));
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn: !!user, // true when user exists, false when null
      isLoading,
      signIn,
      signOut,
      updateUser,
    }),
    [user, isLoading, signIn, signOut, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};