import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup, getRedirectResult, signInWithRedirect,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import {
  getFirestore,
  increment,
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  deleteDoc,
  serverTimestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Initialize Firestore
const databaseId = (firebaseConfig as any).firestoreDatabaseId;
export const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

// Types
export type UserRole = 'user' | 'reviewer' | 'admin';

export interface SynthosUserProfile {
  uid: string;
  username?: string | null;
  email: string | null;
  displayName: string | null;
  credentials?: string | null;
  institution?: string | null;
  role: UserRole;
  isGuest: boolean;
  disclaimerAccepted: boolean;
  disclaimerAcceptedAt: string | null;
  createdAt: string;
  lastLoginAt: string;
  savedCaseCount?: number;
  preferences?: {
    theme?: 'light' | 'dark';
    doseUnit?: string;
  };
}

export interface AnonymousCaseRecord {
  id?: string;
  caseId?: string;
  anonymousCaseId: string; // e.g. "ANON-PT-4821"
  engineVersion?: string;
  ownerUid: string;
  timestamp: any;
  demographicDecade: string; // "60-69 Y"
  biologicalSex: string;
  inputs: {
    age: number;
    weightKg: number;
    heightCm: number;
    scr: number;
    potassium: number;
    cypGenotype: string;
    selectedDrug: string;
    doseMg: number;
    intervalHours: number;
  };
  outputs: {
    egfr: number;
    crcl: number;
    simulatedHalfLife: number;
    halfLifeChangeFactor: number;
    predictedPeakCss: number;
    upperSafetyCeiling: number;
    safetyCeilingExceeded: boolean;
    primarySafetyFinding: string;
    guidelineViolationCode?: string;
  };
  clinicianNotes?: string;
}

export interface AuditLogEntry {
  id?: string;
  userId: string;
  userEmail?: string | null;
  action: 'SIMULATION_RUN' | 'DOSE_TITRATION' | 'DISCLAIMER_ACCEPTED' | 'AUTH_LOGIN' | 'CASE_DELETED' | 'DATA_EXPORTED';
  details: string;
  anonymousCaseId?: string;
  timestamp: any;
}

export interface ClinicianFeedbackEntry {
  id?: string;
  authorUid: string;
  authorEmail?: string | null;
  category: 'guideline_accuracy' | 'pk_math' | 'drug_coverage' | 'feature_request';
  subject: string;
  message: string;
  drugContext?: string;
  timestamp: any;
}

// ==========================================
// AUTHENTICATION SERVICES
// ==========================================

const redirectKey = 'synthos-google-return-v1'
export async function startGoogleRedirect() {
  sessionStorage.setItem(redirectKey, 'pending')
  try {
    await signInWithRedirect(auth, googleProvider)
  } catch (error) {
    sessionStorage.removeItem(redirectKey)
    throw error
  }
}

export async function finishGoogleRedirect() {
  try {
    if (sessionStorage.getItem(redirectKey) !== 'pending') return
    sessionStorage.removeItem(redirectKey)
  } catch { return }
  try {
    const result = await getRedirectResult(auth)
    if (result) {
      void logAuditEvent(result.user.uid, 'AUTH_LOGIN', 'Signed in via Google redirect')
      return
    }
    await auth.authStateReady()
    if (auth.currentUser) return
  } catch {
    // Never log OAuth responses or credentials.
  }
  return 'Google did not return a completed session. Open Synthos directly in Chrome or Safari and try the popup, or use email sign-in.'
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  void logAuditEvent(result.user.uid, 'AUTH_LOGIN', 'Signed in via Google OAuth');
  return result.user;
}

export async function loginWithEmail(email: string, pass: string): Promise<FirebaseUser> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), pass);
  try {
    await ensureUserProfile(result.user);
  } catch (e) {
    console.warn('ensureUserProfile deferred during email login:', e);
  }
  try {
    await logAuditEvent(result.user.uid, 'AUTH_LOGIN', 'Signed in via Email/Password');
  } catch (e) {
    console.warn('logAuditEvent deferred:', e);
  }
  return result.user;
}

