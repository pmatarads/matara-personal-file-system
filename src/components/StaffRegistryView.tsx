import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { StaffRecord, TrilingualLang, UserAccount } from '../types/staff';
import {
  canEditStaffRecord,
  canPrintAllStaff,
  exportStaffToTsv,
  getLocalizedField,
  hasRole,
} from '../utils/staffHelpers';

interface StaffRegistryViewProps {
  staffList: StaffRecord[];
  currentUser: UserAccount;
  lang: TrilingualLang;
  loading: boolean;
  loadError?: string;
  onRefresh?: () => Promise<void>;
  onSelectStaff: (staff: StaffRecord) => void;
  onEditStaff: (staff: StaffRecord) => void;
  onAddNew: () => void;
}

export const StaffRegistryView: React.FC<StaffRegistryViewProps> = ({
  staffList,
  currentUser,
  lang,
  loading,
  loadError,
  onRefresh,
  onSelectStaff,
  onEditStaff,
  onAddNew,
}) => {
  const [search, setSearch] = useState('');
  const [desigFilter, setDesigFilter] = useState('ALL');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const designations = useMemo(
    () => Array.from(new Set(staffList.map((s) => s.DESIGNATION).filter(Boolean))).sort(),
    [staffList]
  );
  const divisions = useMemo(
    () =>
      Array.from(
        new Set(staffList.map((s) => getLocalizedField(s, lang, 'DIVISION')).filter(Boolean))
      ).sort(),
    [staffList, lang]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      if (desigFilter !== 'ALL' && s.DESIGNATION !== desigFilter) return false;
      const divName = getLocalizedField(s, lang, 'DIVISION');
      if (divisionFilter !== 'ALL' && divName !== divisionFilter) return false;
      if (!q) return true;
      return (
        String(s.FULL_NAME || '').toLowerCase().includes(q) ||
        String(s.FULL_NAME_ENGLISH || '').toLowerCase().includes(q) ||
        String(s.FULL_NAME_TAMIL || '').toLowerCase().includes(q) ||
        String(s.NIC_NO || '').toLowerCase().includes(q) ||
        String(s.STAFF_ID || '').toLowerCase().includes(q) ||
        String(s.PERSONAL_FILE_NO || '').toLowerCase().includes(q) ||
        String(s.DESIGNATION || '').toLowerCase().includes(q)
      );
    });
  }, [staffList, search, desigFilter, divisionFilter, lang]);

  const canAdd =
    hasRole(currentUser, 'SUPER_ADMIN') ||
    hasRole(currentUser, 'SYSTEM_ADMIN') ||
    hasRole(currentUser, 'SUBJECT_OFFICER');

  const isSubjectScoped =
    hasRole(currentUser, 'SUBJECT_OFFICER') &&
    !hasRole(currentUser, 'SYSTEM_ADMIN') &&
    !hasRole(currentUser, 'SUPER_ADMIN') &&
    !hasRole(currentUser, 'ADMIN_VIEWER');

  const handleCopyRow = async (e: React.MouseEvent, staff: StaffRecord) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(exportStaffToTsv([staff], false));
    setCopiedId(staff.NIC_NO);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Controls */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            නිලධාරී ලේඛනය · Staff Personal File Registry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isSubjectScoped
              ? `Assigned Designation Scope: ${(currentUser.assignedDesignations || []).join(', ') || 'None'}`
              : `Showing ${filtered.length} of ${staffList.length} officer personal files`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <button
              type="button"
              disabled={loading}
              onClick={() => onRefresh()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
          {canPrintAllStaff(currentUser) && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Register
            </button>
          )}
          {canAdd && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add New Officer
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="no-print p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
          {loadError}
        </div>
      )}

      {/* Filter Bar */}
      <div className="no-print grid grid-cols-1 md:grid-cols-12 gap-3 bg-white p-3.5 border border-slate-200 rounded-xl">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Name (සිං / தமி / EN), NIC, Staff ID, or File No..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={desigFilter}
            onChange={(e) => setDesigFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
          >
            <option value="ALL">All Designations ({designations.length})</option>
            {designations.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
          >
            <option value="ALL">All Divisions ({divisions.length})</option>
            {divisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Print Heading */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-lg font-bold text-slate-900">
          MATARA DIVISIONAL SECRETARIAT — STAFF PERSONAL FILE REGISTER
        </h1>
        <p className="text-xs text-slate-600">
          Total Records: {filtered.length} · Designation Filter: {desigFilter} · Division Filter: {divisionFilter}
        </p>
      </div>

      {/* Data Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              {staffList.length > 0
                ? 'No personal files match your current search or filters.'
                : 'No personal files found in Staff Registry yet.'}
            </p>
            <p className="text-xs text-slate-500">
              {staffList.length > 0
                ? `There are ${staffList.length} loaded records hidden by filters.`
                : 'Make sure your Google Sheet has a "staff Registar" tab with data rows or import via Sheets Copy-Paste.'}
            </p>
            {(search || desigFilter !== 'ALL' || divisionFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDesigFilter('ALL');
                  setDivisionFilter('ALL');
                }}
                className="px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Staff ID / File No</th>
                  <th className="py-3 px-4 font-semibold">Officer Name</th>
                  <th className="py-3 px-4 font-semibold">Designation &amp; Division</th>
                  <th className="py-3 px-4 font-semibold">NIC Number</th>
                  <th className="py-3 px-4 font-semibold">Phone / Status</th>
                  <th className="py-3 px-4 font-semibold text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((staff, idx) => {
                  const editable = canEditStaffRecord(currentUser, staff);
                  const displayName = getLocalizedField(staff, lang, 'FULL_NAME');
                  const division = getLocalizedField(staff, lang, 'DIVISION');
                  const statusText = getLocalizedField(staff, lang, 'EMPLOYMENT_STATUS');

                  return (
                    <tr
                      key={`${staff.NIC_NO}-${staff.STAFF_ID}-${idx}`}
                      onClick={() => onSelectStaff(staff)}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="font-semibold text-slate-900">{staff.STAFF_ID || '—'}</div>
                        <div className="text-slate-500">{staff.PERSONAL_FILE_NO || '—'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{displayName || '—'}</div>
                        {lang !== 'en' && staff.FULL_NAME_ENGLISH && (
                          <div className="text-slate-500">{staff.FULL_NAME_ENGLISH}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-teal-900">{staff.DESIGNATION || '—'}</div>
                        <div className="text-slate-500">{division || '—'}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                        {staff.NIC_NO}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono tabular-nums text-slate-800">{staff.PHONE_NO || '—'}</div>
                        <div className="text-slate-500">{statusText || '—'}</div>
                      </td>
                      <td
                        className="py-3 px-4 text-right no-print"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectStaff(staff)}
                            title="View Full Personal File"
                            className="p-1.5 text-slate-600 hover:text-teal-900 hover:bg-slate-100 rounded-md"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {editable && (
                            <button
                              type="button"
                              onClick={() => onEditStaff(staff)}
                              title="Edit Record"
                              className="p-1.5 text-slate-600 hover:text-teal-900 hover:bg-slate-100 rounded-md"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleCopyRow(e, staff)}
                            title="Copy as Google Sheet Row (TSV)"
                            className="p-1.5 text-slate-600 hover:text-teal-900 hover:bg-slate-100 rounded-md"
                          >
                            {copiedId === staff.NIC_NO ? (
                              <Check className="w-4 h-4 text-emerald-700" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
