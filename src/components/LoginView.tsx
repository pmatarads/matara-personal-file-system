import React, { useState } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  getConfiguredGasUrl,
  isValidGasUrl,
  pfmsApi,
  setConfiguredGasUrl,
} from '../services/apiClient';
import { AuthSession, SystemStatusInfo } from '../types/staff';
import { normalizeNic } from '../utils/staffHelpers';

interface LoginViewProps {
  status: SystemStatusInfo;
  onRefreshStatus: () => Promise<void>;
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  status,
  onRefreshStatus,
  onLoginSuccess,
}) => {
  const [nicNo, setNicNo] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [setupNotice, setSetupNotice] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  // First-run bootstrap state
  const [showBootstrap, setShowBootstrap] = useState(false);
  const [forceLoginForm, setForceLoginForm] = useState(false);
  const [superAdminUsername, setSuperAdminUsername] = useState('');
  const [superAdminPassword, setSuperAdminPassword] = useState('');
  const [systemAdminNic, setSystemAdminNic] = useState('');
  const [commonPassword, setCommonPassword] = useState('');

  // GAS URL configuration panel
  const [showGasConfig, setShowGasConfig] = useState(false);
  const [gasUrlInput, setGasUrlInput] = useState(getConfiguredGasUrl());
  const [gasMessage, setGasMessage] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanNic = normalizeNic(nicNo);
    if (!cleanNic || !password) {
      setError('කරුණාකර NIC අංකය (හෝ Super Admin Username) සහ මුරපදය ඇතුළත් කරන්න.');
      return;
    }
    setLoading(true);
    try {
      const res = await pfmsApi.login(cleanNic, password);
      if (!res.ok || !res.session) {
        setError(res.message || 'පිවිසීම අසාර්ථකයි. පරිශීලක නාමය සහ මුරපදය පරීක්ෂා කරන්න.');
      } else {
        onLoginSuccess(res.session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'සම්බන්ධතා දෝෂයකි.');
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (normalizeNic(superAdminUsername).length < 3 || superAdminPassword.length < 6 || commonPassword.length < 4) {
      setError('Super Admin Username (අවම අකුරු 3), අවම අකුරු 6ක මුරපදයක් සහ අකුරු 4ක Common Password එකක් ලබාදෙන්න.');
      return;
    }
    setLoading(true);
    try {
      const res = await pfmsApi.bootstrap({
        superAdminUsername: normalizeNic(superAdminUsername),
        superAdminPassword,
        systemAdminNic: systemAdminNic ? normalizeNic(systemAdminNic) : undefined,
        commonPassword,
      });
      if (!res.ok) {
        setError(res.message || 'Bootstrap failed.');
      } else {
        setShowBootstrap(false);
        setForceLoginForm(true);
        await onRefreshStatus();
        setNicNo(normalizeNic(superAdminUsername));
        setPassword('');
        setSetupNotice('පද්ධතිය සාර්ථකව සැකසුණි! දැන් ඔබේ Super Admin Username හෝ System Admin NIC මගින් පිවිසෙන්න.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup error.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPreview = async (
    preset: 'SYSTEM_ADMIN' | 'SUBJECT_OFFICER' | 'ADMIN_VIEWER' | 'OFFICER' | 'SUPER_ADMIN'
  ) => {
    setError('');
    setLoading(true);
    try {
      const res = await pfmsApi.launchSandboxPreview(preset);
      if (!res.ok || !res.session) {
        setError(res.message || 'Preview launch failed.');
      } else {
        onLoginSuccess(res.session);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveGasUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setGasMessage('');
    const trimmed = gasUrlInput.trim();
    if (trimmed && !isValidGasUrl(trimmed)) {
      setGasMessage('කරුණාකර වලංගු https://script.google.com/... Web App URL එකක් ඇතුළත් කරන්න.');
      return;
    }
    setConfiguredGasUrl(trimmed);
    setLoading(true);
    try {
      await onRefreshStatus();
      setShowGasConfig(false);
    } catch (err) {
      setGasMessage(err instanceof Error ? err.message : 'Google Apps Script හා සම්බන්ධ වීමට නොහැකි විය.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Architectural Panel */}
      <div className="relative lg:w-[46%] xl:w-[48%] min-h-[240px] lg:min-h-screen bg-slate-900 overflow-hidden flex flex-col justify-between">
        {!imageFailed ? (
          <img
            src="/src/assets/images/matara_secretariat_login_1796226435471.jpg"
            alt="Matara Divisional Secretariat Civic Architecture"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-teal-950 via-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30" />

        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-3 text-white">
          <div className="w-10 h-10 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-teal-200">
              මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය
            </p>
            <p className="text-sm font-semibold text-white">
              Matara Divisional Secretariat
            </p>
          </div>
        </div>

        <div className="relative z-10 p-8 lg:p-12 text-white max-w-xl">
          <h1 className="text-2xl lg:text-4xl font-semibold tracking-tight leading-tight [text-wrap:balance]">
            නවීන පුද්ගලික ලිපිගොනු කළමනාකරණ පද්ධතිය
          </h1>
          <p className="mt-3 text-sm lg:text-base text-slate-200 leading-relaxed">
            Personal File Management System — Built for trilingual officer records, designation-scoped subject administration, and instant Google Sheets synchronization.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
            <span>Cloudflare Pages</span>
            <span aria-hidden="true">·</span>
            <span>Google Apps Script</span>
            <span aria-hidden="true">·</span>
            <span>45-Column Staff Register</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Workspace */}
      <div className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 xl:px-24">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {showBootstrap ? 'First-Run System Setup' : 'නිලධාරී පිවිසුම · Officer Sign In'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {status.mode === 'gas'
                  ? 'Connected to Live Google Apps Script'
                  : `Browser Preview Mode · ${status.totalStaffCount} sample records ready`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGasConfig(!showGasConfig)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              {status.mode === 'gas' ? 'GAS Connected' : 'Connect GAS'}
            </button>
          </div>

          {showGasConfig && (
            <form
              onSubmit={handleSaveGasUrl}
              className="mt-5 p-4 bg-white border border-slate-200 rounded-xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Google Apps Script Web App URL
                </span>
                <button
                  type="button"
                  onClick={() => setShowGasConfig(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Close
                </button>
              </div>
              <input
                type="url"
                value={gasUrlInput}
                onChange={(e) => setGasUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
              />
              {gasMessage && <p className="text-xs text-red-600">{gasMessage}</p>}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGasUrlInput('');
                    setConfiguredGasUrl('');
                    onRefreshStatus();
                    setShowGasConfig(false);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Use Local Preview
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Save & Connect
                </button>
              </div>
            </form>
          )}

          {setupNotice && (
            <div className="mt-5 p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
              {setupNotice}
            </div>
          )}

          {error && (
            <div className="mt-5 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          {status.mode === 'gas' && !status.gasVersion && (
            <div className="mt-5 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg leading-relaxed">
              <span className="font-semibold">Google Apps Script යාවත්කාලීන කිරීම අවශ්‍යයි:</span>{' '}
              ඔබේ GAS Web App URL එක තවමත් පැරණි Code.gs අනුවාදය ධාවනය කරයි. Apps Script හි නව <span className="font-mono">Code.gs</span> Paste කර, <span className="font-semibold">Deploy → Manage deployments → Edit → Version: New version → Deploy</span> ක්ලික් කරන්න.
            </div>
          )}

          {showBootstrap || (!status.initialized && !forceLoginForm) ? (
            <div className="mt-6 space-y-5">
              {!status.initialized && !showBootstrap ? (
                <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      පද්ධතිය ආරම්භ කිරීම · Initialize System
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {status.mode === 'gas'
                        ? 'Your Google Sheet is connected! Set up the Hidden Super Admin account and office Common Password once.'
                        : 'Set up your own Super Admin & Common Password, or launch Instant Preview to explore all officer & admin roles right away.'}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowBootstrap(true)}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors flex items-center justify-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Configure Super Admin & Common Password
                    </button>
                    <button
                      type="button"
                      onClick={() => setForceLoginForm(true)}
                      className="w-full px-3 py-2 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                    >
                      දැනටමත් සකසා ඇත්නම් Sign In වෙත යන්න · Go to Officer Sign In
                    </button>
                    {status.mode === 'sandbox' && (
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-xs font-medium text-slate-700 mb-2">
                          ක්ෂණික පරීක්ෂාව · Instant Role Preview (Sandbox):
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleQuickPreview('SYSTEM_ADMIN')}
                            className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg text-left transition-colors"
                          >
                            System Admin
                          </button>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleQuickPreview('SUBJECT_OFFICER')}
                            className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg text-left transition-colors"
                          >
                            Subject Officer
                          </button>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleQuickPreview('ADMIN_VIEWER')}
                            className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg text-left transition-colors"
                          >
                            Admin Officer (DS)
                          </button>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => handleQuickPreview('OFFICER')}
                            className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg text-left transition-colors"
                          >
                            Office Officer
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleQuickPreview('SUPER_ADMIN')}
                          className="mt-2 w-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 border border-dashed border-slate-300 rounded-lg transition-colors"
                        >
                          Preview Hidden Super Admin Console
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBootstrapSubmit} className="space-y-4 bg-white p-5 border border-slate-200 rounded-xl">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Super Admin Username (NIC අවශ්‍ය නැත · Hidden from System Admin)
                    </label>
                    <input
                      type="text"
                      required
                      value={superAdminUsername}
                      onChange={(e) => setSuperAdminUsername(e.target.value)}
                      placeholder="e.g. superadmin"
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Super Admin Password (min 6 characters)
                    </label>
                    <input
                      type="password"
                      required
                      value={superAdminPassword}
                      onChange={(e) => setSuperAdminPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Initial System Admin NIC (Optional — uses Common Password)
                    </label>
                    <input
                      type="text"
                      value={systemAdminNic}
                      onChange={(e) => setSystemAdminNic(e.target.value)}
                      placeholder="e.g. 847561204V"
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Office Common Password (for first-time officer login)
                    </label>
                    <input
                      type="password"
                      required
                      value={commonPassword}
                      onChange={(e) => setCommonPassword(e.target.value)}
                      placeholder="Officers will be prompted to change on 1st login"
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setShowBootstrap(false)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 transition-colors"
                    >
                      {loading ? 'Initializing...' : 'Initialize System'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="nic-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  NIC අංකය හෝ Super Admin Username · Officer NIC / Username
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="nic-input"
                    type="text"
                    required
                    autoComplete="username"
                    value={nicNo}
                    onChange={(e) => setNicNo(e.target.value)}
                    placeholder="847561204V, 199332901142, or username"
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  මුරපදය · Password (Common Password on 1st Login)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="password-input"
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter personal or common password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-800 transition-colors"
              >
                {loading ? 'Signing in...' : 'Sign In · පිවිසෙන්න'}
              </button>

              <div className="pt-2 flex items-start gap-2 text-xs text-slate-500">
                <KeyRound className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  පළමු වරට පිවිසෙන නිලධාරීන් ආයතනයේ Common Password භාවිතා කර ඇතුළු වූ පසු ස්වයංක්‍රීයවම නව මුරපදයක් සැකසීමට යොමු කෙරේ.
                </span>
              </div>

              {forceLoginForm && !status.initialized && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForceLoginForm(false);
                      setError('');
                    }}
                    className="text-xs font-medium text-teal-800 hover:text-teal-950 underline underline-offset-2"
                  >
                    ← පද්ධති ආරම්භක පිටුවට ආපසු යන්න · Back to First-Run Setup
                  </button>
                </div>
              )}

              {status.mode === 'sandbox' && (
                <div className="pt-4 mt-4 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-600 mb-2.5">
                    Sandbox Preview — Switch Role Instantly:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickPreview('SYSTEM_ADMIN')}
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-left"
                    >
                      System Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPreview('SUBJECT_OFFICER')}
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-left"
                    >
                      Subject Officer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPreview('ADMIN_VIEWER')}
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-left"
                    >
                      Admin Officer (DS)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPreview('OFFICER')}
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-left"
                    >
                      Office Officer
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickPreview('SUPER_ADMIN')}
                    className="mt-2 w-full px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 border border-dashed border-slate-300 rounded-lg"
                  >
                    Hidden Super Admin Preview
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
