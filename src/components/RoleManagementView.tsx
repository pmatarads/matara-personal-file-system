import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  KeyRound,
  RotateCcw,
  Search,
  Shield,
  UserCog,
  X,
} from 'lucide-react';
import { pfmsApi } from '../services/apiClient';
import {
  AuditLogEntry,
  AuthSession,
  RoleType,
  StaffRecord,
  TrilingualLang,
  UserAccount,
} from '../types/staff';
import { getUi } from '../utils/i18n';
import { formatRoleLabel, hasRole } from '../utils/staffHelpers';

interface RoleManagementViewProps {
  session: AuthSession;
  staffList: StaffRecord[];
  lang: TrilingualLang;
  onSelfDemoted: () => void;
}

export const RoleManagementView: React.FC<RoleManagementViewProps> = ({
  session,
  staffList,
  lang,
  onSelfDemoted,
}) => {
  const ui = getUi(lang);
  const t = ui.roles;

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | RoleType>('ALL');

  // Role edit modal
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editRoles, setEditRoles] = useState<RoleType[]>(['OFFICER']);
  const [editDesignations, setEditDesignations] = useState<string[]>([]);
  const [customDesig, setCustomDesig] = useState('');
  const [savingRoles, setSavingRoles] = useState(false);

  // Transfer System Admin
  const [transferSearch, setTransferSearch] = useState('');
  const [transferTargetNic, setTransferTargetNic] = useState('');
  const [confirmTransfer, setConfirmTransfer] = useState(false);

  // Common Password Update
  const [newCommonPass, setNewCommonPass] = useState('');

  const allDesignations = useMemo(
    () => Array.from(new Set(staffList.map((s) => s.DESIGNATION).filter(Boolean))).sort(),
    [staffList]
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        pfmsApi.listUsers(session),
        pfmsApi.getAuditLogs(session),
      ]);
      if (uRes.ok && uRes.users) {
        setUsers(uRes.users);
      } else if (!uRes.ok && uRes.message) {
        setError(uRes.message);
      }
      if (lRes.ok && lRes.logs) setLogs(lRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [session.token]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && !u.roles.includes(roleFilter)) return false;
      if (!q) return true;
      return (
        String(u.fullName || '').toLowerCase().includes(q) ||
        String(u.fullNameEnglish || '').toLowerCase().includes(q) ||
        String(u.nicNo || '').toLowerCase().includes(q) ||
        String(u.staffId || '').toLowerCase().includes(q) ||
        String(u.designation || '').toLowerCase().includes(q) ||
        String(u.division || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter]);

  const startEditUser = (u: UserAccount) => {
    setEditingUser(u);
    setEditRoles(u.roles.length ? [...u.roles] : ['OFFICER']);
    setEditDesignations([...(u.assignedDesignations || [])]);
    setCustomDesig('');
    setMessage('');
    setError('');
  };

  const toggleRole = (role: RoleType) => {
    if (role === 'OFFICER') return;
    setEditRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleDesignation = (desig: string) => {
    setEditDesignations((prev) =>
      prev.includes(desig) ? prev.filter((d) => d !== desig) : [...prev, desig]
    );
  };

  const handleSaveRoles = async () => {
    if (!editingUser) return;
    setSavingRoles(true);
    setError('');
    setMessage('');
    try {
      const res = await pfmsApi.assignRoles(
        session,
        editingUser.nicNo,
        editRoles,
        editRoles.includes('SUBJECT_OFFICER') ? editDesignations : []
      );
      if (!res.ok) {
        setError(res.message || 'භූමිකා යාවත්කාලීන කිරීමට නොහැකි විය.');
      } else {
        setMessage(
          `${editingUser.fullName || editingUser.fullNameEnglish} (${editingUser.nicNo}) සඳහා භූමිකා සාර්ථකව යාවත්කාලීන කරන ලදී.`
        );
        setEditingUser(null);
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'භූමිකා යාවත්කාලීන කිරීමේ දෝෂයකි.');
    } finally {
      setSavingRoles(false);
    }
  };

  const handleResetUserPassword = async (nicNo: string) => {
    setError('');
    setMessage('');
    try {
      const res = await pfmsApi.resetToCommonPassword(session, nicNo);
      if (!res.ok) setError(res.message || 'මුරපදය යළි සැකසීම අසාර්ථකයි.');
      else setMessage(`${nicNo} සඳහා මුරපදය ආයතනයේ පොදු මුරපදයට යළි සකසන ලදී.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error resetting password.');
    }
  };

  const handleUpdateCommonPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await pfmsApi.updateCommonPassword(session, newCommonPass);
      if (!res.ok) setError(res.message || 'පොදු මුරපදය යාවත්කාලීන කිරීම අසාර්ථකයි.');
      else {
        setMessage('කාර්යාලයේ පොදු මුරපදය සාර්ථකව යාවත්කාලීන කරන ලදී.');
        setNewCommonPass('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error updating Common Password.');
    }
  };

  const handleTransferSystemAdmin = async () => {
    if (!transferTargetNic) return;
    setError('');
    try {
      const res = await pfmsApi.transferSystemAdmin(session, transferTargetNic);
      if (!res.ok) {
        setError(res.message || 'System Admin භාරදීම අසාර්ථකයි.');
        return;
      }
      setConfirmTransfer(false);
      if (res.demotedSelf) {
        onSelfDemoted();
      } else {
        setMessage(`${transferTargetNic} වෙත System Admin බලය ලබා දෙන ලදී.`);
        setTransferTargetNic('');
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer error.');
    }
  };

  const isSuperAdmin = hasRole(session.user, 'SUPER_ADMIN');
  const transferableCandidates = useMemo(() => {
    const q = transferSearch.trim().toLowerCase();
    return users
      .filter((u) => u.nicNo !== session.user.nicNo && !u.roles.includes('SUPER_ADMIN'))
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.fullName || '').toLowerCase().includes(q) ||
          String(u.fullNameEnglish || '').toLowerCase().includes(q) ||
          String(u.nicNo || '').toLowerCase().includes(q) ||
          String(u.designation || '').toLowerCase().includes(q)
        );
      });
  }, [users, session.user.nicNo, transferSearch]);

  const selectableRoles: RoleType[] = isSuperAdmin
    ? ['OFFICER', 'SUBJECT_OFFICER', 'ADMIN_VIEWER', 'SYSTEM_ADMIN']
    : ['OFFICER', 'SUBJECT_OFFICER', 'ADMIN_VIEWER'];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{t.title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{t.subtitle}</p>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Multi-Role Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <UserCog className="w-4 h-4 text-teal-900 shrink-0" />
            <span>{t.matrixTitle(filteredUsers.length, users.length)}</span>
          </div>
          {isSuperAdmin && (
            <span className="text-xs font-medium text-teal-900">{t.superAdminActive}</span>
          )}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="p-3.5 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | RoleType)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
            >
              <option value="ALL">{t.allRolesFilter}</option>
              <option value="SYSTEM_ADMIN">{formatRoleLabel('SYSTEM_ADMIN')[lang]}</option>
              <option value="SUBJECT_OFFICER">{formatRoleLabel('SUBJECT_OFFICER')[lang]}</option>
              <option value="ADMIN_VIEWER">{formatRoleLabel('ADMIN_VIEWER')[lang]}</option>
              <option value="OFFICER">{formatRoleLabel('OFFICER')[lang]}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">{t.loadingUsers}</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-xs text-slate-600">{t.noUsersMatch}</p>
            {(searchQuery || roleFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('ALL');
                }}
                className="px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg"
              >
                {ui.common.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t.colOfficerNic}</th>
                  <th className="py-3 px-4 font-semibold">{t.colDesignation}</th>
                  <th className="py-3 px-4 font-semibold">{t.colAssignedRoles}</th>
                  <th className="py-3 px-4 font-semibold">{t.colSubjectScope}</th>
                  <th className="py-3 px-4 font-semibold text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.nicNo} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {lang === 'en' ? u.fullNameEnglish || u.fullName : u.fullName || u.fullNameEnglish}
                      </div>
                      <div className="font-mono tabular-nums text-slate-500">{u.nicNo}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{u.designation}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-800">
                        {u.roles.map((r, idx) => (
                          <React.Fragment key={r}>
                            {idx > 0 && <span className="text-slate-300" aria-hidden="true">/</span>}
                            <span className={r === 'SYSTEM_ADMIN' ? 'font-semibold text-teal-900' : ''}>
                              {formatRoleLabel(r)[lang]}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {u.roles.includes('SUBJECT_OFFICER')
                        ? u.assignedDesignations.length
                          ? u.assignedDesignations.join(', ')
                          : t.noDesigAssigned
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditUser(u)}
                          className="px-2.5 py-1 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap shrink-0"
                        >
                          {t.editRolesBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetUserPassword(u.nicNo)}
                          title={t.resetPassTooltip}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {t.resetPassBtn}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Role Editor Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingRoles && setEditingUser(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                  {t.modalTitle(
                    (lang === 'en'
                      ? editingUser.fullNameEnglish || editingUser.fullName
                      : editingUser.fullName || editingUser.fullNameEnglish) || editingUser.nicNo,
                    editingUser.nicNo
                  )}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{t.modalSubtitle}</p>
              </div>
              <button
                type="button"
                disabled={savingRoles}
                onClick={() => setEditingUser(null)}
                aria-label={ui.common.close}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectableRoles.map((roleKey) => {
                  const checked = editRoles.includes(roleKey);
                  const card = t.roleCards[roleKey];
                  return (
                    <label
                      key={roleKey}
                      className={`p-3.5 border rounded-lg cursor-pointer transition-colors ${
                        checked ? 'border-teal-800 bg-teal-50/40' : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={roleKey === 'OFFICER'}
                          onChange={() => toggleRole(roleKey)}
                          className="rounded border-slate-300 text-teal-900 focus:ring-teal-800"
                        />
                        <span className="text-xs font-semibold text-slate-900">{card.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 pl-6">{card.desc}</p>
                    </label>
                  );
                })}
              </div>

              {editRoles.includes('SUBJECT_OFFICER') && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <p className="text-xs font-semibold text-slate-800">{t.assignDesigsLabel}</p>
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                    {allDesignations.map((d) => {
                      const selected = editDesignations.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDesignation(d)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            selected
                              ? 'bg-teal-900 text-white border-teal-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => toggleDesignation('*')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        editDesignations.includes('*')
                          ? 'bg-teal-900 text-white border-teal-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t.allDesigsOption}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 max-w-sm">
                    <input
                      type="text"
                      value={customDesig}
                      onChange={(e) => setCustomDesig(e.target.value)}
                      placeholder={t.customDesigPlaceholder}
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customDesig.trim()) {
                          toggleDesignation(customDesig.trim());
                          setCustomDesig('');
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                    >
                      {ui.common.add}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0 bg-slate-50">
              <button
                type="button"
                disabled={savingRoles}
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                {ui.common.cancel}
              </button>
              <button
                type="button"
                disabled={savingRoles}
                onClick={handleSaveRoles}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 disabled:opacity-50"
              >
                {savingRoles ? t.savingRoleBtn : t.saveRoleBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Admin Transfer & Common Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Transfer System Admin */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ArrowRightLeft className="w-4 h-4 text-teal-900" />
            <span>{t.transferTitle}</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t.transferDesc}</p>
          <input
            type="text"
            value={transferSearch}
            onChange={(e) => setTransferSearch(e.target.value)}
            placeholder={t.transferSearchPlaceholder}
            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          />
          <select
            value={transferTargetNic}
            onChange={(e) => {
              setTransferTargetNic(e.target.value);
              setConfirmTransfer(false);
            }}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="">{t.selectSuccessor}</option>
            {transferableCandidates.map((u) => (
              <option key={u.nicNo} value={u.nicNo}>
                {(lang === 'en' ? u.fullNameEnglish || u.fullName : u.fullName || u.fullNameEnglish)} — {u.designation} ({u.nicNo})
              </option>
            ))}
          </select>

          {!confirmTransfer ? (
            <button
              type="button"
              disabled={!transferTargetNic}
              onClick={() => setConfirmTransfer(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 disabled:bg-slate-300 rounded-lg hover:bg-slate-800"
            >
              {t.initiateTransferBtn}
            </button>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2.5">
              <p className="text-xs font-medium text-amber-900">
                {t.confirmHandoverTitle(transferTargetNic, !isSuperAdmin)}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTransferSystemAdmin}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800"
                >
                  {t.confirmHandoverBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmTransfer(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  {ui.common.cancel}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Update Office Common Password */}
        <form onSubmit={handleUpdateCommonPassword} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="w-4 h-4 text-teal-900" />
            <span>{t.commonPassTitle}</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t.commonPassDesc}</p>
          <input
            type="password"
            required
            value={newCommonPass}
            onChange={(e) => setNewCommonPass(e.target.value)}
            placeholder={t.commonPassPlaceholder}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800"
          >
            {t.updateCommonPassBtn}
          </button>
        </form>
      </div>

      {/* Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Shield className="w-4 h-4 text-teal-900" />
          <span>{t.auditTitle(logs.length)}</span>
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">{t.noAuditLogs}</div>
        ) : (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-medium">{t.auditCols[0]}</th>
                  <th className="py-2.5 px-4 font-medium">{t.auditCols[1]}</th>
                  <th className="py-2.5 px-4 font-medium">{t.auditCols[2]}</th>
                  <th className="py-2.5 px-4 font-medium">{t.auditCols[3]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 px-4 font-mono tabular-nums text-slate-500">
                      {l.timestamp.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-2 px-4 font-mono text-slate-800">{l.actorNic}</td>
                    <td className="py-2 px-4 font-semibold text-slate-900">{l.action}</td>
                    <td className="py-2 px-4 text-slate-600">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
