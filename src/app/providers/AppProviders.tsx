import * as React from 'react';
import { appEnv, type AppEnvironment } from '@/app/config/env';
import { ErrorBoundary } from '@/shared/ui';

interface AppContextValue {
  env: AppEnvironment;
}

const AppConfigContext = React.createContext<AppContextValue>({
  env: appEnv,
});

export function useAppConfig(): AppContextValue {
  return React.useContext(AppConfigContext);
}

interface AppProvidersProps {
  children: React.ReactNode;
}

/**
 * Centralized application providers (environment config + root error boundary).
 */
export function AppProviders({ children }: AppProvidersProps) {
  const value = React.useMemo<AppContextValue>(() => ({ env: appEnv }), []);

  return (
    <ErrorBoundary
      fallbackTitle="Unable to load PropValue Application"
      onReset={() => {
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      }}
    >
      <AppConfigContext.Provider value={value}>{children}</AppConfigContext.Provider>
    </ErrorBoundary>
  );
}
