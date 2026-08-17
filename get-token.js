const { GoogleAuth } = require('google-auth-library');

async function getAccessToken() {
  const auth = new GoogleAuth({
    keyFile: './rapicon-74e41-firebase-adminsdk-fbsvc-12220aacb1.json',
    scopes: ['https://www.googleapis.com/auth/firebase.messaging']
  });
  const token = await auth.getAccessToken();
  console.log('Access Token:', token);
}

getAccessToken();