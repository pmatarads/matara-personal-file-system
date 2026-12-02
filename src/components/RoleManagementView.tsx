import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, KeyRound, RotateCcw, Shield, UserCog } from 'lucide-react';
import { pfmsApi } from '../services/apiClient';
import { AuditLogEntry, AuthSession, RoleType, StaffRecord, UserAccount } from '../types/staff';
import { formatRoleLabel, hasRole } from '../utils/staffHelpers';

interface RoleManagementViewProps {
  session: AuthSession;
  staffList: StaffRecord[];
  onSelfDemoted: () => void;
}

export const RoleManagementView: React.FC<RoleManagementViewProps> = ({
  session,
  staffList,
  onSelfDemoted,
}) => {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Role edit drawer/panel
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editRoles, setEditRoles] = useState<RoleType[]>(['OFFICER']);
  const [editDesignations, setEditDesignations] = useState<string[]>([]);
  const [customDesig, setCustomDesig] = useState('');

  // Transfer System Admin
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
      if (uRes.ok && uRes.users) setUsers(uRes.users);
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

  const startEditUser = (u: UserAccount) => {
    setEditingUser(u);
    setEditRoles(u.roles.length ? [...u.roles] : ['OFFICER']);
    setEditDesignations([...(u.assignedDesignations || [])]);
    setMessage('');
    setError('');
  };

  const toggleRole = (role: RoleType) => {
    if (role === 'OFFICER') return; // Every officer always keeps base OFFICER profile access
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
    setError('');
    setMessage('');
    const res = await pfmsApi.assignRoles(
      session,
      editingUser.nicNo,
      editRoles,
      editRoles.includes('SUBJECT_OFFICER') ? editDesignations : []
    );
    if (!res.ok) {
      setError(res.message || 'Failed to update roles.');
    } else {
      setMessage(`Updated multi-role permissions for ${editingUser.fullName} (${editingUser.nicNo}).`);
      setEditingUser(null);
      await loadData();
    }
  };

  const handleResetUserPassword = async (nicNo: string) => {
    setError('');
    setMessage('');
    const res = await pfmsApi.resetToCommonPassword(session, nicNo);
    if (!res.ok) setError(res.message || 'Failed to reset password.');
    else setMessage(`Password for ${nicNo} reset to office Common Password.`);
  };

  const handleUpdateCommonPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const res = await pfmsApi.updateCommonPassword(session, newCommonPass);
    if (!res.ok) setError(res.message || 'Failed to update Common Password.');
    else {
      setMessage('Office Common Password updated successfully.');
      setNewCommonPass('');
    }
  };

  const handleTransferSystemAdmin = async () => {
    if (!transferTargetNic) return;
    setError('');
    const res = await pfmsApi.transferSystemAdmin(session, transferTargetNic);
    if (!res.ok) {
      setError(res.message || 'Transfer failed.');
      return;
    }
    setConfirmTransfer(false);
    if (res.demotedSelf) {
      onSelfDemoted();
    } else {
      setMessage(`System Admin role granted to ${transferTargetNic}.`);
      setTransferTargetNic('');
      await loadData();
    }
  };

  const isSuperAdmin = hasRole(session.user, 'SUPER_ADMIN');
  const transferableCandidates = users.filter(
    (u) => u.nicNo !== session.user.nicNo && !u.roles.includes('SUPER_ADMIN')
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          භූමිකා සහ පරිපාලන පාලනය · Role Assignment &amp; Admin Handover
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Appoint Subject Officers with designation scope, assign Administrative Viewers, manage multiple roles per officer, or hand over System Admin rights on transfer.
        </p>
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
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <UserCog className="w-4 h-4 text-teal-900" />
            <span>Officer Access &amp; Multi-Role Matrix ({users.length})</span>
          </div>
          {isSuperAdmin && (
            <span className="text-xs font-medium text-teal-900">
              Super Admin View Active
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading officer accounts...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Officer &amp; NIC</th>
                  <th className="py-3 px-4 font-semibold">Designation</th>
                  <th className="py-3 px-4 font-semibold">Assigned Roles (Multi-Role)</th>
                  <th className="py-3 px-4 font-semibold">Subject Officer Scope</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.nicNo} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{u.fullNameEnglish || u.fullName}</div>
                      <div className="font-mono tabular-nums text-slate-500">{u.nicNo}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{u.designation}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-800">
                        {u.roles.map((r, idx) => (
                          <React.Fragment key={r}>
                            {idx > 0 && <span className="text-slate-300" aria-hidden="true">/</span>}
                            <span className={r === 'SYSTEM_ADMIN' ? 'font-semibold text-teal-900' : ''}>
                              {formatRoleLabel(r).en}
                            </span>
                          </React.Fragment>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {u.roles.includes('SUBJECT_OFFICER')
                        ? u.assignedDesignations.length
                          ? u.assignedDesignations.join(', ')
                          : 'No designation assigned'
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditUser(u)}
                          className="px-2.5 py-1 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap shrink-0"
                        >
                          Edit Roles
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResetUserPassword(u.nicNo)}
                          title="Reset password back to office Common Password"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset Pass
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

      {/* Role Editor Panel */}
      {editingUser && (
        <div className="bg-white border border-teal-800/30 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Assign Multiple Roles · {editingUser.fullNameEnglish || editingUser.fullName} ({editingUser.nicNo})
              </h3>
              <p className="text-xs text-slate-500">
                Select one or more roles. Subject Officers only manage staff in the designations checked below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                {
                  role: 'OFFICER' as RoleType,
                  title: 'Office Officer (කාර්යාල නිලධාරී)',
                  desc: 'View & print own Personal File (Always enabled)',
                },
                {
                  role: 'SUBJECT_OFFICER' as RoleType,
                  title: 'Subject Officer (විෂය නිලධාරී)',
                  desc: 'Manage & update files only for assigned designations',
                },
                {
                  role: 'ADMIN_VIEWER' as RoleType,
                  title: 'Administrative Officer (පරිපාලන නිලධාරී)',
                  desc: 'View & print all office personal files & registers',
                },
              ]
            ).map((item) => {
              const checked = editRoles.includes(item.role);
              return (
                <label
                  key={item.role}
                  className={`p-3.5 border rounded-lg cursor-pointer transition-colors ${
                    checked ? 'border-teal-800 bg-teal-50/40' : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={item.role === 'OFFICER'}
                      onChange={() => toggleRole(item.role)}
                      className="rounded border-slate-300 text-teal-900 focus:ring-teal-800"
                    />
                    <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 pl-6">{item.desc}</p>
                </label>
              );
            })}
          </div>

          {editRoles.includes('SUBJECT_OFFICER') && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <p className="text-xs font-semibold text-slate-800">
                Assign Designations for this Subject Officer (වෙන් කළ තනතුරු):
              </p>
              <div className="flex flex-wrap gap-2">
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
                  All Designations (*)
                </button>
              </div>
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  type="text"
                  value={customDesig}
                  onChange={(e) => setCustomDesig(e.target.value)}
                  placeholder="Add custom designation..."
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
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveRoles}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800"
            >
              Save Role Assignment
            </button>
          </div>
        </div>
      )}

      {/* System Admin Transfer & Common Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Transfer System Admin */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ArrowRightLeft className="w-4 h-4 text-teal-900" />
            <span>System Admin Transfer · ස්ථාන මාරු භාරදීම</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            When the current System Admin transfers to another office, appoint the incoming officer below. The incoming officer becomes System Admin, and the outgoing System Admin automatically becomes a normal Officer user.
          </p>
          <select
            value={transferTargetNic}
            onChange={(e) => {
              setTransferTargetNic(e.target.value);
              setConfirmTransfer(false);
            }}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="">Select successor officer...</option>
            {transferableCandidates.map((u) => (
              <option key={u.nicNo} value={u.nicNo}>
                {u.fullNameEnglish || u.fullName} — {u.designation} ({u.nicNo})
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
              Initiate System Admin Transfer
            </button>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2.5">
              <p className="text-xs font-medium text-amber-900">
                Confirm handover to {transferTargetNic}?{' '}
                {!isSuperAdmin && 'Your account will immediately downgrade to a Normal Officer and sign out.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTransferSystemAdmin}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800"
                >
                  Confirm Handover
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmTransfer(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Update Office Common Password */}
        <form onSubmit={handleUpdateCommonPassword} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="w-4 h-4 text-teal-900" />
            <span>Office Common Password · පොදු ආරම්භක මුරපදය</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            New officers and password-reset accounts sign in with this Common Password and are required to set a personal password immediately.
          </p>
          <input
            type="password"
            required
            value={newCommonPass}
            onChange={(e) => setNewCommonPass(e.target.value)}
            placeholder="Enter new office Common Password (min 4 chars)"
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800"
          >
            Update Common Password
          </button>
        </form>
      </div>

      {/* Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Shield className="w-4 h-4 text-teal-900" />
          <span>Recent Administrative Audit Trail ({logs.length})</span>
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No audit entries recorded yet.</div>
        ) : (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Details</th>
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
