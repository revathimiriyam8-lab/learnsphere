import React, { useEffect, useRef, useState } from 'react';
import { Download, Info, RotateCcw, Shield, Trash2, Upload } from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';
import { WorkspaceBackup } from '../types/learnsphere';

export const SettingsView: React.FC = () => {
  const {
    session,
    currentUser,
    courses,
    quizzes,
    flashcards,
    notes,
    media,
    updateProfile,
    changePassword,
    exportFullBackup,
    restoreFromBackup,
    resetDemoWorkspace,
    deleteAccount,
  } = useLearnSphere();

  const [name, setName] = useState(currentUser?.name || '');
  const [focusArea, setFocusArea] = useState(currentUser?.focusArea || '');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(currentUser?.dailyGoalMinutes || 45);
  const [weeklyQuizGoal, setWeeklyQuizGoal] = useState(currentUser?.weeklyQuizGoal || 3);
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState(currentUser?.sessionTimeoutHours || 24);
  const [profileSaved, setProfileSaved] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwStatus, setPwStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const [backupStatus, setBackupStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    setName(currentUser.name);
    setFocusArea(currentUser.focusArea);
    setDailyGoalMinutes(currentUser.dailyGoalMinutes);
    setWeeklyQuizGoal(currentUser.weeklyQuizGoal);
    setSessionTimeoutHours(currentUser.sessionTimeoutHours || 24);
  }, [currentUser]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaved('');
    if (name.trim().length < 2) {
      setProfileError('Display name must be at least 2 characters.');
      return;
    }
    updateProfile({
      name: name.trim(),
      focusArea: focusArea.trim() || 'Self-Study',
      dailyGoalMinutes: Math.max(10, Math.min(480, dailyGoalMinutes)),
      weeklyQuizGoal: Math.max(1, Math.min(30, weeklyQuizGoal)),
      sessionTimeoutHours,
    });
    setProfileSaved('Profile, goals, and session expiration updated.');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await changePassword(currentPassword, newPassword);
    if (res.ok) {
      setPwStatus({ ok: true, msg: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
    } else {
      setPwStatus({ ok: false, msg: res.error || 'Could not update password.' });
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const backup = await exportFullBackup();
      if (!backup) return;
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `learnsphere-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus({ ok: true, msg: 'Full workspace backup downloaded (.json).' });
    } catch (err) {
      setBackupStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Failed to export backup.',
      });
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackup;
      await restoreFromBackup(parsed);
      setBackupStatus({
        ok: true,
        msg: `Restored backup from ${new Date(parsed.exportedAt).toLocaleDateString()} (${parsed.courses.length} courses).`,
      });
    } catch (err) {
      setBackupStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Failed to restore backup file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const totalMediaKb = Math.round(media.reduce((s, m) => s + m.size, 0) / 1024);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172B24]">Profile, Backup & Settings</h1>
        <p className="text-sm text-[#4D625A]">
          Manage your learning targets, session expiry, export or restore local IndexedDB backups, and review storage boundaries.
        </p>
      </div>

      {/* Profile Settings */}
      <form onSubmit={handleSaveProfile} className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#172B24]">Profile, Learning Goals & Session</h2>
        {profileError && (
          <p className="text-xs font-semibold text-[#A43F21] bg-[#FFF3ED] border border-[#E59C82] p-2.5 rounded-lg">
            {profileError}
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#4D625A] mb-1">Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4D625A] mb-1">Focus Area</label>
            <input
              type="text"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4D625A] mb-1">Daily Study Goal (min)</label>
            <input
              type="number"
              min={10}
              max={480}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4D625A] mb-1">Weekly Quiz Goal</label>
            <input
              type="number"
              min={1}
              max={30}
              value={weeklyQuizGoal}
              onChange={(e) => setWeeklyQuizGoal(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4D625A] mb-1">Local Session Timeout</label>
            <select
              value={sessionTimeoutHours}
              onChange={(e) => setSessionTimeoutHours(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm"
            >
              <option value={8}>8 hours</option>
              <option value={24}>24 hours</option>
              <option value={168}>7 days</option>
            </select>
          </div>
          <div className="flex flex-col justify-end">
            <p className="text-xs text-[#4D625A]">
              Current session expires:{' '}
              <span className="font-mono text-[#172B24] tabular-nums">
                {session?.expiresAt ? new Date(session.expiresAt).toLocaleString() : '—'}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[#237A5D] font-medium">{profileSaved}</span>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#237A5D] text-white text-xs font-semibold cursor-pointer"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Data Backup & Restoration */}
      <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172B24]">Data Backup & Restoration</h2>
          <p className="text-xs text-[#4D625A] mt-0.5">
            Export all courses, media attachments, quizzes, flashcards, notes, and analytics into a single
            portable JSON archive.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-xl bg-[#FBF7F0] border border-[#E5DDD0] text-center">
          <div>
            <p className="font-mono text-lg font-bold text-[#172B24] tabular-nums">{courses.length}</p>
            <p className="text-xs text-[#4D625A]">Courses</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-[#172B24] tabular-nums">{quizzes.length}</p>
            <p className="text-xs text-[#4D625A]">Quizzes</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-[#172B24] tabular-nums">{flashcards.length}</p>
            <p className="text-xs text-[#4D625A]">Flashcards</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-[#172B24] tabular-nums">{notes.length}</p>
            <p className="text-xs text-[#4D625A]">Notes</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-[#172B24] tabular-nums">{totalMediaKb} KB</p>
            <p className="text-xs text-[#4D625A]">Local Media</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#237A5D] hover:bg-[#1B614A] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Full Backup (.json)
          </button>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] hover:bg-[#F5EFE4] text-xs font-semibold text-[#172B24] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore From Backup
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#F5CBB9] bg-[#FFF3ED] text-xs font-semibold text-[#A43F21] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restore Starter Curriculum
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetDemoWorkspace();
                  setConfirmReset(false);
                  setBackupStatus({ ok: true, msg: 'Starter curriculum and sample data restored.' });
                }}
                className="px-3 py-2 rounded-lg bg-[#C8522E] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-2 text-xs text-[#4D625A] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {backupStatus && (
          <p
            className={`text-xs font-medium border p-3 rounded-lg ${
              backupStatus.ok
                ? 'text-[#1B614A] bg-[#EEF9F4] border-[#C6E8D9]'
                : 'text-[#A43F21] bg-[#FFF3ED] border-[#E59C82]'
            }`}
          >
            {backupStatus.msg}
          </p>
        )}
      </section>

      {/* Password & Local Auth Info */}
      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handlePasswordChange} className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#237A5D]" />
            <h2 className="font-display text-base font-bold text-[#172B24]">Update Local Password</h2>
          </div>
          {!currentUser?.isDemo && (
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
            />
          )}
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full px-3 py-2 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-xs"
          />
          {pwStatus && (
            <p className={`text-xs ${pwStatus.ok ? 'text-[#237A5D]' : 'text-[#A43F21]'}`}>{pwStatus.msg}</p>
          )}
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#172B24] text-white text-xs font-semibold cursor-pointer"
          >
            Update Password
          </button>
        </form>

        <div className="bg-[#EEF9F4] border border-[#C6E8D9] rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Info className="w-4 h-4 text-[#237A5D]" />
              <h2 className="font-display text-base font-bold text-[#172B24]">Local Account Limitations</h2>
            </div>
            <p className="text-xs text-[#2B4038] leading-relaxed">
              This profile is stored exclusively in this browser’s LocalStorage and IndexedDB. Clearing browser
              site data removes all local records unless you export a backup file first.
            </p>
          </div>

          <div className="pt-3 border-t border-[#C6E8D9]">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A43F21] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Local Account & Workspace Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={deleteAccount}
                  className="px-3 py-1.5 rounded-lg bg-[#C8522E] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Permanent Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1.5 text-xs text-[#4D625A] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