export async function registerWithEmail(email: string, pass: string): Promise<FirebaseUser> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), pass);
  try {
    await ensureUserProfile(result.user);
  } catch (e) {
    console.warn('ensureUserProfile deferred during email registration:', e);
  }
  try {
    await sendEmailVerification(result.user);
  } catch (err) {
    console.warn('Verification email send deferred:', err);
  }
  try {
    await logAuditEvent(result.user.uid, 'AUTH_LOGIN', 'Registered new user account');
  } catch (e) {
    console.warn('logAuditEvent deferred:', e);
  }
  return result.user;
}

/**
 * Register account with email and password.
 * Requires email. Supports optional display name, clinical credentials, and institution.
 */
export async function registerWithUsernameAndPassword(
  username: string,
  pass: string,
  options?: { email?: string; displayName?: string; credentials?: string; institution?: string }
): Promise<{ user: FirebaseUser; profile: SynthosUserProfile }> {
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  if (cleanUsername.length < 3) {
    throw new Error('Username must be at least 3 characters (letters, numbers, underscores).');
  }

  // Format email for Firebase Auth provider
  const userEmail = options?.email?.trim();
  if (!userEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail)) throw new Error("Enter an email address you can access.");
  const result = await createUserWithEmailAndPassword(auth, userEmail, pass);

  // Store username mapping in localStorage for instant resolution
  try {
    localStorage.setItem(`synthos_user_${cleanUsername}`, userEmail);
    localStorage.setItem(`synthos_last_username`, cleanUsername);
  } catch {
    // non-blocking
  }

  const profile = await ensureUserProfile(result.user, {
    username: cleanUsername,
    displayName: options?.displayName?.trim() || username.trim(),
    credentials: options?.credentials?.trim() || 'Unverified',
    institution: options?.institution?.trim() || 'Not provided'
  }).catch(() => { throw new Error('Account created, but profile sync failed. Do not register again. Sign in with your email to retry.'); });

  try {
    await logAuditEvent(result.user.uid, 'AUTH_LOGIN', `Created account with username @${cleanUsername}`);
  } catch (e) {
    console.warn('logAuditEvent deferred:', e);
  }

  return { user: result.user, profile };
}

/**
 * Sign in using Username OR Email + Password
 */
export async function loginWithUsernameOrEmail(
  identifier: string,
  pass: string
): Promise<{ user: FirebaseUser; profile: SynthosUserProfile }> {
  const trimmed = identifier.trim();
  let emailToUse = trimmed;

  if (!trimmed.includes('@')) {
    const cleanUsername = trimmed.toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    let mappedEmail: string | null = null;
    try {
      mappedEmail = localStorage.getItem(`synthos_user_${cleanUsername}`);
    } catch {
      // non-blocking
    }
    emailToUse = mappedEmail || `${cleanUsername}@synthos.app`;
  }

  const result = await signInWithEmailAndPassword(auth, emailToUse, pass);

  // If identifier was a pure username, make sure we remember it
  if (!trimmed.includes('@')) {
    try {
      localStorage.setItem(`synthos_last_username`, trimmed);
    } catch {
      // non-blocking
    }
  }

  const profile = await ensureUserProfile(result.user);

  try {
    await logAuditEvent(result.user.uid, 'AUTH_LOGIN', `Signed in as @${profile.username || profile.displayName || 'user'}`);
  } catch (e) {
    console.warn('logAuditEvent deferred:', e);
  }

  return { user: result.user, profile };
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  if (auth.currentUser) {
    try {
      await logAuditEvent(auth.currentUser.uid, 'AUTH_LOGIN', 'User signed out');
    } catch {
      // non-blocking
    }
  }
  await firebaseSignOut(auth);
}

