import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  formatUserFacingError,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { UserProfile } from '../lib/types';
import { cleanText, LIMITS, sanitizeEmail } from '../lib/validation';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureUserDocuments = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const email = sanitizeEmail(firebaseUser.email || 'thatohairs@gmail.com');
    const displayName = cleanText(
      firebaseUser.displayName || email.split('@')[0] || 'Salon Guest',
      LIMITS.nameMax,
    );
    const photoURL = (firebaseUser.photoURL || '').slice(0, LIMITS.urlMax);
    const emailIsAdmin = firebaseUser.emailVerified && email === ADMIN_EMAIL;

    let adminFlag = emailIsAdmin;
    if (!adminFlag) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        adminFlag = adminSnap.exists();
      } catch {
        adminFlag = false;
      }
    }
    setIsAdmin(adminFlag);

    const userRef = doc(db, 'users', uid);
    const publicRef = doc(db, 'usersPublic', uid);

    try {
      const [userSnap, publicSnap] = await Promise.all([
        getDoc(userRef),
        getDoc(publicRef),
      ]);

      if (!userSnap.exists() || !publicSnap.exists()) {
        if (!firebaseUser.emailVerified) {
          setProfile(userSnap.exists() ? (userSnap.data() as UserProfile) : null);
          return;
        }
        const batch = writeBatch(db);
        if (!userSnap.exists()) {
          batch.set(userRef, {
            uid,
            displayName,
            email,
            phone: '',
            photoURL,
            hairNotes: '',
            preferredStylist: 'Thato Mokoena',
            preferredPlatform: 'Instagram',
            socialHandle: '',
            notificationsEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!publicSnap.exists()) {
          batch.set(publicRef, {
            uid,
            displayName,
            photoURL,
            preferredPlatform: 'Instagram',
            role: adminFlag ? 'admin' : 'client',
            joinedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        const refreshed = await getDoc(userRef);
        setProfile(refreshed.exists() ? (refreshed.data() as UserProfile) : null);
      } else {
        if (adminFlag && publicSnap.data().role !== 'admin') {
          const upgradeBatch = writeBatch(db);
          upgradeBatch.update(publicRef, { role: 'admin' });
          await upgradeBatch.commit();
        }
        setProfile(userSnap.data() as UserProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    const uid = auth.currentUser.uid;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await ensureUserDocuments(firebaseUser);
        } catch (error) {
          setAuthError(formatUserFacingError(error));
        }
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserDocuments]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      setAuthError(formatUserFacingError(error));
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        signingIn,
        authError,
        signInWithGoogle,
        signOut,
        refreshProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
