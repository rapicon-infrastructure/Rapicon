let navigatorRef = null;
let pendingNavigation = null; // { data, at } held until the user is logged in
let isUserLoggedIn = false;

const MAX_READY_RETRIES = 20;         // 20 x 300 ms = 6 seconds
const PENDING_EXPIRY_MS = 2 * 60 * 1000;

const NotificationNavigator = {

  setNavigator(ref) {
    navigatorRef = ref;
  },

  // Called from App.jsx whenever isLoggedIn changes
  setLoginState(loggedIn) {
    isUserLoggedIn = loggedIn;

    if (loggedIn && pendingNavigation) {
      const { data, at } = pendingNavigation;
      pendingNavigation = null;

      if (Date.now() - at < PENDING_EXPIRY_MS) {
        // wait for the logged-in screens to mount
        setTimeout(() => NotificationNavigator.navigate(data), 300);
      }
    }
  },

  navigate(data, attempt = 0) {
    if (!data) return;

    // Navigation tree not mounted yet
    if (!navigatorRef || !navigatorRef.isReady()) {
      if (attempt < MAX_READY_RETRIES) {
        setTimeout(() => NotificationNavigator.navigate(data, attempt + 1), 300);
      }
      return;
    }

    // Not logged in: remember the tap and open it after login
    if (!isUserLoggedIn) {
      pendingNavigation = { data, at: Date.now() };
      return;
    }

    // Server sends PAYMENT_SUCCESS / ORDER_PLACED; normalize so both cases work
    const type = String(data.type || '').toUpperCase();

    switch (type) {
      case 'ORDER_PLACED':
      case 'ORDER_COMPLETED':
      case 'PAYMENT_SUCCESS':
        navigatorRef.navigate('BottomTab', {
          screen: 'Account',
          params: { screen: 'My Order', initial: false }, // keeps Account below it
        });
        break;

      case 'MESSAGE':
      case 'ALERT':
        navigatorRef.navigate('Notification');
        break;

      default:
        navigatorRef.navigate('BottomTab');
        break;
    }
  },
};

export default NotificationNavigator;