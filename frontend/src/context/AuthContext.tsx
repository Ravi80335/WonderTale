import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { getUserId as getLocalUserId, initUserId as initLocalUserId } from '../lib/auth';
import type { ChildProfile } from '../types';
import { loadProfile, saveProfile, DEFAULT_PROFILE, hasOnboarded } from '../lib/storage';
import { createProfile, getProfile, updateProfile as apiUpdateProfile } from '../lib/api';

interface AuthContextValue {
  userId: string | null;
  isReady: boolean;
  initializeUser: () => string;
  signup: (profileData: Partial<ChildProfile>) => Promise<void>;
  profile: ChildProfile;
  updateProfile: (partial: Partial<ChildProfile>) => Promise<void>;
  applyAccessibilityClasses: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(getLocalUserId());
  const [profile, setProfile] = useState<ChildProfile>(loadProfile() ?? DEFAULT_PROFILE);
  const latestProfileRef = useRef<ChildProfile>(profile);
  const [isFirstLaunch] = useState<boolean>(!hasOnboarded());
  const [isReady, setIsReady] = useState<boolean>(false);

  // Sync accessibility classes to <html> on profile change
  const applyAccessibilityClasses = useCallback(() => {
    const html = document.documentElement;
    if (profile.accessibility.dyslexiaMode) {
      html.classList.add("dyslexia-mode");
    } else {
      html.classList.remove("dyslexia-mode");
    }
  }, [profile.accessibility.dyslexiaMode]);

  useEffect(() => {
    applyAccessibilityClasses();
  }, [applyAccessibilityClasses]);

  // Initial load from API
  useEffect(() => {
    if (!userId || isFirstLaunch) {
      setIsReady(true);
      return;
    }

    const initData = async () => {
      try {
        const apiProfile = await getProfile(userId);
        if (apiProfile) setProfile(apiProfile);
      } catch (err) {
        console.error("Failed to load initial profile from API", err);
      } finally {
        setIsReady(true);
      }
    };
    initData();
  }, [userId, isFirstLaunch]);

  // Keep ref in sync when profile is updated externally (e.g. initial API load).
  useEffect(() => { latestProfileRef.current = profile; }, [profile]);

  const updateProfile = useCallback(
    async (partial: Partial<ChildProfile>): Promise<void> => {
      // Compute the new profile eagerly so sequential calls within the same
      // event always build on the latest value (no stale-closure issue).
      const updated = { ...latestProfileRef.current, ...partial };
      latestProfileRef.current = updated;
      saveProfile(updated);
      setProfile(updated);

      // API call is intentionally outside the setState updater.
      // React 18 StrictMode invokes updater functions twice to detect side-effects;
      // placing fetch calls inside them causes duplicate network requests.
      // Throws on error so callers can decide whether to proceed.
      if (userId) {
        await apiUpdateProfile(userId, updated);
      }
    },
    [userId],
  );

  const initializeUser = () => {
    const newId = initLocalUserId();
    setUserId(newId);
    return newId;
  };

  const signup = async (profileData: Partial<ChildProfile>): Promise<void> => {
    const newId = initLocalUserId();
    const existing = loadProfile() || DEFAULT_PROFILE;
    const fullProfile: ChildProfile = { ...existing, ...profileData };

    // Throws on API error — caller must handle and must NOT proceed on failure.
    await createProfile(newId, fullProfile);

    // Only update local state after the API confirms the profile was saved.
    latestProfileRef.current = fullProfile;
    saveProfile(fullProfile);
    setProfile(fullProfile);
    setUserId(newId);
  };

  return (
    <AuthContext.Provider value={{
      userId,
      isReady,
      initializeUser,
      signup,
      profile,
      updateProfile,
      applyAccessibilityClasses
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
