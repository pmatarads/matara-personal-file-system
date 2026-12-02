import React, { useMemo, useState } from 'react';
import { BellRing, CalendarClock, Check, CheckCircle2, Copy } from 'lucide-react';
import { HrAlertCategory, StaffRecord } from '../types/staff';
import { computeHrAlerts } from '../utils/staffHelpers';

interface HrAlertsViewProps {
  staffList: StaffRecord[];
  onOpenStaffByNic: (nicNo: string) => void;
}

export const HrAlertsView: React.FC<HrAlertsViewProps> = ({
  staffList,
  onOpenStaffByNic,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | HrAlertCategory>('ALL');
  const [copiedDigest, setCopiedDigest] = useState(false);

  const alerts = useMemo(() => computeHrAlerts(staffList), [staffList]);

  const filtered = useMemo(() => {
    if (categoryFilter === 'ALL') return alerts;
    return alerts.filter((a) => a.category === categoryFilter);
  }, [alerts, categoryFilter]);

  const overdueCount = alerts.filter((a) => a.severity === 'overdue').length;
  const upcomingCount = alerts.filter((a) => a.severity === 'upcoming').length;

  const handleCopyWeeklyDigest = async () => {
    const lines = [
      'මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය — සතිපතා මානව සම්පත් ඇඟවීම් වාර්තාව',
      `Matara DS Weekly HR Digest (${new Date().toISOString().slice(0, 10)})`,
      '--------------------------------------------------',
      ...filtered.map(
        (al, idx) =>
          `${idx + 1}. [${al.title}] ${al.fullName} (${al.designation} · ${al.nicNo}) — Due: ${al.dueDate} (${al.detail})`
      ),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedDigest(true);
    setTimeout(() => setCopiedDigest(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            ස්මාර්ට් මානව සම්පත් ඇඟවීම් · Smart HR Milestone Radar
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatic tracking of annual increments, statutory age-60 retirements, probation confirmations, and second-language compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="text-red-700 font-semibold">{overdueCount} Overdue</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-amber-700 font-semibold">{upcomingCount} Due Soon</span>
          </div>
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleCopyWeeklyDigest}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {copiedDigest ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedDigest ? 'Copied Digest' : 'Copy WhatsApp / Email Digest'}
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: 'ALL', label: 'All Alerts' },
              { id: 'increment', label: 'Increments' },
              { id: 'retirement', label: 'Retirements' },
              { id: 'probation', label: 'Probation' },
              { id: 'second_language', label: '2nd Language' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Auto-Email Weekly Trigger ready in <span className="font-mono">Code.gs → sendWeeklyHrDigest()</span>
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
          <p className="text-sm font-medium text-slate-800">
            No pending HR milestone alerts in this category.
          </p>
          <p className="text-xs text-slate-500">
            All increment, probation, and compliance dates within your scope are up to date.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Status &amp; Milestone</th>
                <th className="py-3 px-4 font-semibold">Officer</th>
                <th className="py-3 px-4 font-semibold">Due Date</th>
                <th className="py-3 px-4 font-semibold">Details</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((al) => (
                <tr key={al.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      {al.severity === 'overdue' ? (
                        <BellRing className="w-4 h-4 text-red-700 shrink-0" />
                      ) : (
                        <CalendarClock className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                      <span
                        className={`font-semibold ${
                          al.severity === 'overdue'
                            ? 'text-red-800'
                            : al.severity === 'upcoming'
                            ? 'text-amber-800'
                            : 'text-slate-800'
                        }`}
                      >
                        {al.title}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{al.fullName}</div>
                    <div className="text-slate-500">
                      {al.designation} · <span className="font-mono">{al.nicNo}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                    {al.dueDate}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{al.detail}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenStaffByNic(al.nicNo)}
                      className="px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap shrink-0"
                    >
                      Open File
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
