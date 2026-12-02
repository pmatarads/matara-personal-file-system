import React, { useState } from 'react';
import { Check, Cloud, Copy, Lightbulb, Link2 } from 'lucide-react';
import { GAS_SCRIPT_SOURCE } from '../data/gasScriptSource';
import {
  getConfiguredGasUrl,
  isValidGasUrl,
  setConfiguredGasUrl,
} from '../services/apiClient';
import { AuthSession } from '../types/staff';

interface DeploymentAndIdeasViewProps {
  session: AuthSession;
  onReconnect: () => Promise<void>;
}

export const DeploymentAndIdeasView: React.FC<DeploymentAndIdeasViewProps> = ({
  session,
  onReconnect,
}) => {
  const [gasUrl, setGasUrl] = useState(getConfiguredGasUrl());
  const [copiedCode, setCopiedCode] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(GAS_SCRIPT_SOURCE);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const trimmed = gasUrl.trim();
    if (trimmed && !isValidGasUrl(trimmed)) {
      setStatusMsg('Please enter a valid https://script.google.com/macros/s/.../exec URL.');
      return;
    }
    setConfiguredGasUrl(trimmed);
    await onReconnect();
    setStatusMsg(trimmed ? 'Connected to live Google Apps Script.' : 'Switched to Browser Sandbox Mode.');
  };

  const smartIdeas = [
    {
      title: '01. QR Digital Staff ID & Instant Verification',
      si: 'සෑම නිලධාරියෙකුගේම Personal File Dossier මුද්‍රණයේ QR කේතයක් ඇතුළත් කිරීමෙන් ස්ථාන මාරු හෝ විශ්‍රාම ලිපිගොනු පරීක්ෂාවේදී නිවැරදිභාවය ක්ෂණිකව තහවුරු කළ හැක.',
    },
    {
      title: '02. Increment & Retirement Radar (වැටුප් වර්ධක හා විශ්‍රාම ඇඟවීම්)',
      si: 'LAST_INCREMENT_DATE සහ DATE_OF_BIRTH ඇසුරෙන් මාස 12 සම්පූර්ණ වන වැටුප් වර්ධක, වයස අවුරුදු 60 විශ්‍රාම දින, සහ පරිවාස කාල අවසන් වීම් ස්වයංක්‍රීයව Alert Dashboard එකේ පෙන්වයි.',
    },
    {
      title: '03. Google Drive Scanned File Links',
      si: 'පුද්ගලික ලිපිගොනුවේ ඇති පත්වීම් ලිපි, EB සහතික, සහ උප්පැන්න සහතික PDF Google Drive ෆෝල්ඩරයක තබා එහි Link එක පමණක් Google Sheet එකට සම්බන්ධ කළ හැක.',
    },
    {
      title: '04. Automated WhatsApp Birthday & Increment Reminders',
      si: 'Google Apps Script Time-Driven Trigger එකක් මගින් සෑම සඳුදා උදෑසනකම එම සතියේ වැටුප් වර්ධක හිමි නිලධාරීන්ගේ ලැයිස්තුව ආයතන අංශයට Email හෝ WhatsApp හරහා යැවිය හැක.',
    },
    {
      title: '05. Trilingual Official Circular Reports (සිංහල · தமிழ் · English)',
      si: 'ඔබේ Google Sheet හි ඇති _TAMIL සහ _ENGLISH තීරු භාවිතයෙන් රාජ්‍ය භාෂා ප්‍රතිපත්තියට අනුකූලව භාෂා තුනෙන්ම නිල වාර්තා Print කිරීමේ හැකියාව.',
    },
    {
      title: '06. Zero-Server Cloudflare Pages + Hidden GAS Security',
      si: 'Node server එකක් නොමැතිව Cloudflare Pages මත 100% නොමිලේ Host වන අතර, මුරපද Hash සහ HMAC Session ආරක්ෂාව Google Apps Script හි සැඟවුණු Sheet තුළ ආරක්ෂිතව පවතී.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Cloudflare Pages + Google Apps Script සැකසුම සහ නවීන අදහස්
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Zero-Node serverless architecture connecting Cloudflare Pages directly to your Google Sheet &amp; Apps Script.
        </p>
      </div>

      {/* GAS URL Connector */}
      <form onSubmit={handleSaveConnection} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Link2 className="w-4 h-4 text-teal-900" />
            <span>Live Google Apps Script Web App Connection</span>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Active Mode: {session.mode === 'gas' ? 'Live GAS' : 'Sandbox Preview'}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={gasUrl}
            onChange={(e) => setGasUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-800"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-900 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            Save &amp; Connect
          </button>
        </div>

        {statusMsg && <p className="text-xs text-teal-900 font-medium">{statusMsg}</p>}
      </form>

      {/* Deployment Guide */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Cloud className="w-4 h-4 text-teal-900" />
          <span>Step-by-Step Deployment Guide (Node Server නොමැතිව)</span>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
          <li>
            ඔබේ Google Sheet එකේ <span className="font-mono font-semibold">staff Registar</span> tab එක විවෘත කර <span className="font-semibold">Extensions → Apps Script</span> වෙත යන්න.
          </li>
          <li>
            පහත ඇති <span className="font-mono font-semibold">Code.gs</span> කේතය Copy කර Apps Script editor එකේ Paste කර Save කරන්න.
          </li>
          <li>
            <span className="font-semibold">Deploy → New deployment → Web app</span> තෝරා, <span className="font-semibold">Execute as: Me</span> සහ <span className="font-semibold">Who has access: Anyone</span> ලෙස Deploy කර ලැබෙන <span className="font-mono">/exec</span> URL එක ලබාගන්න.
          </li>
          <li>
            මෙම Project එක GitHub වෙත දමා <span className="font-semibold">Cloudflare Pages</span> හරහා Build command: <span className="font-mono">npm run build</span>, Output directory: <span className="font-mono">dist</span>, සහ Environment Variable: <span className="font-mono">VITE_GAS_WEB_APP_URL</span> ලෙස ඔබේ Web App URL එක ලබාදී Deploy කරන්න.
          </li>
        </ol>

        <div className="pt-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-800">google-apps-script/Code.gs</span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied Code.gs' : 'Copy Code.gs'}
            </button>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto max-h-80 leading-relaxed">
            {GAS_SCRIPT_SOURCE}
          </pre>
        </div>
      </div>

      {/* Modern System Ideas */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Lightbulb className="w-4 h-4 text-amber-700" />
          <span>මාතර ප්‍රාදේශීය ලේකම් කාර්යාලයට ගැලපෙන නව යුගයේ අදහස් · Smart Modernization Ideas</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {smartIdeas.map((idea) => (
            <div key={idea.title} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900">{idea.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{idea.si}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
