import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import * as sdk from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {createDominoStore} from './firebase-store.mjs';
import {createDominoSync} from './cloud-sync.mjs';

const app = initializeApp({
  apiKey:'AIzaSyDQxzShXkvuMHmSXCXjubU2np3AAHvOSbQ',
  authDomain:'domino-d5a4f.firebaseapp.com',
  projectId:'domino-d5a4f',
  appId:'1:725318355806:web:bf5c57e511da57fa581dcf',
});
const auth = getAuth(app);
auth.languageCode='ar';
const store = createDominoStore(sdk,sdk.getFirestore(app));

export const sync = createDominoSync(store);
export const observe = callback => onAuthStateChanged(auth,callback);
export const login = (email,password) => signInWithEmailAndPassword(auth,email,password);
export const signup = (email,password) => createUserWithEmailAndPassword(auth,email,password);
export const logout = () => signOut(auth);
export const sendVerification = () => sendEmailVerification(auth.currentUser);
export const resetPassword = email => sendPasswordResetEmail(auth,email);
export async function refreshVerification() {
  const user = auth.currentUser;
  if (!user) return false;
  await user.reload();
  if (!user.emailVerified) return false;
  await user.getIdToken(true);
  return true;
}
