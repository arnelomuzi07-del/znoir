  // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
  import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
  import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  const firebaseConfig = {
    apiKey: "AIzaSyDW_Uiw225n5V3oh7e6W2-ZXjzTa0qzJPM",
    authDomain: "z-noir-apk.firebaseapp.com",
    projectId: "z-noir-apk",
    storageBucket: "z-noir-apk.firebasestorage.app",
    messagingSenderId: "357151037571",
    appId: "1:357151037571:web:beed2007ff21d1503223b6"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);