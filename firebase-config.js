// Firebase initialization (v10 modular SDK, loaded via CDN in index.html)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDTvu_Qo0Sl_xc8n6wtGYcOY5aaxDCXfW0",
  authDomain: "expense-tracker-private-2.firebaseapp.com",
  projectId: "expense-tracker-private-2",
  storageBucket: "expense-tracker-private-2.firebasestorage.app",
  messagingSenderId: "396444887996",
  appId: "1:396444887996:web:142e64c7a2e039bf4fd9b9"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
