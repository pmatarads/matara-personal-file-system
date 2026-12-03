import {
  EducationQualificationItem,
  FamilyMemberItem,
  HrAlertItem,
  PreviousPostItem,
  PreviousWorkplaceItem,
  RoleType,
  STAFF_REGISTER_HEADERS,
  StaffColumnKey,
  StaffRecord,
  TrilingualLang,
  UserAccount,
} from '../types/staff';

export function createEmptyStaffRecord(): StaffRecord {
  const rec = {} as StaffRecord;
  for (const h of STAFF_REGISTER_HEADERS) {
    rec[h] = '';
  }
  rec.EMPLOYMENT_STATUS = 'ස්ථිර (Permanent)';
  rec.EMPLOYMENT_STATUS_ENGLISH = 'Permanent';
  rec.EMPLOYMENT_STATUS_TAMIL = 'நிரந்தரமான';
  rec.PREVIOUS_PUBLIC_SERVICE_POSTS_JSON = '[]';
  rec.EDUCATION_QUALIFICATIONS_JSON = '[]';
  rec.PREVIOUS_WORKPLACES_JSON = '[]';
  rec.FAMILY_INFORMATION_JSON = '[]';
  return rec;
}

export function normalizeNic(nic: string): string {
  return String(nic || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function isValidNic(nic: string): boolean {
  const clean = normalizeNic(nic);
  return /^(\d{9}[VX]|\d{12})$/.test(clean);
}

export function safeParseJsonArray<T extends Record<string, unknown>>(
  raw: string | undefined | null
): { items: T[]; parseError: boolean } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { items: [], parseError: false };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return {
        items: parsed.map((item, idx) => ({
          id: String((item && item.id) || `row-${idx + 1}`),
          ...(typeof item === 'object' && item !== null ? item : { value: String(item) }),
        })) as T[],
        parseError: false,
      };
    }
    if (typeof parsed === 'object' && parsed !== null) {
      return {
        items: [{ id: 'row-1', ...parsed }] as T[],
        parseError: false,
      };
    }
    return { items: [], parseError: true };
  } catch {
    return { items: [], parseError: true };
  }
}

export function parsePreviousPosts(raw: string): PreviousPostItem[] {
  const { items } = safeParseJsonArray<Record<string, unknown>>(raw);
  return items.map((item, idx) => ({
    ...item,
    id: String(item.id || `post-${idx + 1}`),
    post: String(item.post || item.designation || item.title || ''),
    department: String(item.department || item.ministry || item.office || ''),
    grade: String(item.grade || ''),
    fromDate: String(item.fromDate || item.from || item.startDate || ''),
    toDate: String(item.toDate || item.to || item.endDate || ''),
    remarks: String(item.remarks || item.note || ''),
  }));
}

export function parseEducation(raw: string): EducationQualificationItem[] {
  const { items } = safeParseJsonArray<Record<string, unknown>>(raw);
  return items.map((item, idx) => ({
    ...item,
    id: String(item.id || `edu-${idx + 1}`),
    qualification: String(item.qualification || item.degree || item.exam || item.title || ''),
    institution: String(item.institution || item.university || item.school || ''),
    year: String(item.year || item.completedYear || ''),
    gradeOrResult: String(item.gradeOrResult || item.result || item.grade || ''),
    stream: String(item.stream || item.subject || ''),
  }));
}

export function parseWorkplaces(raw: string): PreviousWorkplaceItem[] {
  const { items } = safeParseJsonArray<Record<string, unknown>>(raw);
  return items.map((item, idx) => ({
    ...item,
    id: String(item.id || `wp-${idx + 1}`),
    workplace: String(item.workplace || item.office || item.station || ''),
    designation: String(item.designation || item.post || ''),
    fromDate: String(item.fromDate || item.from || ''),
    toDate: String(item.toDate || item.to || ''),
    duration: String(item.duration || ''),
  }));
}

export function parseFamily(raw: string): FamilyMemberItem[] {
  const { items } = safeParseJsonArray<Record<string, unknown>>(raw);
  return items.map((item, idx) => ({
    ...item,
    id: String(item.id || `fam-${idx + 1}`),
    name: String(item.name || item.memberName || ''),
    relationship: String(item.relationship || item.relation || ''),
    nicOrDob: String(item.nicOrDob || item.nic || item.dob || ''),
    occupation: String(item.occupation || item.job || ''),
    contactNo: String(item.contactNo || item.phone || ''),
    dependent: String(item.dependent || ''),
  }));
}

/**
 * Parses Google Sheets / Excel TSV clipboard text safely, preserving quoted newlines
 * and dynamically matching headers (even if trailing duplicate headers exist).
 */
