import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { hashAnswer } from '../lib/utils';

function sampleQuestions(prefix: string) {
  // 20 simple placeholder questions. Replace with TESDA-aligned items.
  const qs = Array.from({ length: 20 }).map((_, i) => {
    const n = i + 1;
    const options = ['Option A', 'Option B', 'Option C', 'Option D'];
    const correctIndex = i % 4;
    return {
      q_text: `${prefix} Sample Question ${n}: Choose the best answer.`,
      options,
      correct_hash: hashAnswer(options[correctIndex] ?? ''),
    };
  });
  return qs;
}

export default function AdminSeedPage({ embedded = false }: { embedded?: boolean }) {
  const { push } = useToast();
  const [busy, setBusy] = useState(false);

  const seed = async () => {
    setBusy(true);
    try {
      // Curriculum
      await setDoc(
        doc(db, 'curriculum', 'coc_1'),
        {
          title: 'Install and Configure Computer Systems',
          learning_outcomes: [
            {
              lo_id: 'lo1',
              title: 'Assemble Hardware',
              video_id: 'dQw4w9WgXcQ',
              content_text:
                '### Quick Notes\n\n- Identify PC components (CPU, RAM, PSU, storage).\n- Practice proper ESD precautions.\n- Verify POST and BIOS/UEFI settings.\n\n> Replace this sample content with your TESDA CSS NC II-aligned lesson notes.',
              image_url: 'https://i.imgur.com/9Yz6vQp.jpeg',
            },
            {
              lo_id: 'lo2',
              title: 'Install Operating System',
              video_id: 'dQw4w9WgXcQ',
              content_text:
                '### Quick Notes\n\n- Prepare bootable installer media.\n- Partition drives properly.\n- Install chipset/LAN/audio drivers after OS installation.\n\n> Replace this sample content with your TESDA CSS NC II-aligned lesson notes.',
            },
          ],
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'curriculum', 'coc_2'),
        {
          title: 'Set-up Computer Networks',
          learning_outcomes: [
            {
              lo_id: 'lo1',
              title: 'Configure Basic LAN',
              video_id: 'dQw4w9WgXcQ',
              content_text:
                '### Quick Notes\n\n- Understand RJ45 and Ethernet standards.\n- Basic IP addressing and subnet mask.\n- Test connectivity (ping).\n\n> Replace this sample content with your TESDA CSS NC II-aligned lesson notes.',
            },
            {
              lo_id: 'lo2',
              title: 'Troubleshoot Network Issues',
              video_id: 'dQw4w9WgXcQ',
              content_text:
                '### Quick Notes\n\n- Check physical link lights.\n- Verify IP config and gateway.\n- Use basic tools (ipconfig/ifconfig, ping, tracert).\n\n> Replace this sample content with your TESDA CSS NC II-aligned lesson notes.',
            },
          ],
        },
        { merge: true }
      );

      // Quizzes (20 items each)
      await setDoc(
        doc(db, 'quizzes', 'coc1_lo1'),
        { questions: sampleQuestions('COC1 LO1') },
        { merge: true }
      );
      await setDoc(
        doc(db, 'quizzes', 'coc1_lo2'),
        { questions: sampleQuestions('COC1 LO2') },
        { merge: true }
      );
      await setDoc(
        doc(db, 'quizzes', 'coc2_lo1'),
        { questions: sampleQuestions('COC2 LO1') },
        { merge: true }
      );
      await setDoc(
        doc(db, 'quizzes', 'coc2_lo2'),
        { questions: sampleQuestions('COC2 LO2') },
        { merge: true }
      );

      push('Seed complete: curriculum (COC 1-2) and quizzes created.', 'success');
    } catch (err: any) {
      push(err?.message ?? 'Seeding failed. Check Firestore rules / admin email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div className="rounded-2xl bg-white p-6 shadow-xl shadow-slate-200/60 dark:bg-slate-900 dark:shadow-slate-900/40">
          <div className="text-xl font-bold text-slate-800 dark:text-slate-100">Admin Seeder</div>
          <div className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            This tool writes <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">curriculum</code> and <code className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">quizzes</code> sample documents into Firestore.
          </div>

          <div className="mt-4 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            Make sure your Firestore rules allow writes for your admin email(s). We recommend hardcoding admin emails
            in rules to keep a true serverless setup (no Cloud Functions needed).
          </div>

          <button
            disabled={busy}
            onClick={seed}
            className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:shadow-indigo-950/40 dark:hover:bg-indigo-500"
          >
            {busy ? 'Seeding…' : 'Seed sample curriculum + quizzes'}
          </button>

          {embedded ? (
            <div className="mt-4 text-xs text-slate-400 dark:text-slate-500">Tip: Remove this tool after seeding.</div>
          ) : (
            <div className="mt-4 flex items-center justify-between">
              <Link
                to="/dashboard"
                className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                Back to dashboard
              </Link>
              <div className="text-xs text-slate-400 dark:text-slate-500">Remove this page after seeding.</div>
            </div>
          )}
        </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-6">{content}</main>
    </div>
  );
}
