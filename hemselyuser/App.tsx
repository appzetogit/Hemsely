import React from 'react';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { enableScreens } from 'react-native-screens';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppNavigator } from './src/navigation/AppNavigator';
import { ErrorBoundary } from './src/shared/components/ErrorBoundary';
import { AlertHost } from './src/shared/components/AppAlert';

enableScreens();

// Configure a scale-ready QueryClient for network caching & auto retries
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5, // Cache queries for 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

import { useThemeStore } from './src/theme/themeStore';

function App(): React.JSX.Element {
  const theme = useThemeStore((state) => state.theme);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <SafeAreaProvider>
            <StatusBar
              barStyle={theme === 'dark' ? 'light-content' : 'dark-content'}
              backgroundColor={theme === 'dark' ? '#000000' : '#FFFFFF'}
            />
            <AppNavigator />
            <AlertHost />
          </SafeAreaProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

export default App;