// User Profile & RBAC
export async function ensureUserProfile(
  user: FirebaseUser,
  initialData?: {
    username?: string;
    displayName?: string;
    credentials?: string;
    institution?: string;
  }
): Promise<SynthosUserProfile> {
  const role: UserRole = 'user';
  const inferredUsername =
    initialData?.username ||
    (user.email && user.email.endsWith('@synthos.app')
      ? user.email.replace('@synthos.app', '')
      : user.email?.split('@')[0]) ||
    'clinician';

  const defaultProfile: SynthosUserProfile = {
    uid: user.uid,
    username: inferredUsername,
    email: user.email || `${inferredUsername}@synthos.app`,
    displayName:
      initialData?.displayName ||
      user.displayName ||
      (inferredUsername ? `@${inferredUsername}` : 'Clinician'),
    credentials: initialData?.credentials || 'Unverified',
    institution: initialData?.institution || 'Not provided',
    role,
    isGuest: false,
    disclaimerAccepted: false,
    disclaimerAcceptedAt: null,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    savedCaseCount: 0
  };

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, defaultProfile);
      return defaultProfile;
    } else {
      const existing = snap.data() as SynthosUserProfile;
      const updated: SynthosUserProfile = {
        ...defaultProfile,
        ...existing,
        username: existing.username || defaultProfile.username,
        email: user.email || existing.email || defaultProfile.email,
        displayName: existing.displayName || defaultProfile.displayName,
        credentials: existing.credentials || defaultProfile.credentials,
        institution: existing.institution || defaultProfile.institution,
        role,
        lastLoginAt: new Date().toISOString()
      };
      await setDoc(userRef, updated, { merge: true });
      return updated;
    }
  } catch (err) {
    console.warn('Firestore profile synchronization deferred (operating in resilient session mode):', err);
    throw err;
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<SynthosUserProfile>
): Promise<SynthosUserProfile | null> {
  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, updates, { merge: true });
    const snap = await getDoc(userRef);
    return snap.exists() ? (snap.data() as SynthosUserProfile) : null;
  } catch (err) {
    console.error('Error updating user profile:', err);
    return null;
  }
}

export async function getUserProfile(uid: string): Promise<SynthosUserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      return snap.data() as SynthosUserProfile;
    }
  } catch (err) {
    console.error('Error getting user profile:', err);
  }
  return null;
}

export async function recordDisclaimerAcceptance(uid: string): Promise<void> {
  const userRef = doc(db, 'users', uid);
  await setDoc(
    userRef,
    {
      disclaimerAccepted: true,
      disclaimerAcceptedAt: new Date().toISOString()
    },
    { merge: true }
  );
  await logAuditEvent(uid, 'DISCLAIMER_ACCEPTED', 'Accepted Clinical Decision Support Disclaimer');
}

// ==========================================
// CASE MANAGEMENT (Firestore)
// ==========================================

export async function saveSimulationCase(
  uid: string,
  caseRecord: Omit<AnonymousCaseRecord, 'ownerUid' | 'timestamp'>
): Promise<string> {
  const casesCollection = collection(db, 'cases');
  const payload = {
    ...caseRecord,
    caseId: caseRecord.caseId || caseRecord.anonymousCaseId,
    engineVersion: caseRecord.engineVersion || 'v2.4-pk-engine',
    ownerUid: uid,
    timestamp: serverTimestamp()
  };
  const docRef = await addDoc(casesCollection, payload);

  // Increment user savedCaseCount in profile
  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, { savedCaseCount: increment(1) }, { merge: true });
  } catch {
    // non-blocking
  }

  await logAuditEvent(
    uid,
    'SIMULATION_RUN',
    `Executed PK simulation for ${caseRecord.inputs.selectedDrug} (${caseRecord.inputs.doseMg}mg) - ${caseRecord.outputs.safetyCeilingExceeded ? 'CEILING BREACH' : 'SAFE'}`,
    caseRecord.anonymousCaseId
  );

  return docRef.id;
}

export async function getUserSavedCases(uid: string): Promise<AnonymousCaseRecord[]> {
  try {
    const casesCollection = collection(db, 'cases');
    const q = query(
      casesCollection,
      where('ownerUid', '==', uid),
      orderBy('timestamp', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...d.data()
    })) as AnonymousCaseRecord[];
  } catch (err) {
    throw err;
  }
}

