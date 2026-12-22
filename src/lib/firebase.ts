import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_EMAIL = 'richardschofield098@gmail.com';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let firestoreDb: Firestore;
try {
  firestoreDb = initializeFirestore(
    app,
    {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 20 },
    },
    firebaseConfig.firestoreDatabaseId,
  );
} catch {
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = firestoreDb;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatUserFacingError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as FirestoreErrorInfo;
    if (parsed.error.includes('Quota exceeded')) {
      return 'Daily database quota has been reached. Quota resets at midnight Pacific time.';
    }
    if (parsed.error.includes('Missing or insufficient permissions')) {
      return 'You do not have permission for this action. Please sign in with a verified account.';
    }
    if (parsed.error.includes('the client is offline') || parsed.error.includes('unavailable')) {
      return 'Unable to reach Cloud Firestore right now. Please check your internet connection and try again.';
    }
    return parsed.error;
  } catch {
    if (raw.includes('Quota exceeded')) {
      return 'Daily database quota has been reached. Quota resets at midnight Pacific time.';
    }
    if (raw.includes('the client is offline') || raw.includes('unavailable')) {
      return 'Unable to reach Cloud Firestore right now. Please check your internet connection and try again.';
    }
    if (raw.includes('popup-closed-by-user')) {
      return 'Sign-in window was closed before completing.';
    }
    return raw;
  }
}

async function testConnection(retriesLeft = 1): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (retriesLeft > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        return testConnection(retriesLeft - 1);
      }
      console.warn('Firestore connection could not be established immediately. It will reconnect automatically when available.');
    }
  }
}

void testConnection();
