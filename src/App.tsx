/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AppShell, WorkspaceTab } from './components/AppShell';
import { LearnSphereProvider, useLearnSphere } from './context/LearnSphereContext';
import { AnalyticsView } from './pages/AnalyticsView';
import { AssessmentsView } from './pages/AssessmentsView';
import { AuthPage } from './pages/AuthPage';
import { CoursesView } from './pages/CoursesView';
import { DashboardHome } from './pages/DashboardHome';
import { LandingPage } from './pages/LandingPage';
import { SettingsView } from './pages/SettingsView';
import { StudyToolsView } from './pages/StudyToolsView';

const PROTECTED_HASHES: Record<string, WorkspaceTab> = {
  '#dashboard': 'dashboard',
  '#courses': 'courses',
  '#assessments': 'assessments',
  '#tools': 'tools',
  '#analytics': 'analytics',
  '#settings': 'settings',
};

const LANDING_HASHES = new Set(['', '#top', '#courses', '#demos', '#features', '#faq']);

function LearnSphereRouter() {
  const { session, loading, dataLoading, sessionExpiredNotice, clearSessionExpiredNotice, loginDemo } =
    useLearnSphere();

  const [publicView, setPublicView] = useState<'landing' | 'login' | 'register'>('landing');
  const [redirectNotice, setRedirectNotice] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');

  const [deepCourseId, setDeepCourseId] = useState<string | null>(null);
  const [deepLessonId, setDeepLessonId] = useState<string | null>(null);
  const [deepQuizId, setDeepQuizId] = useState<string | null>(null);

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;

      if (session) {
        setRedirectNotice('');
        // Authenticated users attempting to visit login/register/root are redirected to dashboard
        const targetTab = PROTECTED_HASHES[hash];
        if (targetTab) {
          setActiveTab(targetTab);
        } else if (hash === '#login' || hash === '#register' || LANDING_HASHES.has(hash)) {
          setActiveTab('dashboard');
          window.location.hash = '#dashboard';
        }
        return;
      }

      // Unauthenticated route enforcement
      if (hash === '#login') {
        setPublicView('login');
      } else if (hash === '#register') {
        setPublicView('register');
      } else if (PROTECTED_HASHES[hash]) {
        setRedirectNotice('Please sign in or enter the local demo session to access the learning dashboard.');
        setPublicView('login');
        window.location.hash = '#login';
      } else if (sessionExpiredNotice) {
        setPublicView('login');
        window.location.hash = '#login';
      } else {
        setPublicView('landing');
      }
    };

    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [session, sessionExpiredNotice]);

  const navigateTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    window.location.hash = `#${tab}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF7F0] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-bold text-[#172B24]">LearnSphere</p>
          <p className="text-xs text-[#4D625A]">Loading local learning workspace...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    if (publicView === 'login' || publicView === 'register') {
      return (
        <AuthPage
          initialMode={publicView}
          redirectNotice={sessionExpiredNotice || redirectNotice}
          onBackLanding={() => {
            clearSessionExpiredNotice();
            setRedirectNotice('');
            setPublicView('landing');
            window.location.hash = '';
          }}
        />
      );
    }

    return (
      <LandingPage
        onNavigateAuth={(mode) => {
          clearSessionExpiredNotice();
          setRedirectNotice('');
          setPublicView(mode);
          window.location.hash = `#${mode}`;
        }}
        onLaunchDemo={async () => {
          clearSessionExpiredNotice();
          await loginDemo();
          navigateTab('dashboard');
        }}
      />
    );
  }

  return (
    <AppShell activeTab={activeTab} onSelectTab={navigateTab}>
      {dataLoading ? (
        <div className="py-16 text-center text-sm text-[#4D625A]">
          Synchronizing local IndexedDB curriculum...
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <DashboardHome
              onOpenCourse={(courseId, lessonId) => {
                setDeepCourseId(courseId);
                setDeepLessonId(lessonId || null);
                navigateTab('courses');
              }}
              onNavigateTab={navigateTab}
            />
          )}
          {activeTab === 'courses' && (
            <CoursesView
              initialCourseId={deepCourseId}
              initialLessonId={deepLessonId}
              onClearInitialSelection={() => {
                setDeepCourseId(null);
                setDeepLessonId(null);
              }}
              onStartCourseQuiz={(quizId) => {
                setDeepQuizId(quizId);
                navigateTab('assessments');
              }}
            />
          )}
          {activeTab === 'assessments' && (
            <AssessmentsView
              initialQuizId={deepQuizId}
              onClearInitialQuiz={() => setDeepQuizId(null)}
            />
          )}
          {activeTab === 'tools' && <StudyToolsView />}
          {activeTab === 'analytics' && <AnalyticsView />}
          {activeTab === 'settings' && <SettingsView />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <LearnSphereProvider>
      <LearnSphereRouter />
    </LearnSphereProvider>
  );
}
