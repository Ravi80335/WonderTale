import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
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
  updateProfile: (partial: Partial<ChildProfile>) => void;
  applyAccessibilityClasses: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(getLocalUserId());
  const [profile, setProfile] = useState<ChildProfile>(loadProfile() ?? DEFAULT_PROFILE);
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

  const updateProfile = useCallback(
    (partial: Partial<ChildProfile>) => {
      setProfile((prev) => {
        const updated = { ...prev, ...partial };
        saveProfile(updated);

        if (userId) {
          apiUpdateProfile(userId, updated).catch(console.error);
        }
        return updated;
      });
    },
    [userId],
  );

  const initializeUser = () => {
    const newId = initLocalUserId();
    setUserId(newId);
    return newId;
  };

  const signup = async (profileData: Partial<ChildProfile>) => {
    const newId = initLocalUserId();
    const existing = loadProfile() || DEFAULT_PROFILE;
    const fullProfile: ChildProfile = { 
      ...existing, 
      ...profileData 
    };

    // 1. Send to backend immediately using newId parameter
    try {
      await createProfile(newId, fullProfile);
    } catch (err) {
      console.error("Failed to create profile during signup:", err);
    }

    // 2. Save to local storage cache
    saveProfile(fullProfile);

    // 3. Set userId in state LAST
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
