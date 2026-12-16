import {
  Course,
  Flashcard,
  GlossaryEntry,
  Quiz,
  QuizAttempt,
  StudyLog,
  StudyNote,
  StudySession,
} from '../types/learnsphere';
import { addDaysIsoDate, getTodayIsoDate } from '../utils/spacedRepetition';
import { putManyRecords } from './storage';

export function createSeedData(userId: string) {
  const today = getTodayIsoDate();
  const nowIso = new Date().toISOString();

  const courses: Course[] = [
    {
      id: `${userId}_course_stats`,
      userId,
      title: 'Statistical Inference & Applied Probability',
      subtitle: 'Distributions, confidence intervals, and Bayesian reasoning',
      description:
        'Build rigorous quantitative intuition from random variables and sampling distributions to hypothesis testing and credible intervals.',
      category: 'Data & Math',
      difficulty: 'Intermediate',
      estimatedHours: 8,
      coverImage: '/src/assets/images/course_data_science_1797395800633.jpg',
      order: 0,
      enrolled: true,
      lastAccessedLessonId: `${userId}_l_stats_2`,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: [
        {
          id: `${userId}_m_stats_1`,
          title: 'Foundations of Random Variables',
          lessons: [
            {
              id: `${userId}_l_stats_1`,
              title: 'Probability Spaces & Conditional Updating',
              durationMinutes: 22,
              completed: true,
              completedAt: nowIso,
              attachmentIds: [],
              contentHtml: `<h2>Why Conditional Probability Drives Inference</h2>
<p>Every statistical model begins with a well-defined sample space and an explicit rule for updating beliefs when new evidence arrives. Conditional probability quantifies how our uncertainty narrows once an event <code>B</code> is observed.</p>
<blockquote><strong>Bayes' Rule:</strong> P(A | B) = [P(B | A) · P(A)] / P(B). Always separate your prior belief P(A) from the likelihood P(B | A) of seeing the data.</blockquote>
<h3>Key Takeaways</h3>
<ul>
  <li><strong>Base-rate neglect</strong> happens when we ignore P(A) and focus only on test sensitivity.</li>
  <li><strong>Independence</strong> holds only when P(A ∩ B) = P(A) · P(B).</li>
  <li>Check normalization: all posterior probabilities across mutually exclusive hypotheses must sum to 1.</li>
</ul>`,
            },
            {
              id: `${userId}_l_stats_2`,
              title: 'The Normal Distribution & Z-Scores',
              durationMinutes: 26,
              completed: false,
              attachmentIds: [],
              contentHtml: `<h2>Standardizing Any Normal Curve</h2>
<p>A normal distribution <code>N(μ, σ²)</code> is fully characterized by its mean <code>μ</code> and standard deviation <code>σ</code>. By converting raw measurements into Z-scores, any normal curve maps onto the standard normal <code>N(0, 1)</code>.</p>
<pre><code>z = (x - μ) / σ</code></pre>
<h3>The Empirical Rule (68–95–99.7)</h3>
<ul>
  <li>Within <strong>±1σ</strong> of the mean lies roughly <strong>68.27%</strong> of observations.</li>
  <li>Within <strong>±2σ</strong> lies roughly <strong>95.45%</strong> of observations.</li>
  <li>Within <strong>±3σ</strong> lies roughly <strong>99.73%</strong> of observations.</li>
</ul>
<p>Try computing the Z-score when a sample observation is 84, the population mean is 72, and σ = 6. That yields <code>z = +2.0</code>, placing the observation in the upper 2.5% tail.</p>`,
            },
          ],
        },
        {
          id: `${userId}_m_stats_2`,
          title: 'Sampling & Confidence Intervals',
          lessons: [
            {
              id: `${userId}_l_stats_3`,
              title: 'Central Limit Theorem in Practice',
              durationMinutes: 24,
              completed: false,
              attachmentIds: [],
              contentHtml: `<h2>Why Averages Converge to Normality</h2>
<p>Even when an underlying population is skewed, the distribution of sample means approaches a normal distribution as sample size <code>n</code> increases (typically <code>n ≥ 30</code>).</p>
<p>The spread of sample means shrinks proportionally to the square root of sample size:</p>
<pre><code>Standard Error (SE) = σ / √n</code></pre>
<p>To cut your margin of error in half, you must quadruple your sample size.</p>`,
            },
          ],
        },
      ],
    },
    {
      id: `${userId}_course_arch`,
      userId,
      title: 'Modular Software & Web Systems',
      subtitle: 'Component boundaries, local-first storage, and clean state architecture',
      description:
        'Design resilient browser applications with clear module contracts, IndexedDB persistence, predictable state transitions, and zero-trust input sanitization.',
      category: 'Software Systems',
      difficulty: 'Intermediate',
      estimatedHours: 10,
      coverImage: '/src/assets/images/course_web_architecture_1797395803970.jpg',
      order: 1,
      enrolled: true,
      lastAccessedLessonId: `${userId}_l_arch_1`,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: [
        {
          id: `${userId}_m_arch_1`,
          title: 'Local-First Data Persistence',
          lessons: [
            {
              id: `${userId}_l_arch_1`,
              title: 'IndexedDB vs. LocalStorage Trade-offs',
              durationMinutes: 20,
              completed: true,
              completedAt: nowIso,
              attachmentIds: [],
              contentHtml: `<h2>Choosing the Right Browser Storage Engine</h2>
<p>Not all browser storage APIs serve the same workload. Combining <code>localStorage</code> for small synchronous preferences with <code>IndexedDB</code> for structured records and binary media blobs unlocks desktop-grade speed offline.</p>
<ul>
  <li><strong>LocalStorage</strong>: Synchronous key-value strings (~5 MB limit). Ideal for session tokens and compact UI settings.</li>
  <li><strong>IndexedDB</strong>: Asynchronous transactional object stores with indexes. Handles hundreds of megabytes, including video and image <code>Blob</code> objects.</li>
</ul>`,
            },
            {
              id: `${userId}_l_arch_2`,
              title: 'Safe Rich-Text Sanitization Boundaries',
              durationMinutes: 25,
              completed: false,
              attachmentIds: [],
              contentHtml: `<h2>Neutralizing XSS Before Rendering</h2>
<p>Whenever an application accepts formatted HTML from an editor or imported package, never trust raw markup. Parse the markup with <code>DOMParser</code> and allowlist only safe structural tags and validated <code>http/https</code> links.</p>
<blockquote>Rule of thumb: Strip all inline event attributes (<code>onclick</code>, <code>onerror</code>) and reject <code>javascript:</code> URI schemes.</blockquote>`,
            },
          ],
        },
      ],
    },
    {
      id: `${userId}_course_cog`,
      userId,
      title: 'Cognitive Science & Memory Mastery',
      subtitle: 'Spaced repetition, retrieval practice, and deep focus habits',
      description:
        'Apply evidence-based learning science—the spacing effect, active recall, and Pomodoro ultradian rhythms—to retain complex material long term.',
      category: 'Cognitive Science',
      difficulty: 'Foundational',
      estimatedHours: 5,
      coverImage: '/src/assets/images/course_cognitive_science_1797395801675.jpg',
      order: 2,
      enrolled: true,
      lastAccessedLessonId: `${userId}_l_cog_1`,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: [
        {
          id: `${userId}_m_cog_1`,
          title: 'Memory Consolidation & Recall',
          lessons: [
            {
              id: `${userId}_l_cog_1`,
              title: 'The Ebbinghaus Forgetting Curve & SM-2',
              durationMinutes: 18,
              completed: true,
              completedAt: nowIso,
              attachmentIds: [],
              contentHtml: `<h2>Fighting Exponential Decay With Timed Retrieval</h2>
<p>Without review, newly learned material decays rapidly within 48 hours. Each active retrieval right before you forget flattens the decay curve and doubles or triples your retention interval.</p>
<h3>How SM-2 Calculates Your Next Review</h3>
<p>The SuperMemo-2 (SM-2) algorithm tracks an <strong>Ease Factor</strong> (starting at 2.5) and adjusts the next interval based on recall quality from <em>Again</em> to <em>Easy</em>.</p>`,
            },
            {
              id: `${userId}_l_cog_2`,
              title: 'Interleaving vs. Blocked Practice',
              durationMinutes: 16,
              completed: false,
              attachmentIds: [],
              contentHtml: `<h2>Why Mixing Problem Types Improves Exam Transfer</h2>
<p>Blocked practice feels fluent in the moment because your brain stays in one groove. Interleaving forces you to identify <em>which</em> strategy fits each problem before solving it—building durable discrimination skills.</p>`,
            },
          ],
        },
      ],
    },
    {
      id: `${userId}_course_calc`,
      userId,
      title: 'Harmonic Motion & Vector Calculus',
      subtitle: 'Derivatives, tangent vectors, and wave superposition',
      description:
        'Visualize derivatives as tangent vectors, understand simple harmonic oscillators, and connect trigonometric waves to Fourier decomposition.',
      category: 'Physics & Logic',
      difficulty: 'Advanced',
      estimatedHours: 9,
      coverImage: '/src/assets/images/course_calculus_physics_1797395804303.jpg',
      order: 3,
      enrolled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      modules: [
        {
          id: `${userId}_m_calc_1`,
          title: 'Oscillations & Tangent Vectors',
          lessons: [
            {
              id: `${userId}_l_calc_1`,
              title: 'Phase, Angular Frequency & Velocity Vectors',
              durationMinutes: 28,
              completed: false,
              attachmentIds: [],
              contentHtml: `<h2>From Uniform Circular Motion to Sine Waves</h2>
<p>Projecting a point moving around the unit circle onto the vertical axis produces <code>y(t) = A sin(ωt + φ)</code>. Its instantaneous velocity vector is tangent to the trajectory and reaches maximum magnitude at equilibrium.</p>
<pre><code>v(t) = dy/dt = A·ω·cos(ωt + φ)</code></pre>`,
            },
          ],
        },
      ],
    },
  ];

  const quizzes: Quiz[] = [
    {
      id: `${userId}_quiz_stats_1`,
      userId,
      courseId: courses[0].id,
      title: 'Probability & Normal Distribution Check',
      description: 'Tests conditional probability, Z-scores, and Central Limit Theorem intuition.',
      topic: 'Data & Math',
      timeLimitMinutes: 10,
      passingScore: 70,
      createdAt: nowIso,
      questions: [
        {
          id: 'q1',
          type: 'mcq',
          prompt: 'If a normal distribution has mean μ = 50 and standard deviation σ = 5, what is the Z-score of x = 60?',
          options: ['+1.0', '+2.0', '+2.5', '-2.0'],
          correctAnswer: '+2.0',
          explanation: 'Z = (x - μ) / σ = (60 - 50) / 5 = +2.0 standard deviations above the mean.',
          points: 2,
        },
        {
          id: 'q2',
          type: 'true_false',
          prompt: 'True or False: Doubling the sample size cuts the Standard Error of the mean exactly in half.',
          options: ['True', 'False'],
          correctAnswer: 'False',
          explanation: 'Standard Error is σ / √n, so you must quadruple (4×) the sample size to cut Standard Error in half.',
          points: 2,
        },
        {
          id: 'q3',
          type: 'fill_blank',
          prompt: 'According to the 68–95–99.7 rule, approximately what percentage of observations fall within ±1 standard deviation of a normal mean? (Enter number only)',
          correctAnswer: '68',
          acceptedAnswers: ['68', '68%', '68.27', '68.3'],
          explanation: 'Roughly 68% (68.27%) of observations lie within ±1σ of the mean in a normal distribution.',
          points: 2,
        },
        {
          id: 'q4',
          type: 'short_answer',
          prompt: 'In 1–2 sentences, explain why base-rate neglect causes false positives to be misinterpreted in rare-disease screening.',
          correctAnswer: 'Even with high test sensitivity, when the prior prevalence P(A) is very low, the large healthy population generates more false positives than true positives unless Bayes’ rule accounts for the prior.',
          rubric: 'Award 2 pts if mentions low prior prevalence/base rate and false positives outnumbering true positives; 1 pt for partial mention of Bayes rule.',
          explanation: 'Bayes’ rule weights the test accuracy by the prior prevalence P(A). Low prevalence keeps posterior probability lower than intuition expects.',
          points: 2,
        },
      ],
    },
    {
      id: `${userId}_quiz_cog_1`,
      userId,
      courseId: courses[2].id,
      title: 'Memory & Retrieval Science Assessment',
      description: 'Assess your grasp of SM-2 intervals and interleaving.',
      topic: 'Cognitive Science',
      timeLimitMinutes: 8,
      passingScore: 70,
      createdAt: nowIso,
      questions: [
        {
          id: 'qc1',
          type: 'mcq',
          prompt: 'Which practice strategy builds stronger long-term problem discrimination for exams?',
          options: [
            'Re-reading highlighted notes five times',
            'Blocked practice of one formula for an hour',
            'Interleaving mixed problem types with active recall',
            'Cramming the night before without breaks',
          ],
          correctAnswer: 'Interleaving mixed problem types with active recall',
          explanation: 'Interleaving requires selecting the right strategy per problem, strengthening retrieval pathways.',
          points: 2,
        },
        {
          id: 'qc2',
          type: 'true_false',
          prompt: 'True or False: Rating a flashcard "Again" in SM-2 resets the repetition counter so the card appears sooner.',
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: 'When recall fails (quality < 3), SM-2 resets repetitions to 0 and schedules an immediate re-review.',
          points: 2,
        },
      ],
    },
  ];

  const quizAttempts: QuizAttempt[] = [
    {
      id: `${userId}_attempt_1`,
      userId,
      quizId: quizzes[1].id,
      quizTitle: quizzes[1].title,
      courseId: courses[2].id,
      topic: 'Cognitive Science',
      startedAt: addDaysIsoDate(today, -3) + 'T10:00:00.000Z',
      submittedAt: addDaysIsoDate(today, -3) + 'T10:04:12.000Z',
      durationSeconds: 252,
      answers: [
        {
          questionId: 'qc1',
          userAnswer: 'Interleaving mixed problem types with active recall',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          evaluated: true,
        },
        {
          questionId: 'qc2',
          userAnswer: 'True',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          evaluated: true,
        },
      ],
      objectiveScore: 4,
      objectiveMax: 4,
      totalScore: 4,
      maxScore: 4,
      percentage: 100,
      passed: true,
      needsManualReview: false,
    },
    {
      id: `${userId}_attempt_2`,
      userId,
      quizId: quizzes[0].id,
      quizTitle: quizzes[0].title,
      courseId: courses[0].id,
      topic: 'Data & Math',
      startedAt: addDaysIsoDate(today, -1) + 'T15:00:00.000Z',
      submittedAt: addDaysIsoDate(today, -1) + 'T15:06:30.000Z',
      durationSeconds: 390,
      answers: [
        {
          questionId: 'q1',
          userAnswer: '+2.0',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          evaluated: true,
        },
        {
          questionId: 'q2',
          userAnswer: 'False',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          evaluated: true,
        },
        {
          questionId: 'q3',
          userAnswer: '68',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          evaluated: true,
        },
        {
          questionId: 'q4',
          userAnswer: 'Because low disease prevalence means false positives outnumber true positives unless Bayes rule weights by the prior.',
          isCorrect: true,
          pointsEarned: 2,
          maxPoints: 2,
          manualFeedback: 'Clear explanation of prior prevalence weighting.',
          evaluated: true,
        },
      ],
      objectiveScore: 6,
      objectiveMax: 6,
      totalScore: 8,
      maxScore: 8,
      percentage: 100,
      passed: true,
      needsManualReview: false,
    },
  ];

  const flashcards: Flashcard[] = [
    {
      id: `${userId}_fc_1`,
      userId,
      deckName: 'Statistical Inference',
      courseId: courses[0].id,
      front: 'What is the formula for the Standard Error of the sample mean?',
      back: 'SE = σ / √n, where σ is the population standard deviation and n is sample size.',
      hint: 'Think square root of sample size.',
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0,
      dueDate: today,
      createdAt: nowIso,
    },
    {
      id: `${userId}_fc_2`,
      userId,
      deckName: 'Statistical Inference',
      courseId: courses[0].id,
      front: 'State Bayes’ Theorem for P(A | B).',
      back: 'P(A | B) = [P(B | A) · P(A)] / P(B)',
      hint: 'Posterior = (Likelihood × Prior) / Evidence.',
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0,
      dueDate: today,
      createdAt: nowIso,
    },
    {
      id: `${userId}_fc_3`,
      userId,
      deckName: 'Web Architecture',
      courseId: courses[1].id,
      front: 'Why use IndexedDB instead of LocalStorage for video or image lesson attachments?',
      back: 'IndexedDB stores binary Blobs asynchronously with large quotas, whereas LocalStorage only stores ~5 MB of synchronous UTF-16 strings.',
      hint: 'Binary Blobs vs string key-value pairs.',
      intervalDays: 1,
      easeFactor: 2.5,
      repetitions: 0,
      dueDate: today,
      createdAt: nowIso,
    },
    {
      id: `${userId}_fc_4`,
      userId,
      deckName: 'Cognitive Science',
      courseId: courses[2].id,
      front: 'What does the SM-2 Ease Factor represent?',
      back: 'A multiplier (minimum 1.3, default 2.5) controlling how quickly review intervals expand after consecutive successful recalls.',
      hint: 'Controls interval growth rate.',
      intervalDays: 6,
      easeFactor: 2.6,
      repetitions: 2,
      dueDate: addDaysIsoDate(today, 2),
      createdAt: nowIso,
    },
  ];

  const notes: StudyNote[] = [
    {
      id: `${userId}_note_1`,
      userId,
      title: 'Z-Score & Confidence Interval Checklist',
      courseId: courses[0].id,
      lessonId: courses[0].modules[0].lessons[1].id,
      content:
        '1. Confirm approximate normality or n >= 30.\n2. Compute SE = s / sqrt(n).\n3. Multiply SE by critical z* (1.96 for 95% CI).\n4. State interval in context of the population parameter.',
      tags: ['statistics', 'formulas', 'exam-prep'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `${userId}_note_2`,
      userId,
      title: 'Browser Storage Boundaries Summary',
      courseId: courses[1].id,
      content:
        'Use Web Crypto PBKDF2 for local credential verification, sanitize rich-text HTML via DOMParser before rendering, and store uploaded video/image files as Blobs inside IndexedDB.',
      tags: ['architecture', 'security'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const studySessions: StudySession[] = [
    {
      id: `${userId}_sess_1`,
      userId,
      title: 'Finish Z-Scores Lesson & Practice Drill',
      courseId: courses[0].id,
      date: today,
      startTime: '18:00',
      durationMinutes: 40,
      type: 'study',
      completed: false,
      notes: 'Focus on Empirical Rule edge cases.',
    },
    {
      id: `${userId}_sess_2`,
      userId,
      title: 'Spaced Repetition Review Queue',
      courseId: courses[2].id,
      date: addDaysIsoDate(today, 1),
      startTime: '09:30',
      durationMinutes: 20,
      type: 'review',
      completed: false,
      notes: 'Clear all due flashcards.',
    },
    {
      id: `${userId}_sess_3`,
      userId,
      title: 'Timed Assessment: Probability Check',
      courseId: courses[0].id,
      date: addDaysIsoDate(today, 2),
      startTime: '17:00',
      durationMinutes: 25,
      type: 'quiz',
      completed: false,
    },
  ];

  const glossary: GlossaryEntry[] = [
    {
      id: `${userId}_gl_1`,
      userId,
      term: 'Standard Error (SE)',
      category: 'Statistics',
      formula: 'SE = σ / √n',
      definition: 'The standard deviation of a sampling distribution, measuring how tightly sample means cluster around the true population mean.',
      example: 'If σ = 12 and n = 36, SE = 12 / 6 = 2.',
      courseId: courses[0].id,
      createdAt: nowIso,
    },
    {
      id: `${userId}_gl_2`,
      userId,
      term: 'Bayes’ Theorem',
      category: 'Probability',
      formula: 'P(A|B) = P(B|A)·P(A) / P(B)',
      definition: 'Updates the probability of a hypothesis A given newly observed evidence B.',
      example: 'Used in medical diagnostics to combine test sensitivity with base-rate prevalence.',
      courseId: courses[0].id,
      createdAt: nowIso,
    },
    {
      id: `${userId}_gl_3`,
      userId,
      term: 'Simple Harmonic Velocity',
      category: 'Physics & Calculus',
      formula: 'v(t) = A·ω·cos(ωt + φ)',
      definition: 'Instantaneous rate of change of position for an oscillator with amplitude A and angular frequency ω.',
      example: 'Peak speed occurs at equilibrium where cos(ωt + φ) = ±1.',
      courseId: courses[3].id,
      createdAt: nowIso,
    },
    {
      id: `${userId}_gl_4`,
      userId,
      term: 'Spaced Repetition (SM-2)',
      category: 'Cognitive Science',
      formula: 'I(n) = I(n-1) × EF',
      definition: 'Scheduling method that expands intervals between flashcard reviews by an Ease Factor (EF) after successful active recall.',
      example: 'A card rated Good at 6 days with EF 2.5 jumps to 15 days.',
      courseId: courses[2].id,
      createdAt: nowIso,
    },
  ];

  const studyLogs: StudyLog[] = [
    { id: `${userId}_log_1`, userId, date: addDaysIsoDate(today, -6), minutes: 35, topic: 'Cognitive Science', courseId: courses[2].id, activityType: 'lesson' },
    { id: `${userId}_log_2`, userId, date: addDaysIsoDate(today, -5), minutes: 45, topic: 'Data & Math', courseId: courses[0].id, activityType: 'lesson' },
    { id: `${userId}_log_3`, userId, date: addDaysIsoDate(today, -4), minutes: 25, topic: 'Software Systems', courseId: courses[1].id, activityType: 'pomodoro' },
    { id: `${userId}_log_4`, userId, date: addDaysIsoDate(today, -3), minutes: 30, topic: 'Cognitive Science', courseId: courses[2].id, activityType: 'quiz' },
    { id: `${userId}_log_5`, userId, date: addDaysIsoDate(today, -2), minutes: 50, topic: 'Software Systems', courseId: courses[1].id, activityType: 'lesson' },
    { id: `${userId}_log_6`, userId, date: addDaysIsoDate(today, -1), minutes: 40, topic: 'Data & Math', courseId: courses[0].id, activityType: 'quiz' },
    { id: `${userId}_log_7`, userId, date: today, minutes: 20, topic: 'Data & Math', courseId: courses[0].id, activityType: 'flashcards' },
  ];

  return {
    courses,
    quizzes,
    quizAttempts,
    flashcards,
    notes,
    studySessions,
    glossary,
    studyLogs,
  };
}

export async function seedUserWorkspace(userId: string): Promise<void> {
  const seed = createSeedData(userId);
  await Promise.all([
    putManyRecords('courses', seed.courses),
    putManyRecords('quizzes', seed.quizzes),
    putManyRecords('quizAttempts', seed.quizAttempts),
    putManyRecords('flashcards', seed.flashcards),
    putManyRecords('notes', seed.notes),
    putManyRecords('studySessions', seed.studySessions),
    putManyRecords('glossary', seed.glossary),
    putManyRecords('studyLogs', seed.studyLogs),
  ]);
}
