import { useAuth } from './context/AuthContext';
import { AuthPage } from './components/Auth';
import { CustomerDashboard } from './components/CustomerDashboard';
import { AgentDashboard } from './components/AgentDashboard';

function App() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthPage />;
  }

  if (profile.role === 'agent' || profile.role === 'admin') {
    return <AgentDashboard />;
  }

  return <CustomerDashboard />;
}

export default App;