export async function deleteSimulationCase(caseId: string, uid: string): Promise<void> {
  await deleteDoc(doc(db, 'cases', caseId));
  await logAuditEvent(uid, 'CASE_DELETED', `Deleted saved simulation case ID: ${caseId}`);
}

// ==========================================
// AUDIT LOGGING
// ==========================================

export async function logAuditEvent(
  userId: string,
  action: AuditLogEntry['action'],
  details: string,
  anonymousCaseId?: string
): Promise<void> {
  try {
    const logsCollection = collection(db, 'auditLogs');
    await addDoc(logsCollection, {
      userId,
      userEmail: auth.currentUser?.email || 'Anonymous',
      action,
      details,
      anonymousCaseId: anonymousCaseId || null,
      timestamp: serverTimestamp()
    });
  } catch (e) {
    console.warn('Audit log write deferred:', e);
  }
}

export async function getUserAuditLogs(userId: string): Promise<AuditLogEntry[]> {
  try {
    const logsCollection = collection(db, 'auditLogs');
    const q = query(
      logsCollection,
      where('userId', '==', userId),
      orderBy('timestamp', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as AuditLogEntry[];
  } catch {
    return [];
  }
}

// ==========================================
// CLINICIAN FEEDBACK
// ==========================================

export async function submitFeedback(
  userId: string,
  feedback: Omit<ClinicianFeedbackEntry, 'authorUid' | 'timestamp'>
): Promise<void> {
  const col = collection(db, 'feedback');
  await addDoc(col, {
    ...feedback,
    authorUid: userId,
    authorEmail: auth.currentUser?.email || null,
    timestamp: serverTimestamp()
  });
}

// ==========================================
// GDPR & PRIVACY RIGHTS (Export & Delete Data)
// ==========================================

export async function exportUserDataDossier(userId: string): Promise<any> {
  const profileSnap = await getDoc(doc(db, 'users', userId));
  const profile = profileSnap.exists() ? profileSnap.data() : null;
  const cases = await getUserSavedCases(userId);
  const auditLogs = await getUserAuditLogs(userId);

  const dossier = {
    platform: 'SYNTHOS Clinical Precision Engine',
    exportGeneratedAt: new Date().toISOString(),
    privacyNotice: 'Contains account information. Keep this export private.',
    userProfile: profile,
    savedCases: cases,
    auditTrail: auditLogs
  };

  await logAuditEvent(userId, 'DATA_EXPORTED', 'Exported full personal clinical dossier');
  return dossier;
}

export async function deleteUserAccountAndData(userId: string): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== userId) throw new Error("Sign in to the correct account first.");
  if (Date.now()/1000 - Number((await auth.currentUser.getIdTokenResult()).claims.auth_time || 0) > 240) throw new Error("Sign out and sign in again before deleting your data.");
  if (!auth.currentUser || auth.currentUser.uid !== userId) throw new Error('Sign in again.');
  const token = await auth.currentUser.getIdTokenResult();
  if (Date.now() - Date.parse(token.authTime) > 240000) throw new Error('Sign in again before deleting your account.');
  // 1. Delete all user's cases
  const casesQuery = query(collection(db, 'cases'), where('ownerUid', '==', userId));
  const casesSnap = await getDocs(casesQuery);
  const deleteCasePromises = casesSnap.docs.map((d) => deleteDoc(d.ref));
  await Promise.all(deleteCasePromises);

  // Audit logs are append-only under the deployed rules.
  const feedback = await getDocs(query(collection(db, 'feedback'), where('authorUid', '==', userId)));
  await Promise.all(feedback.docs.map(d => deleteDoc(d.ref)));

  // 3. Delete user profile doc
  await deleteDoc(doc(db, 'users', userId));

  // 4. Delete auth account
  if (auth.currentUser && auth.currentUser.uid === userId) {
    await auth.currentUser.delete();
  }
}
