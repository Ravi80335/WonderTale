import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppProvider } from './context/AppContext';
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SubscriptionProvider } from './context/SubscriptionContext';
import { ThemeProvider } from './context/ThemeContext';
import heroIllustration from './assets/hero-illustration.jpg';
import SplashScreen from './components/SplashScreen';
import { WELCOME_BG_POSITION } from './screens/onboarding/OnboardingFlow';
const AppRouter = lazy(() => import('./AppRouter'));
const SPLASH_TEXT_FADE_MS = 260;

function SplashBootstrap({ children }: { children: ReactNode }) {
  const { isReady } = useAuth();
  const [isSplashElapsed, setIsSplashElapsed] = useState(false);
  const [isLottieReady, setIsLottieReady] = useState(false);
  const [isSplashTextFadingOut, setIsSplashTextFadingOut] = useState(false);
  const [isSplashDismissed, setIsSplashDismissed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSplashElapsed(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Fail-safe: don't block forever if hidden warm-up animation never emits "play".
  useEffect(() => {
    const fallback = setTimeout(() => setIsLottieReady(true), 6000);
    return () => clearTimeout(fallback);
  }, []);

  const canTransition = isReady && isSplashElapsed && isLottieReady;

  useEffect(() => {
    if (!canTransition || isSplashDismissed) return;

    setIsSplashTextFadingOut(true);
    const timer = setTimeout(() => setIsSplashDismissed(true), SPLASH_TEXT_FADE_MS);
    return () => clearTimeout(timer);
  }, [canTransition, isSplashDismissed]);

  if (!isSplashDismissed) {
    return <SplashShell onLottieReady={() => setIsLottieReady(true)} textFadeOut={isSplashTextFadingOut} />;
  }

  return <>{children}</>;
}

function SplashShell({ onLottieReady, textFadeOut = false }: { onLottieReady?: () => void; textFadeOut?: boolean }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundImage: `url(${heroIllustration})`,
        backgroundSize: "cover",
        backgroundPosition: WELCOME_BG_POSITION,
      }}
    >
      <SplashScreen onLottieReady={onLottieReady} textFadeOut={textFadeOut} />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SplashBootstrap>
          <Suspense fallback={<SplashShell onLottieReady={() => {}} textFadeOut={true} />}>
            <SubscriptionProvider>
              <AppProvider>
                <AppRouter />
              </AppProvider>
            </SubscriptionProvider>
          </Suspense>
        </SplashBootstrap>
      </AuthProvider>
    </ThemeProvider>
  );
}
