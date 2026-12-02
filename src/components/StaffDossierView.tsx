import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FolderOpen,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { pfmsApi } from '../services/apiClient';
import {
  AuthSession,
  StaffDocumentLink,
  StaffRecord,
  TrilingualLang,
  UserAccount,
} from '../types/staff';
import {
  canEditStaffRecord,
  computeHrAlerts,
  exportStaffToTsv,
  formatDateIso,
  formatWhatsAppLink,
  getLocalizedField,
  parseDateSafe,
  parseEducation,
  parseFamily,
  parsePreviousPosts,
  parseWorkplaces,
} from '../utils/staffHelpers';

interface StaffDossierViewProps {
  session: AuthSession;
  staff: StaffRecord;
  currentUser: UserAccount;
  lang: TrilingualLang;
  onLangChange: (lang: TrilingualLang) => void;
  onEdit?: (staff: StaffRecord) => void;
  onBack?: () => void;
}

export const StaffDossierView: React.FC<StaffDossierViewProps> = ({
  session,
  staff,
  currentUser,
  lang,
  onLangChange,
  onEdit,
  onBack,
}) => {
  const [copiedRow, setCopiedRow] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [docs, setDocs] = useState<StaffDocumentLink[]>([]);
  const [showDocForm, setShowDocForm] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<StaffDocumentLink['category']>('Appointment');
  const [docUrl, setDocUrl] = useState('');
  const [docError, setDocError] = useState('');

  useEffect(() => {
    const verificationPayload = [
      'MATARA-DS-PFMS',
      `ID:${staff.STAFF_ID || '-'}`,
      `FILE:${staff.PERSONAL_FILE_NO || '-'}`,
      `NIC:${staff.NIC_NO}`,
      `NAME:${staff.FULL_NAME_ENGLISH || staff.FULL_NAME}`,
      `DESIG:${staff.DESIGNATION}`,
    ].join(' | ');
    QRCode.toDataURL(verificationPayload, { width: 120, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [staff]);

  const loadDocs = async () => {
    const res = await pfmsApi.getStaffDocs(session, staff.NIC_NO);
    if (res.ok && res.docs) setDocs(res.docs);
  };

  useEffect(() => {
    loadDocs();
  }, [session.token, staff.NIC_NO]);

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocError('');
    const res = await pfmsApi.addStaffDoc(session, staff.NIC_NO, docTitle, docCategory, docUrl);
    if (!res.ok) {
      setDocError(res.message || 'Failed to attach document link.');
      return;
    }
    setDocTitle('');
    setDocUrl('');
    setShowDocForm(false);
    await loadDocs();
  };

  const handleDeleteDoc = async (docId: string) => {
    await pfmsApi.deleteStaffDoc(session, staff.NIC_NO, docId);
    await loadDocs();
  };

  const canEdit = canEditStaffRecord(currentUser, staff);
  const previousPosts = parsePreviousPosts(staff.PREVIOUS_PUBLIC_SERVICE_POSTS_JSON);
  const education = parseEducation(staff.EDUCATION_QUALIFICATIONS_JSON);
  const workplaces = parseWorkplaces(staff.PREVIOUS_WORKPLACES_JSON);
  const family = parseFamily(staff.FAMILY_INFORMATION_JSON);
  const alerts = computeHrAlerts([staff]);

  const dob = parseDateSafe(staff.DATE_OF_BIRTH);
  const retirementDate = dob
    ? formatDateIso(new Date(dob.getFullYear() + 60, dob.getMonth(), dob.getDate()))
    : '—';

  const lastInc = parseDateSafe(staff.LAST_INCREMENT_DATE);
  const nextIncDate = lastInc
    ? formatDateIso(new Date(lastInc.getFullYear() + 1, lastInc.getMonth(), lastInc.getDate()))
    : '—';

  const waUrl = formatWhatsAppLink(staff.WHATSAPP_NO || staff.PHONE_NO);

  const handleCopyTsvRow = async () => {
    const tsv = exportStaffToTsv([staff], false);
    await navigator.clipboard.writeText(tsv);
    setCopiedRow(true);
    setTimeout(() => setCopiedRow(false), 2000);
  };

  const localizedName = getLocalizedField(staff, lang, 'FULL_NAME');
  const localizedAddress = getLocalizedField(staff, lang, 'ADDRESS');
  const localizedDivision = getLocalizedField(staff, lang, 'DIVISION');
  const localizedStatus = getLocalizedField(staff, lang, 'EMPLOYMENT_STATUS');
  const localizedExam = getLocalizedField(staff, lang, 'EXAM');
  const localizedRemarks = getLocalizedField(staff, lang, 'REMARKS');

  const milestones = [
    { label: 'Date of Birth · උපන් දිනය', date: staff.DATE_OF_BIRTH },
    { label: 'First Appointment · පත්වීම් දිනය', date: staff.APPOINTMENT_DATE },
    { label: 'Joined Matara DS · කාර්යාලයට එක්වූ දිනය', date: staff.OFFICE_JOIN_DATE },
    { label: 'Probation Period · පරිවාස කාලය', date: staff.PROBATION_FROM ? `${staff.PROBATION_FROM} → ${staff.PROBATION_TO || 'Ongoing'}` : '' },
    { label: 'Post Confirmation · ස්ථිර කිරීම', date: staff.POST_CONFIRMATION_DATE },
    { label: 'Grade III Appointment', date: staff.GRADE_III_APPOINTMENT_DATE },
    { label: 'Grade III EB Pass', date: staff.GRADE_III_EB_PASS_DATE },
    { label: 'Second Language · දෙවන භාෂාව', date: staff.SECOND_LANGUAGE_DATE },
    { label: 'Grade II Appointment', date: staff.GRADE_II_APPOINTMENT_DATE },
    { label: 'Grade II EB Pass', date: staff.GRADE_II_EB_PASS_DATE },
    { label: 'Grade I Appointment', date: staff.GRADE_I_APPOINTMENT_DATE },
    { label: 'Grade I EB Pass', date: staff.GRADE_I_EB_PASS_DATE },
    { label: 'Supra Grade Appointment', date: staff.SUPRA_GRADE_APPOINTMENT_DATE },
    { label: 'Last Increment · අවසන් වැටුප් වර්ධකය', date: staff.LAST_INCREMENT_DATE },
  ];

  return (
    <div className="space-y-6">
      {/* Action Toolbar (Hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Registry
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['si', 'ta', 'en'] as TrilingualLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onLangChange(code)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === code
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'si' ? 'සිංහල' : code === 'ta' ? 'தமிழ்' : 'English'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {staff.PHONE_NO && (
            <a
              href={`tel:${staff.PHONE_NO}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Phone className="w-3.5 h-3.5" />
              Call
            </a>
          )}
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-white border border-slate-200 rounded-lg hover:bg-emerald-50 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={handleCopyTsvRow}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {copiedRow ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedRow ? 'Copied Row' : 'Copy Sheet Row'}
          </button>
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(staff)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit File
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Personal File
          </button>
        </div>
      </div>

      {/* Official Print Letterhead (Visible primarily on print, subtle header on screen) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print:border-0 print:p-0">
        <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-600">
                මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · மாத்தறை பிரதேச செயலகம்
              </p>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">
                MATARA DIVISIONAL SECRETARIAT — OFFICER PERSONAL FILE DOSSIER
              </h1>
            </div>
            <div className="text-right text-xs font-mono tabular-nums text-slate-600">
              <div>File No: {staff.PERSONAL_FILE_NO || '—'}</div>
              <div>Printed: {formatDateIso(new Date())}</div>
            </div>
          </div>
        </div>

        {/* Identity Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-200">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
              <span>{staff.STAFF_ID || 'NO-ID'}</span>
              <span aria-hidden="true">·</span>
              <span>File: {staff.PERSONAL_FILE_NO || '—'}</span>
              <span aria-hidden="true">·</span>
              <span>NIC: {staff.NIC_NO}</span>
            </div>
            <h2 className="text-2xl font-semibold text-slate-900 [text-wrap:balance]">
              {localizedName || staff.FULL_NAME_ENGLISH || staff.NIC_NO}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span className="font-medium text-teal-900">{staff.DESIGNATION}</span>
              <span aria-hidden="true">·</span>
              <span>{localizedDivision || '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{localizedStatus || '—'}</span>
            </div>
            {lang !== 'en' && staff.FULL_NAME_ENGLISH && (
              <p className="text-xs text-slate-500">
                English: {staff.FULL_NAME_ENGLISH}
                {staff.FULL_NAME_TAMIL ? ` · தமிழ்: ${staff.FULL_NAME_TAMIL}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:text-right">
              <div>
                <p className="text-xs text-slate-500">Next Increment Due</p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {nextIncDate}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Retirement (Age 60)</p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {retirementDate}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">W&amp;OP Number</p>
                <p className="text-sm font-mono font-semibold tabular-nums text-slate-900 mt-0.5">
                  {staff['වැන්දඹු හා අනත්දරු විශ්‍රාම වැටුප් අංකය'] || '—'}
                </p>
              </div>
            </div>
            {qrDataUrl && (
              <div className="flex flex-col items-center p-1.5 bg-white border border-slate-200 rounded-lg shrink-0">
                <img
                  src={qrDataUrl}
                  alt={`QR Verification for ${staff.NIC_NO}`}
                  className="w-16 h-16"
                />
                <span className="text-[10px] font-mono text-slate-500 mt-0.5">QR Verify</span>
              </div>
            )}
          </div>
        </div>

        {/* Active HR Alerts for this Officer */}
        {alerts.length > 0 && (
          <div className="no-print py-4 border-b border-slate-200 flex flex-wrap gap-x-6 gap-y-2 text-xs">
            {alerts.map((al) => (
              <div key={al.id} className="flex items-center gap-2">
                <span
                  className={`font-semibold ${
                    al.severity === 'overdue'
                      ? 'text-red-700'
                      : al.severity === 'upcoming'
                      ? 'text-amber-700'
                      : 'text-slate-700'
                  }`}
                >
                  {al.title}:
                </span>
                <span className="text-slate-600">{al.detail}</span>
              </div>
            ))}
          </div>
        )}

        {/* Core Details Grid */}
        <div className="py-6 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 print-break-inside-avoid">
          <div>
            <p className="text-xs text-slate-500">Appointment Number · පත්වීම් අංකය</p>
            <p className="text-sm font-mono tabular-nums text-slate-900 mt-0.5">
              {staff.APPOINTMENT_NO || '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Phone / WhatsApp · දුරකථන අංක</p>
            <p className="text-sm font-mono tabular-nums text-slate-900 mt-0.5">
              {staff.PHONE_NO || '—'}
              {staff.WHATSAPP_NO && staff.WHATSAPP_NO !== staff.PHONE_NO
                ? ` / WA: ${staff.WHATSAPP_NO}`
                : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Efficiency Bar Exams · කඩඉම් විභාග</p>
            <p className="text-sm text-slate-900 mt-0.5">{localizedExam || '—'}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-slate-500">Residential Address · ලිපිනය</p>
            <p className="text-sm text-slate-900 mt-0.5">{localizedAddress || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Remarks · සටහන්</p>
            <p className="text-sm text-slate-900 mt-0.5">{localizedRemarks || '—'}</p>
          </div>
        </div>

        {/* Service & Grade Timeline */}
        <div className="py-6 border-b border-slate-200 print-break-inside-avoid">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            සේවා කාලසටහන සහ ශ්‍රේණි ප්‍රගතිය · Service Milestones &amp; Grade Progression
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {milestones.map((m) => (
              <div key={m.label} className="py-2 border-b border-slate-100">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="text-sm font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                  {m.date || '—'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Structured JSON Sections */}
        <div className="pt-6 space-y-8">
          {/* 1. Previous Public Service Posts */}
          <section className="print-break-inside-avoid">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              01. පෙර රාජ්‍ය සේවා තනතුරු · Previous Public Service Posts ({previousPosts.length})
            </h3>
            {previousPosts.length === 0 ? (
              <p className="text-xs text-slate-500">No previous public service posts recorded.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-medium">Post / Designation</th>
                      <th className="py-2.5 px-3 font-medium">Department / Office</th>
                      <th className="py-2.5 px-3 font-medium">Grade</th>
                      <th className="py-2.5 px-3 font-medium">From</th>
                      <th className="py-2.5 px-3 font-medium">To</th>
                      <th className="py-2.5 px-3 font-medium">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previousPosts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{p.post || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{p.department || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{p.grade || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{p.fromDate || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{p.toDate || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600">{p.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. Educational Qualifications */}
          <section className="print-break-inside-avoid">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              02. අධ්‍යාපනික සුදුසුකම් · Educational Qualifications ({education.length})
            </h3>
            {education.length === 0 ? (
              <p className="text-xs text-slate-500">No educational qualifications recorded.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-medium">Qualification / Degree</th>
                      <th className="py-2.5 px-3 font-medium">Institution</th>
                      <th className="py-2.5 px-3 font-medium">Stream / Subject</th>
                      <th className="py-2.5 px-3 font-medium">Year</th>
                      <th className="py-2.5 px-3 font-medium">Grade / Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {education.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{e.qualification || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{e.institution || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{e.stream || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{e.year || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{e.gradeOrResult || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 3. Previous Workplaces */}
          <section className="print-break-inside-avoid">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              03. පෙර සේවා ස්ථාන · Previous Workplaces ({workplaces.length})
            </h3>
            {workplaces.length === 0 ? (
              <p className="text-xs text-slate-500">No previous workplaces recorded.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-medium">Workplace / Station</th>
                      <th className="py-2.5 px-3 font-medium">Designation</th>
                      <th className="py-2.5 px-3 font-medium">From</th>
                      <th className="py-2.5 px-3 font-medium">To</th>
                      <th className="py-2.5 px-3 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {workplaces.map((w) => (
                      <tr key={w.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{w.workplace || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{w.designation || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{w.fromDate || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{w.toDate || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600">{w.duration || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 4. Family Information */}
          <section className="print-break-inside-avoid">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              04. පවුලේ තොරතුරු · Family Information ({family.length})
            </h3>
            {family.length === 0 ? (
              <p className="text-xs text-slate-500">No family members recorded.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-medium">Name</th>
                      <th className="py-2.5 px-3 font-medium">Relationship</th>
                      <th className="py-2.5 px-3 font-medium">NIC / DOB</th>
                      <th className="py-2.5 px-3 font-medium">Occupation</th>
                      <th className="py-2.5 px-3 font-medium">Contact</th>
                      <th className="py-2.5 px-3 font-medium">Dependent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {family.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{f.name || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{f.relationship || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{f.nicOrDob || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-700">{f.occupation || '—'}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">{f.contactNo || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600">{f.dependent || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {/* 5. Scanned Personal File Documents (Google Drive Vault) */}
          <section className="no-print">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-teal-900" />
                <span>05. ස්කෑන් කළ ලිපිගොනු (Google Drive Links) · Scanned Document Vault ({docs.length})</span>
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowDocForm(!showDocForm)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Attach Drive Link
                </button>
              )}
            </div>

            {showDocForm && canEdit && (
              <form
                onSubmit={handleAddDoc}
                className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Document Title</label>
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. Appointment Letter PDF"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as StaffDocumentLink['category'])}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                  >
                    <option value="Appointment">Appointment</option>
                    <option value="EB Certificate">EB Certificate</option>
                    <option value="Birth / NIC">Birth / NIC</option>
                    <option value="Promotion">Promotion</option>
                    <option value="Service Minute">Service Minute</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Google Drive URL</label>
                  <input
                    type="url"
                    required
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-900 rounded-md hover:bg-teal-800"
                  >
                    Save Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDocForm(false)}
                    className="px-2 py-1.5 text-xs text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
                {docError && <p className="sm:col-span-4 text-xs text-red-700">{docError}</p>}
              </form>
            )}

            {docs.length === 0 ? (
              <p className="text-xs text-slate-500">
                No scanned Google Drive links attached yet. Attached links are stored in _PFMS_DOCS without altering your 45-column staff Registar sheet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {docs.map((d) => (
                  <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-medium text-slate-900">{d.title}</p>
                      <p className="text-slate-500 mt-0.5">
                        {d.category} · Added {d.addedAt.slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={d.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-md"
                      >
                        Open Drive <ExternalLink className="w-3 h-3" />
                      </a>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(d.id)}
                          title="Remove link"
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Official Print Sign-off Block */}
        <div className="hidden print:grid grid-cols-3 gap-8 pt-12 mt-10 border-t border-slate-300 text-xs text-slate-700">
          <div>
            <div className="border-t border-slate-400 pt-2">Prepared by (Subject Officer)</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-2">Checked by (Administrative Officer)</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-2">Divisional Secretary — Matara</div>
          </div>
        </div>
      </div>
    </div>
  );
};
