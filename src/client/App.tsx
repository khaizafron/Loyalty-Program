import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { ToastProvider } from './components/common/Toast.js';
import { Navbar } from './components/common/Navbar.js';
import { LoginPage } from './pages/LoginPage.js';
import { RegisterPage } from './pages/RegisterPage.js';
import { UserDashboardPage } from './pages/UserDashboardPage.js';
import { UserReceiptsPage } from './pages/UserReceiptsPage.js';
import { UserVouchersPage } from './pages/UserVouchersPage.js';
import { UserSettingsPage } from './pages/UserSettingsPage.js';
import { AdminDashboardPage } from './pages/AdminDashboardPage.js';
import { AdminVouchersPage } from './pages/AdminVouchersPage.js';
import { ReceiptUploadModal } from './components/receipts/ReceiptUploadModal.js';
import { Loader2, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const AppContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Sync tab on role change
  useEffect(() => {
    if (user?.role === 'ADMIN') {
      setCurrentTab('admin-dashboard');
    } else if (user?.role === 'USER') {
      setCurrentTab('dashboard');
    }
  }, [user?.role]);

  if (isLoading) {
    return (
      <div className="min-h-screen ambient-bg flex flex-col items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="glass-panel p-8 rounded-3xl text-center max-w-sm w-full flex flex-col items-center shadow-xl"
        >
          <img
            src="/main-logo.png"
            alt="Loyalty Program logo"
            className="w-14 h-14 object-contain mb-4 animate-pulse"
          />
          <h3 className="text-base font-bold text-slate-900 font-display">Loyalty Program</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">Initializing verified session...</p>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 glass-pill px-3 py-1.5 rounded-full">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            Loading App Engine...
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return authView === 'login' ? (
      <LoginPage onNavigateRegister={() => setAuthView('register')} />
    ) : (
      <RegisterPage onNavigateLogin={() => setAuthView('login')} />
    );
  }

  const handleUploadSuccess = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="min-h-screen ambient-bg flex flex-col selection:bg-indigo-500 selection:text-white">
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenUploadModal={() => setIsUploadModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8" key={refreshKey}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            {/* User Views */}
            {user.role === 'USER' && (
              <>
                {currentTab === 'dashboard' && (
                  <UserDashboardPage
                    onOpenUploadModal={() => setIsUploadModalOpen(true)}
                    onNavigateTab={setCurrentTab}
                  />
                )}
                {currentTab === 'receipts' && (
                  <UserReceiptsPage onOpenUploadModal={() => setIsUploadModalOpen(true)} />
                )}
                {currentTab === 'vouchers' && <UserVouchersPage />}
                {currentTab === 'settings' && <UserSettingsPage />}
              </>
            )}

            {/* Admin Views */}
            {user.role === 'ADMIN' && (
              <>
                {(currentTab === 'admin-dashboard' || currentTab === 'admin-receipts') && (
                  <AdminDashboardPage onNavigateTab={setCurrentTab} />
                )}
                {currentTab === 'admin-vouchers' && <AdminVouchersPage />}
                {currentTab === 'settings' && <UserSettingsPage />}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Global Receipt Upload Modal */}
      <ReceiptUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={handleUploadSuccess}
      />

      {/* Bottom Liquid Glass Footer */}
      <footer className="glass-header border-t border-slate-200/80 bg-white/70 backdrop-blur-md py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              Loyalty Program Web Application • Assessment Submission by{' '}
              <strong className="text-slate-900 font-semibold">Khairulanuar Khaidir</strong>
            </span>
          </div>
          <div className="text-[11px] text-slate-600 font-mono-code glass-pill px-3 py-1 rounded-full flex items-center gap-1.5 border border-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Invariant: 1 Receipt → Zero or One Voucher • State: Verified</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
