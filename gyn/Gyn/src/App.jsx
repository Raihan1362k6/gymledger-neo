import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useStore } from './store'
import Cursor3D from './components/Cursor3D'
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
import Admin from './pages/Admin'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function RequireAuth() {
  const { auth, authReady } = useStore()
  if (!authReady) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>
        Loading…
      </div>
    )
  }
  return auth?.authed ? <Layout /> : <Navigate to="/login" replace />
}

function Router() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Always show the sign-in and sign-up pages, even if a demo
            session is still saved in the browser. */}
        <Route path="/login" element={<Auth />} />
        <Route path="/register" element={<Auth />} />
        {/* Private admin route. It is not linked from any public page. */}
        <Route path="/admin" element={<Admin />} />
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
        <Cursor3D />
        <Router />
        <Toasts />
      </BrowserRouter>
    </StoreProvider>
  )
}
