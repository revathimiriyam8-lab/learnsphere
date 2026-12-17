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
