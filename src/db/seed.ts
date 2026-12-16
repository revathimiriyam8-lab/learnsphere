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
