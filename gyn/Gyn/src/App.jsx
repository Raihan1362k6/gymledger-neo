import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useStore } from './store'
import Layout from './components/Layout'
import { Toasts } from './components/ui'
import Dashboard from './pages/Dashboard'
import Members from './pages/Members'
import Payments from './pages/Payments'
import Plans from './pages/Plans'
import PT from './pages/PT'
import Attendance from './pages/Attendance'
import Staff from './pages/Staff'
import Enquiries from './pages/Enquiries'
import Expenses from './pages/Expenses'
import Messages from './pages/Messages'
import Assistant from './pages/Assistant'
import Devices from './pages/Devices'
import Guides from './pages/Guides'
import Settings from './pages/Settings'
import More from './pages/More'
import Auth from './pages/Auth'
import CreateWorkspace from './pages/CreateWorkspace'
import Admin from './pages/Admin'
import MemberPortal from './pages/MemberPortal'
import AdminMemberView from './pages/AdminMemberView'
import TrainerPortal from './pages/TrainerPortal'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function LoadingScreen() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>
      Loading…
    </div>
  )
}

function homeFor(role) {
  if (role === 'member') return '/member'
  if (role === 'trainer') return '/trainer'
  return '/dashboard'
}

function RequireAuth() {
  const { auth, authReady } = useStore()
  const location = useLocation()
  if (!authReady) return <LoadingScreen />
  if (!auth?.authed) return <Navigate to="/login" replace />
  // Members and trainers get their own areas. Owners and admins use the full app.
  if (auth.role === 'member' || auth.role === 'trainer') {
    return <Navigate to={homeFor(auth.role)} replace />
  }
  // A gym owner must pay the website fee before using the app.
  if (auth.role === 'owner' && !auth.paid && location.pathname !== '/settings') {
    return <Navigate to="/settings?tab=workspace-billing" replace />
  }
  return <Layout />
}

function RequireRole({ role, children }) {
  const { auth, authReady } = useStore()
  if (!authReady) return <LoadingScreen />
  if (!auth?.authed) return <Navigate to="/login" replace />
  // Admin can open every area. Other roles stay in their own area.
  if (auth.role === 'admin' || auth.role === role) return children
  return <Navigate to={homeFor(auth.role)} replace />
}

function MemberArea() {
  const { auth } = useStore()
  return auth?.role === 'admin' ? <AdminMemberView /> : <MemberPortal />
}

function Router() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Always show the sign-in and sign-up pages, even if a session
            is still saved in the browser. */}
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth />} />
        <Route path="/create-workspace" element={<CreateWorkspace />} />
        {/* Private admin route. It is not linked from any public page. */}
        <Route path="/admin" element={<Admin />} />
        <Route
          path="/member"
          element={
            <RequireRole role="member">
              <MemberArea />
            </RequireRole>
          }
        />
        <Route
          path="/trainer"
          element={
            <RequireRole role="trainer">
              <TrainerPortal />
            </RequireRole>
          }
        />
        <Route element={<RequireAuth />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/members" element={<Members />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/plans" element={<Plans />} />
          <Route path="/pt" element={<PT />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="/enquiries" element={<Enquiries />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/devices" element={<Devices />} />
          <Route path="/guides" element={<Guides />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/more" element={<More />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter basename="/app">
        <Router />
        <Toasts />
      </BrowserRouter>
    </StoreProvider>
  )
}
