// Firebase initialization (v10 compat SDK, loaded via <script> tags in index.html)
// firebase, along with firebase.app/auth/firestore/analytics, is a global provided by the compat CDN scripts.

const firebaseConfig = {
  apiKey: "AIzaSyAuRfKMyDR93GLkne7EjcLEBwSp9BnKqRk",
  authDomain: "expensetrackerprivate-25f2c.firebaseapp.com",
  projectId: "expensetrackerprivate-25f2c",
  storageBucket: "expensetrackerprivate-25f2c.firebasestorage.app",
  messagingSenderId: "77466844894",
  appId: "1:77466844894:web:10686306c5f88061cacc4f",
  measurementId: "G-8EFDD07WNN"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const googleProvider = new firebase.auth.GoogleAuthProvider();
const db = firebase.firestore();

// Analytics only works over http(s), not file:// — guard so local file testing doesn't throw.
if (location.protocol !== "file:") {
  try { firebase.analytics(); } catch (e) { /* analytics unavailable, ignore */ }
}
