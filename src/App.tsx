/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  ClipboardPaste,
  CloudCog,
  FileText,
  KeyRound,
  LogOut,
  Menu,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { DeploymentAndIdeasView } from './components/DeploymentAndIdeasView';
import { HrAlertsView } from './components/HrAlertsView';
import { LoginView } from './components/LoginView';
import { RoleManagementView } from './components/RoleManagementView';
import { StaffDossierView } from './components/StaffDossierView';
import { StaffEditorModal } from './components/StaffEditorModal';
import { StaffRegistryView } from './components/StaffRegistryView';
import { TsvSyncView } from './components/TsvSyncView';
import { pfmsApi } from './services/apiClient';
import {
  AuthSession,
  StaffRecord,
  SystemStatusInfo,
  TrilingualLang,
} from './types/staff';
import { getUi } from './utils/i18n';
import {
  canViewStaffDirectory,
  formatRoleLabel,
  hasRole,
  normalizeNic,
} from './utils/staffHelpers';

type WorkspaceTab =
  | 'my_profile'
  | 'registry'
  | 'hr_alerts'
  | 'tsv_sync'
  | 'role_admin'
  | 'deploy_ideas'
  | 'super_vault';

export default function App() {
  const [status, setStatus] = useState<SystemStatusInfo>({
    initialized: false,
    mode: 'sandbox',
    gasUrl: '',
    totalStaffCount: 0,
  });
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffLoadError, setStaffLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('registry');
  const [selectedStaff, setSelectedStaff] = useState<StaffRecord | null>(null);
  const [editingStaff, setEditingStaff] = useState<StaffRecord | null | undefined>(undefined);
  const [showChangePass, setShowChangePass] = useState(false);
  const [lang, setLang] = useState<TrilingualLang>('si');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalNotice, setGlobalNotice] = useState('');

  const refreshStatus = useCallback(async () => {
    try {
      const s = await pfmsApi.getStatus();
      setStatus(s);
    } catch {
      setStatus({ initialized: false, mode: 'sandbox', gasUrl: '', totalStaffCount: 0 });
    } finally {
      setStatusLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const loadStaffRecords = useCallback(async (activeSession: AuthSession) => {
    setLoadingStaff(true);
    setStaffLoadError('');
    try {
      const res = await pfmsApi.getStaff(activeSession);
      if (res.ok && res.records) {
        setStaffList(res.records);
      } else {
        setStaffLoadError(res.message || 'Unable to load staff records.');
      }
    } catch (err) {
      setStaffLoadError(err instanceof Error ? err.message : 'Unable to load staff records.');
    } finally {
      setLoadingStaff(false);
    }
  }, []);

  const handleLoginSuccess = async (newSession: AuthSession) => {
    setGlobalNotice('');
    setSession(newSession);
    setSelectedStaff(null);
    if (canViewStaffDirectory(newSession.user)) {
      setActiveTab('registry');
    } else {
      setActiveTab('my_profile');
    }
    await loadStaffRecords(newSession);
  };

  const handleSignOut = () => {
    setSession(null);
    setStaffList([]);
    setSelectedStaff(null);
    setEditingStaff(undefined);
    setShowChangePass(false);
  };

  const handleSelfDemoted = () => {
    handleSignOut();
    setGlobalNotice(
      'System Admin authority has been transferred. Your account is now a Normal Officer user — please sign in again.'
    );
  };

  const myStaffRecord = useMemo(() => {
    if (!session) return null;
    const myNic = normalizeNic(session.user.nicNo);
    return staffList.find((s) => normalizeNic(s.NIC_NO) === myNic) || null;
  }, [session, staffList]);

  const availableDesignations = useMemo(
    () => Array.from(new Set(staffList.map((s) => s.DESIGNATION).filter(Boolean))).sort(),
    [staffList]
  );

  const handleSaveStaff = async (record: StaffRecord) => {
    if (!session) return;
    const res = await pfmsApi.upsertStaff(session, record);
    if (!res.ok) {
      throw new Error(res.message || 'Unable to save personal file.');
    }
    await loadStaffRecords(session);
    if (selectedStaff && normalizeNic(selectedStaff.NIC_NO) === normalizeNic(record.NIC_NO)) {
      setSelectedStaff(record);
    }
  };

  const handleOpenStaffByNic = (nicNo: string) => {
    const match = staffList.find((s) => normalizeNic(s.NIC_NO) === normalizeNic(nicNo));
    if (match) {
      setSelectedStaff(match);
      setActiveTab('registry');
    }
  };

  if (!statusLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        Loading Matara Divisional Secretariat PFMS...
      </div>
    );
  }

  if (!session) {
    return (
      <div>
        {globalNotice && (
          <div className="bg-teal-900 text-white text-xs py-2.5 px-4 text-center">
            {globalNotice}
          </div>
        )}
        <LoginView
          status={status}
          onRefreshStatus={refreshStatus}
          onLoginSuccess={handleLoginSuccess}
        />
      </div>
    );
  }

  const ui = getUi(lang);
  const user = session.user;
  const isSuperAdmin = hasRole(user, 'SUPER_ADMIN');
  const isSysAdmin = hasRole(user, 'SYSTEM_ADMIN');
  const isSubjectOfficer = hasRole(user, 'SUBJECT_OFFICER');
  const canViewAll = canViewStaffDirectory(user);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    {
      id: 'my_profile',
      label: ui.nav.my_profile,
      icon: UserCheck,
      visible: true,
    },
    {
      id: 'registry',
      label: ui.nav.registry,
      icon: Users,
      visible: canViewAll,
    },
    {
      id: 'hr_alerts',
      label: ui.nav.hr_alerts,
      icon: Bell,
      visible: true,
    },
    {
      id: 'tsv_sync',
      label: ui.nav.tsv_sync,
      icon: ClipboardPaste,
      visible: isSuperAdmin || isSysAdmin || isSubjectOfficer,
    },
    {
      id: 'role_admin',
      label: ui.nav.role_admin,
      icon: ShieldAlert,
      visible: isSuperAdmin || isSysAdmin,
    },
    {
      id: 'deploy_ideas',
      label: ui.nav.deploy_ideas,
      icon: CloudCog,
      visible: isSuperAdmin || isSysAdmin,
    },
    {
      id: 'super_vault',
      label: ui.nav.super_vault,
      icon: FileText,
      visible: isSuperAdmin,
    },
  ];

  const activeNav = navItems.filter((n) => n.visible);
  const currentTabTitle = activeNav.find((n) => n.id === activeTab)?.label || ui.common.workspace;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Navigation (Desktop) */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-teal-900 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{ui.appTitle}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {session.mode === 'gas' ? ui.liveGoogleSheets : ui.sandboxPreview}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {activeNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedStaff(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div>
            <p className="text-xs font-semibold text-slate-900 truncate">
              {lang === 'en' ? user.fullNameEnglish || user.fullName : user.fullName || user.fullNameEnglish}
            </p>
            <p className="text-[11px] font-mono text-slate-500 truncate">{user.nicNo}</p>
            <p className="text-[11px] text-teal-900 mt-0.5 truncate">
              {user.roles.map((r) => formatRoleLabel(r)[lang]).join(' · ')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowChangePass(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {ui.common.password}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {ui.common.exit}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">{ui.appTitle}</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {activeNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSelectedStaff(null);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg ${
                      active ? 'bg-teal-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowChangePass(true);
                }}
                className="text-xs font-medium text-slate-700"
              >
                {ui.common.changePassword}
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs font-medium text-red-700"
              >
                {ui.common.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 Clean Zones */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={ui.common.openMenu}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900 truncate whitespace-nowrap">
              {selectedStaff
                ? `${currentTabTitle} / ${lang === 'en' ? selectedStaff.FULL_NAME_ENGLISH || selectedStaff.NIC_NO : selectedStaff.FULL_NAME || selectedStaff.FULL_NAME_ENGLISH || selectedStaff.NIC_NO}`
                : `${ui.appTitle.split('·')[0].trim()} / ${currentTabTitle}`}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {(['si', 'ta', 'en'] as TrilingualLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === code
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'si' ? 'සිංහල' : code === 'ta' ? 'தமிழ்' : 'English'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('my_profile')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
            >
              {user.staffId || user.nicNo}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'my_profile' && (
            myStaffRecord ? (
              <StaffDossierView
                session={session}
                staff={myStaffRecord}
                currentUser={user}
                lang={lang}
                onLangChange={setLang}
                onEdit={(rec) => setEditingStaff(rec)}
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {user.fullName} ({user.nicNo})
                </h2>
                <p className="text-xs text-slate-600">
                  {ui.noProfileFoundDesc} ({user.roles.map((r) => formatRoleLabel(r)[lang]).join(', ')})
                </p>
              </div>
            )
          )}

          {activeTab === 'registry' && (
            selectedStaff ? (
              <StaffDossierView
                session={session}
                staff={selectedStaff}
                currentUser={user}
                lang={lang}
                onLangChange={setLang}
                onEdit={(rec) => setEditingStaff(rec)}
                onBack={() => setSelectedStaff(null)}
              />
            ) : (
              <StaffRegistryView
                staffList={staffList}
                currentUser={user}
                lang={lang}
                loading={loadingStaff}
                loadError={staffLoadError}
                onRefresh={() => loadStaffRecords(session)}
                onSelectStaff={(s) => setSelectedStaff(s)}
                onEditStaff={(s) => setEditingStaff(s)}
                onAddNew={() => setEditingStaff(null)}
              />
            )
          )}

          {activeTab === 'hr_alerts' && (
            <HrAlertsView
              staffList={staffList}
              lang={lang}
              onOpenStaffByNic={handleOpenStaffByNic}
            />
          )}

          {activeTab === 'tsv_sync' && (
            <TsvSyncView
              session={session}
              staffList={staffList}
              lang={lang}
              onRefreshStaff={() => loadStaffRecords(session)}
              onViewRegistry={() => {
                setSelectedStaff(null);
                setActiveTab('registry');
              }}
            />
          )}

          {activeTab === 'role_admin' && (
            <RoleManagementView
              session={session}
              staffList={staffList}
              lang={lang}
              onSelfDemoted={handleSelfDemoted}
            />
          )}

          {activeTab === 'deploy_ideas' && (
            <DeploymentAndIdeasView
              session={session}
              lang={lang}
              onReconnect={async () => {
                await refreshStatus();
                handleSignOut();
              }}
            />
          )}

          {activeTab === 'super_vault' && isSuperAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                {ui.superVault.title}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {ui.superVault.desc}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500">{ui.superVault.totalFiles}</p>
                  <p className="text-xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                    {staffList.length}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500">{ui.superVault.backendMode}</p>
                  <p className="text-xl font-semibold text-teal-900 mt-1">
                    {session.mode === 'gas' ? ui.liveGoogleSheets : ui.sandboxPreview}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500">{ui.superVault.visibilityShield}</p>
                  <p className="text-xl font-semibold text-slate-900 mt-1">
                    {ui.superVault.hiddenValue}
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Staff Add / Edit Modal */}
      {editingStaff !== undefined && (
        <StaffEditorModal
          initialRecord={editingStaff}
          currentUser={user}
          lang={lang}
          availableDesignations={availableDesignations}
          onSave={handleSaveStaff}
          onClose={() => setEditingStaff(undefined)}
        />
      )}

      {/* Mandatory First-Login or Optional Password Update */}
      {(user.mustChangePassword || showChangePass) && (
        <ChangePasswordModal
          session={session}
          lang={lang}
          forced={user.mustChangePassword}
          onSuccess={() => {
            setSession({
              ...session,
              user: { ...session.user, mustChangePassword: false },
            });
            setShowChangePass(false);
          }}
          onClose={() => setShowChangePass(false)}
        />
      )}
    </div>
  );
}

