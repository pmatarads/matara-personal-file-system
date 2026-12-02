import React, { useMemo, useState } from 'react';
import { Check, ClipboardPaste, Copy, Download, Upload } from 'lucide-react';
import { pfmsApi } from '../services/apiClient';
import { AuthSession, STAFF_REGISTER_HEADERS, StaffRecord } from '../types/staff';
import { exportStaffToTsv, parseTsvToStaffRecords } from '../utils/staffHelpers';

interface TsvSyncViewProps {
  session: AuthSession;
  staffList: StaffRecord[];
  onRefreshStaff: () => Promise<void>;
}

export const TsvSyncView: React.FC<TsvSyncViewProps> = ({
  session,
  staffList,
  onRefreshStaff,
}) => {
  const [pastedText, setPastedText] = useState('');
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);

  const parsed = useMemo(() => {
    if (!pastedText.trim()) return null;
    return parseTsvToStaffRecords(pastedText);
  }, [pastedText]);

  const handleImport = async () => {
    if (!parsed || parsed.records.length === 0) return;
    setImporting(true);
    setStatusMsg('');
    try {
      const res = await pfmsApi.bulkImportStaff(session, parsed.records);
      if (!res.ok) {
        setStatusMsg(res.message || 'Import failed.');
      } else {
        setStatusMsg(
          `Successfully imported/updated ${res.imported || 0} officer records (${res.skipped || 0} skipped due to role scope).`
        );
        setPastedText('');
        await onRefreshStaff();
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Import error.');
    } finally {
      setImporting(false);
    }
  };

  const handleCopyAllTsv = async (withHeader: boolean) => {
    const tsv = exportStaffToTsv(staffList, withHeader);
    await navigator.clipboard.writeText(tsv);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleDownloadCsv = () => {
    const tsv = exportStaffToTsv(staffList, true);
    const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'matara_ds_staff_register.tsv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Google Sheets Copy-Paste Bridge · දත්ත වෙනස් නොකර හුවමාරුව
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Copy rows directly from your <span className="font-mono">staff Registar</span> sheet (45 columns) and paste below without altering existing structure or JSON columns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopyAllTsv(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            Copy All Rows (No Header)
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download TSV Backup
          </button>
        </div>
      </div>

      {/* Paste Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <ClipboardPaste className="w-4 h-4 text-teal-900" />
            <span>Paste Rows from Google Sheets (Ctrl+V / Cmd+V)</span>
          </div>
          <span className="text-xs text-slate-500">
            Supports {STAFF_REGISTER_HEADERS.length} exact headers + duplicate trailing columns
          </span>
        </div>

        <textarea
          rows={7}
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          placeholder="Select rows in your Google Sheet 'staff Registar' tab (with or without row 1 headers), press Ctrl+C, and paste here..."
          className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
        />

        {statusMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            {statusMsg}
          </div>
        )}

        {parsed && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-slate-700">
                <span className="font-semibold">{parsed.records.length} officer rows detected</span>
                <span aria-hidden="true">·</span>
                <span>{parsed.hasHeaderRow ? 'Matched by column header names' : 'Matched by 45-column sheet position'}</span>
              </div>
              <button
                type="button"
                disabled={importing || parsed.records.length === 0}
                onClick={handleImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800"
              >
                <Upload className="w-3.5 h-3.5" />
                {importing ? 'Importing...' : `Sync ${parsed.records.length} Records`}
              </button>
            </div>

            {parsed.warnings.map((w, i) => (
              <p key={i} className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                {w}
              </p>
            ))}

            {parsed.records.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-64">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3 font-medium">STAFF_ID</th>
                      <th className="py-2 px-3 font-medium">NIC_NO</th>
                      <th className="py-2 px-3 font-medium">FULL_NAME</th>
                      <th className="py-2 px-3 font-medium">DESIGNATION</th>
                      <th className="py-2 px-3 font-medium">DIVISION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.records.slice(0, 20).map((r, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-mono tabular-nums">{r.STAFF_ID || '—'}</td>
                        <td className="py-2 px-3 font-mono tabular-nums">{r.NIC_NO || '—'}</td>
                        <td className="py-2 px-3">{r.FULL_NAME || r.FULL_NAME_ENGLISH || '—'}</td>
                        <td className="py-2 px-3">{r.DESIGNATION || '—'}</td>
                        <td className="py-2 px-3">{r.DIVISION || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Column Mapping Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-xs font-semibold text-slate-800 mb-3">
          Exact 45-Column Schema Order Preserved by This Bridge
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-[11px] font-mono text-slate-600">
          {STAFF_REGISTER_HEADERS.map((h, i) => (
            <div key={h} className="truncate py-1 px-2 bg-slate-50 border border-slate-100 rounded">
              <span className="text-slate-400 mr-1.5">{String(i + 1).padStart(2, '0')}</span>
              {h}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
