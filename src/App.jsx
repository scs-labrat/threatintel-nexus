import './App.css'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import { setupIframeMessaging } from './lib/iframe-messaging';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Entities from '@/pages/Entities';
import Cases from '@/pages/Cases';
import Report from '@/pages/Report';
import Workspace from '@/pages/Workspace';
import Products from '@/pages/Products';
import Watchlists from '@/pages/Watchlists';
import Socmint from '@/pages/Socmint';
import Humint from '@/pages/Humint';
import Crypto from '@/pages/Crypto';
import Correlate from '@/pages/Correlate';
import OAuthConsent from '@/pages/OAuthConsent';
import { CaseProvider } from '@/lib/CaseContext';
import { ThemeProvider } from '@/lib/ThemeContext';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

setupIframeMessaging();

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, isAuthenticated, navigateToLogin } = useAuth();
  const location = useLocation();

  // The MCP consent page must stay outside the auth gate: a signed-out user is
  // sent through login by the page itself, keeping its one-time handle intact.
  if (location.pathname === '/oauth/consent') {
    return <OAuthConsent />;
  }

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <CaseProvider>
      <LayoutWrapper currentPageName={mainPageKey}>
        <Routes>
          <Route path="/" element={<MainPage />} />
          {Object.entries(Pages).map(([path, Page]) => (
            <Route key={path} path={`/${path}`} element={<Page />} />
          ))}
          <Route path="/entities" element={<Entities />} />
          <Route path="/cases" element={<Cases />} />
          <Route path="/report" element={<Report />} />
          <Route path="/workspace" element={<Workspace />} />
          <Route path="/products" element={<Products />} />
          <Route path="/watchlists" element={<Watchlists />} />
          <Route path="/socmint" element={<Socmint />} />
          <Route path="/humint" element={<Humint />} />
          <Route path="/crypto" element={<Crypto />} />
          <Route path="/correlate" element={<Correlate />} />
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </LayoutWrapper>
    </CaseProvider>
  );
};


function App() {

  return (
    <AuthProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <NavigationTracker />
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <VisualEditAgent />
        </QueryClientProvider>
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App