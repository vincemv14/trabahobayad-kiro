import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Terms from './pages/Terms';
import Holiday from './pages/Holiday';
import Dashboard from './pages/Dashboard';
import Gigs from './pages/Gigs';
import Wallet from './pages/Wallet';
import Profile from './pages/Profile';
import Agency from './pages/Agency';
// Client pages
import ClientLogin from './pages/client/Login';
import ClientRegister from './pages/client/Register';
import ClientDashboard from './pages/client/Dashboard';
import ClientPostTask from './pages/client/PostTask';
import ClientTasks from './pages/client/Tasks';
import ClientSubmissions from './pages/client/Submissions';
import ClientBilling from './pages/client/Billing';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/onboard" element={<Onboarding />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/holiday" element={<Holiday />} />

          {/* Protected Debtor Pages */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/gigs" element={<ProtectedRoute><Gigs /></ProtectedRoute>} />
          <Route path="/wallet" element={<ProtectedRoute><Wallet /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

          {/* Agency */}
          <Route path="/agency" element={<Agency />} />

          {/* Client Portal */}
          <Route path="/client/login" element={<ClientLogin />} />
          <Route path="/client/register" element={<ClientRegister />} />
          <Route path="/client/dashboard" element={<ClientDashboard />} />
          <Route path="/client/post-task" element={<ClientPostTask />} />
          <Route path="/client/tasks" element={<ClientTasks />} />
          <Route path="/client/submissions" element={<ClientSubmissions />} />
          <Route path="/client/billing" element={<ClientBilling />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
