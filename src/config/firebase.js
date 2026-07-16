// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { initializeFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyCCnelD1wisL0UpYWd7JoxOEoBf62-D54w",
    authDomain: "faith-companion-2a624.firebaseapp.com",
    projectId: "faith-companion-2a624",
    storageBucket: "faith-companion-2a624.firebasestorage.app",
    messagingSenderId: "582969678862",
    appId: "1:582969678862:web:8c6736bedc36b57423305f",
    measurementId: "G-C582R0Q2ZX"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
    useFetchStreams: false
});
const auth = getAuth(app);

export { app, db, auth };