export function parseTsvMatrix(tsv: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const normalized = tsv.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"' && currentCell === '') {
        inQuotes = true;
      } else if (ch === '\t') {
        currentRow.push(currentCell);
        currentCell = '';
      } else if (ch === '\n') {
        currentRow.push(currentCell);
        if (currentRow.some((c) => c.trim() !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  if (currentCell !== '' || currentRow.length > 0) {
    currentRow.push(currentCell);
    if (currentRow.some((c) => c.trim() !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

const HEADER_LOOKUP = new Map<string, StaffColumnKey>(
  STAFF_REGISTER_HEADERS.map((h) => [h.trim().toUpperCase(), h])
);

export function parseTsvToStaffRecords(tsv: string): {
  records: StaffRecord[];
  hasHeaderRow: boolean;
  matchedColumns: number;
  warnings: string[];
} {
  const matrix = parseTsvMatrix(tsv);
  if (matrix.length === 0) {
    return { records: [], hasHeaderRow: false, matchedColumns: 0, warnings: ['No rows detected.'] };
  }

  const firstRowNormalized = matrix[0].map((c) => c.trim());
  const firstRowResolved = firstRowNormalized.map(
    (c) => HEADER_LOOKUP.get(c.toUpperCase()) ?? (STAFF_REGISTER_HEADERS.includes(c as StaffColumnKey) ? (c as StaffColumnKey) : null)
  );
  const headerMatches = firstRowResolved.filter(Boolean).length;
  const hasHeaderRow = headerMatches >= 2;

  const warnings: string[] = [];
  const records: StaffRecord[] = [];

  if (hasHeaderRow) {
    if (firstRowNormalized.length > STAFF_REGISTER_HEADERS.length) {
      warnings.push(
        `Detected ${firstRowNormalized.length} columns (including duplicate trailing headers). Merged non-empty values safely without altering schema.`
      );
    }

    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      const rec = createEmptyStaffRecord();
      for (let c = 0; c < row.length; c++) {
        const key = firstRowResolved[c];
        if (!key) continue;
        const val = String(row[c] ?? '').trim();
        if (val !== '' || rec[key] === '') {
          rec[key] = val;
        }
      }
      if (rec.NIC_NO) {
        rec.NIC_NO = normalizeNic(rec.NIC_NO);
      }
      if (rec.STAFF_ID || rec.NIC_NO || rec.FULL_NAME || rec.FULL_NAME_ENGLISH) {
        records.push(rec);
      }
    }

    if (records.length > 0 && records.every((r) => !r.NIC_NO)) {
      warnings.push('NIC_NO column appears empty in the pasted rows — rows will be matched by STAFF_ID instead.');
    }

    return { records, hasHeaderRow: true, matchedColumns: headerMatches, warnings };
  }

  // Positional fallback in exact 45-column STAFF_REGISTER_HEADERS order
  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    const rec = createEmptyStaffRecord();
    for (let c = 0; c < Math.min(row.length, STAFF_REGISTER_HEADERS.length); c++) {
      const key = STAFF_REGISTER_HEADERS[c];
      rec[key] = String(row[c] ?? '').trim();
    }
    // If trailing duplicate columns exist (cols 45+), merge non-empty values cleanly
    if (row.length > STAFF_REGISTER_HEADERS.length) {
      const trailingStart = 29; // LAST_INCREMENT_DATE index
      for (let c = STAFF_REGISTER_HEADERS.length; c < row.length; c++) {
        const offset = c - STAFF_REGISTER_HEADERS.length;
        const targetIdx = trailingStart + offset;
        if (targetIdx < STAFF_REGISTER_HEADERS.length) {
          const targetKey = STAFF_REGISTER_HEADERS[targetIdx];
          const val = String(row[c] ?? '').trim();
          if (val !== '' && rec[targetKey] === '') {
            rec[targetKey] = val;
          }
        }
      }
    }
    if (rec.NIC_NO) {
      rec.NIC_NO = normalizeNic(rec.NIC_NO);
    }
    if (rec.STAFF_ID || rec.NIC_NO || rec.FULL_NAME || rec.FULL_NAME_ENGLISH) {
      records.push(rec);
    }
  }

  if (records.length > 0 && records.every((r) => !r.NIC_NO)) {
    warnings.push(
      'No header row detected and NIC_NO column (col 9) is empty. If your paste starts from another column, include Row 1 headers when copying.'
    );
  }

  return {
    records,
    hasHeaderRow: false,
    matchedColumns: Math.min(matrix[0].length, STAFF_REGISTER_HEADERS.length),
    warnings,
  };
}

function escapeTsvCell(val: string): string {
  const s = String(val ?? '');
  if (s.includes('\t') || s.includes('\n') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportStaffToTsv(records: StaffRecord[], includeHeader = true): string {
  const lines: string[] = [];
  if (includeHeader) {
    lines.push(STAFF_REGISTER_HEADERS.map((h) => escapeTsvCell(h)).join('\t'));
  }
  for (const rec of records) {
    lines.push(STAFF_REGISTER_HEADERS.map((h) => escapeTsvCell(rec[h] || '')).join('\t'));
  }
  return lines.join('\n');
}

export function getLocalizedField(
  staff: StaffRecord,
  lang: TrilingualLang,
  field: 'FULL_NAME' | 'ADDRESS' | 'DIVISION' | 'EMPLOYMENT_STATUS' | 'EXAM' | 'REMARKS'
): string {
  if (field === 'EXAM') {
    if (lang === 'ta') return staff.EXAM_TAMIL || staff['සමත් වූ කඩඉම් විභාගය'] || staff.EXAM_ENGLISH || '';
    if (lang === 'en') return staff.EXAM_ENGLISH || staff['සමත් වූ කඩඉම් විභාගය'] || staff.EXAM_TAMIL || '';
    return staff['සමත් වූ කඩඉම් විභාගය'] || staff.EXAM_ENGLISH || staff.EXAM_TAMIL || '';
  }

  const tamilKey = `${field}_TAMIL` as StaffColumnKey;
  const englishKey = `${field}_ENGLISH` as StaffColumnKey;
  const sinhalaKey = field as StaffColumnKey;

  if (lang === 'ta') return staff[tamilKey] || staff[sinhalaKey] || staff[englishKey] || '';
  if (lang === 'en') return staff[englishKey] || staff[sinhalaKey] || staff[tamilKey] || '';
  return staff[sinhalaKey] || staff[englishKey] || staff[tamilKey] || '';
}

export function parseDateSafe(dateStr: string | undefined): Date | null {
  const clean = String(dateStr || '').trim();
  if (!clean) return null;
  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const d = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(clean);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeHrAlerts(records: StaffRecord[], referenceDate = new Date()): HrAlertItem[] {
  const alerts: HrAlertItem[] = [];
  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const msPerDay = 86400000;

  for (const s of records) {
    const name = s.FULL_NAME_ENGLISH || s.FULL_NAME || s.NIC_NO;

    // 1. Annual Increment Radar (LAST_INCREMENT_DATE + 1 year)
    const lastInc = parseDateSafe(s.LAST_INCREMENT_DATE);
    if (lastInc) {
      const nextInc = new Date(lastInc.getFullYear() + 1, lastInc.getMonth(), lastInc.getDate());
      const daysDelta = Math.round((nextInc.getTime() - today.getTime()) / msPerDay);
      if (daysDelta < 0) {
        alerts.push({
          id: `inc-${s.NIC_NO}`,
          staffId: s.STAFF_ID,
          nicNo: s.NIC_NO,
          fullName: name,
          designation: s.DESIGNATION,
          category: 'increment',
          severity: 'overdue',
          title: 'Annual Increment Overdue',
          dueDate: formatDateIso(nextInc),
          daysDelta,
          detail: `Last increment ${s.LAST_INCREMENT_DATE} · Overdue by ${Math.abs(daysDelta)} days`,
        });
      } else if (daysDelta <= 45) {
        alerts.push({
          id: `inc-${s.NIC_NO}`,
          staffId: s.STAFF_ID,
          nicNo: s.NIC_NO,
          fullName: name,
          designation: s.DESIGNATION,
          category: 'increment',
          severity: 'upcoming',
          title: 'Annual Increment Due Soon',
          dueDate: formatDateIso(nextInc),
          daysDelta,
          detail: `Last increment ${s.LAST_INCREMENT_DATE} · Due in ${daysDelta} days`,
        });
      }
    }

    // 2. Statutory Retirement Countdown (DOB + 60 years)
    const dob = parseDateSafe(s.DATE_OF_BIRTH);
    if (dob) {
      const retireDate = new Date(dob.getFullYear() + 60, dob.getMonth(), dob.getDate());
      const daysDelta = Math.round((retireDate.getTime() - today.getTime()) / msPerDay);
      if (daysDelta <= 365 && daysDelta >= -30) {
        alerts.push({
          id: `ret-${s.NIC_NO}`,
          staffId: s.STAFF_ID,
          nicNo: s.NIC_NO,
          fullName: name,
          designation: s.DESIGNATION,
          category: 'retirement',
          severity: daysDelta <= 90 ? 'overdue' : 'upcoming',
          title: daysDelta < 0 ? 'Retirement Date Reached' : 'Upcoming Retirement (Age 60)',
          dueDate: formatDateIso(retireDate),
          daysDelta,
          detail:
            daysDelta < 0
              ? `Reached 60 yrs on ${formatDateIso(retireDate)}`
              : `${daysDelta} days remaining until retirement`,
        });
      }
    }

    // 3. Probation End Without Confirmation
    const probTo = parseDateSafe(s.PROBATION_TO);
    if (probTo && !s.POST_CONFIRMATION_DATE.trim()) {
      const daysDelta = Math.round((probTo.getTime() - today.getTime()) / msPerDay);
      if (daysDelta <= 60) {
        alerts.push({
          id: `prob-${s.NIC_NO}`,
          staffId: s.STAFF_ID,
          nicNo: s.NIC_NO,
          fullName: name,
          designation: s.DESIGNATION,
          category: 'probation',
          severity: daysDelta < 0 ? 'overdue' : 'upcoming',
          title: 'Post Confirmation Pending',
          dueDate: formatDateIso(probTo),
          daysDelta,
          detail:
            daysDelta < 0
              ? `Probation ended ${formatDateIso(probTo)} — confirmation date missing`
              : `Probation ends in ${daysDelta} days`,
        });
      }
    }

    // 4. Second Language Compliance (5 years from Appointment)
    const appDate = parseDateSafe(s.APPOINTMENT_DATE);
    if (appDate && !s.SECOND_LANGUAGE_DATE.trim()) {
      const langDue = new Date(appDate.getFullYear() + 5, appDate.getMonth(), appDate.getDate());
      const daysDelta = Math.round((langDue.getTime() - today.getTime()) / msPerDay);
      if (daysDelta <= 180) {
        alerts.push({
          id: `lang-${s.NIC_NO}`,
          staffId: s.STAFF_ID,
          nicNo: s.NIC_NO,
          fullName: name,
          designation: s.DESIGNATION,
          category: 'second_language',
          severity: daysDelta < 0 ? 'overdue' : 'info',
          title: 'Second Language Requirement Pending',
          dueDate: formatDateIso(langDue),
          daysDelta,
          detail: 'Second language pass date not recorded',
        });
      }
    }
  }

  return alerts.sort((a, b) => a.daysDelta - b.daysDelta);
}

export function hasRole(user: UserAccount | null | undefined, role: RoleType): boolean {
  return Boolean(user?.roles?.includes(role));
}

export function isStaffUnderSubjectScope(user: UserAccount, staff: StaffRecord): boolean {
  if (!hasRole(user, 'SUBJECT_OFFICER')) return false;
  const assigned = user.assignedDesignations || [];
  if (assigned.includes('*')) return true;
  const staffDesig = staff.DESIGNATION.trim().toLowerCase();
  return assigned.some((d) => d.trim().toLowerCase() === staffDesig);
}

export function canEditStaffRecord(user: UserAccount | null | undefined, staff: StaffRecord): boolean {
  if (!user) return false;
  if (hasRole(user, 'SUPER_ADMIN') || hasRole(user, 'SYSTEM_ADMIN')) return true;
  return isStaffUnderSubjectScope(user, staff);
}

export function canViewStaffDirectory(user: UserAccount | null | undefined): boolean {
  if (!user) return false;
  return (
    hasRole(user, 'SUPER_ADMIN') ||
    hasRole(user, 'SYSTEM_ADMIN') ||
    hasRole(user, 'ADMIN_VIEWER') ||
    hasRole(user, 'SUBJECT_OFFICER')
  );
}

export function canPrintAllStaff(user: UserAccount | null | undefined): boolean {
  if (!user) return false;
  return (
    hasRole(user, 'SUPER_ADMIN') ||
    hasRole(user, 'SYSTEM_ADMIN') ||
    hasRole(user, 'ADMIN_VIEWER') ||
    hasRole(user, 'SUBJECT_OFFICER')
  );
}

export function formatRoleLabel(role: RoleType): Record<TrilingualLang, string> {
  switch (role) {
    case 'SUPER_ADMIN':
      return { si: 'සුපිරි පරිපාලක', ta: 'சூப்பர் நிர்வாகி', en: 'Super Admin' };
    case 'SYSTEM_ADMIN':
      return { si: 'පද්ධති පරිපාලක', ta: 'கணினி நிர்வாகி', en: 'System Admin' };
    case 'ADMIN_VIEWER':
      return { si: 'පරිපාලන නිලධාරී', ta: 'நிர்வாக அதிகாரி', en: 'Administrative Officer' };
    case 'SUBJECT_OFFICER':
      return { si: 'විෂය නිලධාරී', ta: 'விடய உத்தியோகத்தர்', en: 'Subject Officer' };
    case 'OFFICER':
    default:
      return { si: 'කාර්යාල නිලධාරී', ta: 'அலுவலக உத்தியோகத்தர்', en: 'Office Officer' };
  }
}

export function formatWhatsAppLink(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `https://wa.me/94${digits.slice(1)}`;
  if (digits.startsWith('94')) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}`;
}
