import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppProvider } from './contexts/AppContext';
import { AuthProvider } from './contexts/AuthContext';
import { AppRoutes } from './routes/AppRoutes';

/**
 * Root KhelSetu application component.
 */
export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
