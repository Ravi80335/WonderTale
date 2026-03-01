import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppProvider } from './context/AppContext';
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SubscriptionProvider } from './context/SubscriptionContext';
import { ThemeProvider } from './context/ThemeContext';
import heroIllustration from './assets/hero-illustration.jpg';
import SplashScreen from './components/SplashScreen';
const AppRouter = lazy(() => import('./AppRouter'));

function SplashBootstrap({ children }: { children: ReactNode }) {
  const { isReady } = useAuth();
  const [isSplashElapsed, setIsSplashElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSplashElapsed(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (!isReady || !isSplashElapsed) {
    return <SplashShell />;
  }

  return <>{children}</>;
}

function SplashShell() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundImage: `url(${heroIllustration})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <SplashScreen />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <SplashBootstrap>
            <Suspense fallback={<SplashShell />}>
              <AppProvider>
                <AppRouter />
              </AppProvider>
            </Suspense>
          </SplashBootstrap>
        </SubscriptionProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
