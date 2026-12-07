import * as Keychain from "react-native-keychain";

// All keychain service keys — never hardcode these inline
const KEYS = {
  AUTH_TOKEN:    'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  FCM_TOKEN:     'fcm_token',
  USER_ID:       'user_id',
  FEATURE_FLAGS: 'feature_flags',
  SERVICE: "rapicon-auth"
};

// ─── Auth data (access token + user info) ────────────────────
// Throws on failure so signIn() can show an error instead of
// pretending the user is logged in.
export const saveAuthData = async (token, userId, name, phone) => {
  await Keychain.setGenericPassword(
    'user',
    JSON.stringify({ token, userId, name, phone }),
    { service: KEYS.SERVICE }
  );
};

export const getAuthData = async () => {
  try {
    const credentials = await Keychain.getGenericPassword({ service: KEYS.SERVICE });
    return credentials ? JSON.parse(credentials.password) : null;
  } catch (error) {
    console.log('Get auth error:', error);
    return null;
  }
};

export const removeAuthData = async () => {
  try {
    await Keychain.resetGenericPassword({ service: KEYS.SERVICE });
  } catch (error) {
    console.log('Remove auth error:', error);
  }
};

// Replace only the access token (used after refresh)
export const updateToken = async (newToken) => {
  const existing = await getAuthData();
  if (!existing) throw new Error('No auth data to update');

  await Keychain.setGenericPassword(
    'user',
    JSON.stringify({ ...existing, token: newToken }),
    { service: KEYS.SERVICE }
  );
};

// Only the name can change after login
export const updateUserName = async (name) => {
  const existing = await getAuthData();
  if (!existing || !name) return null;

  const next = { ...existing, name };
  await Keychain.setGenericPassword('user', JSON.stringify(next), {
    service: KEYS.SERVICE,
  });
  return next;
};

// ─── Refresh token ───────────────────────────────────────────
export const saveRefreshToken = async (token) => {
  await Keychain.setGenericPassword('refresh', token, {
    service: KEYS.REFRESH_TOKEN,
  });
};

export const getRefreshToken = async () => {
  const result = await Keychain.getGenericPassword({ service: KEYS.REFRESH_TOKEN });
  return result ? result.password : null;
};

export const deleteRefreshToken = async () => {
  await Keychain.resetGenericPassword({ service: KEYS.REFRESH_TOKEN });
};

// ─── FCM token (device-level, kept on logout) ────────────────
export const saveFcmToken = async (fcmToken) => {
  await Keychain.setGenericPassword('fcm', fcmToken, { service: KEYS.FCM_TOKEN });
};

export const getFcmToken = async () => {
  const result = await Keychain.getGenericPassword({ service: KEYS.FCM_TOKEN });
  return result ? result.password : null;
};

export const deleteFcmToken = async () => {
  await Keychain.resetGenericPassword({ service: KEYS.FCM_TOKEN });
};

// ─── Feature flags (device-level, kept on logout) ────────────
export const saveFeatureFlags = async (flagsObject) => {
  await Keychain.setGenericPassword('flags', JSON.stringify(flagsObject), {
    service: KEYS.FEATURE_FLAGS,
  });
};

export const getFeatureFlags = async () => {
  try {
    const result = await Keychain.getGenericPassword({ service: KEYS.FEATURE_FLAGS });
    return result ? JSON.parse(result.password) : {};
  } catch {
    return {};
  }
};

// ─── Wipe everything (e.g. "delete account") ─────────────────
export const clearAll = async () => {
  await Promise.all(
    Object.values(KEYS).map((service) =>
      Keychain.resetGenericPassword({ service }).catch(() => {})
    )
  );
};

