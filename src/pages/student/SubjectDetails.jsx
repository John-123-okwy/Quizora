import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Spinner from '../../components/common/Spinner';
import { getSubjectById } from '../../firebase/subjects.service';
import { countQuestionsBySubject } from '../../firebase/questions.service';
import { useExamSession } from '../../contexts/ExamSessionContext';
import {
  saveCustomConfig,
  clearCustomConfig,
  clampInt,
} from '../../utils/customExamConfig';
import styles from './SubjectDetails.module.css';

export default function SubjectDetails() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const { startSession } = useExamSession();

  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [bankCount, setBankCount] = useState(null); // null = unknown
  const [qInput, setQInput] = useState('');
  const [minInput, setMinInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await getSubjectById(subjectId);
        if (cancelled) return;

        if (data && data.allowCustomize === true) {
          let count = null;
          try {
            count = await countQuestionsBySubject(subjectId);
          } catch (err) {
            console.error('Could not count questions:', err);
          }
          if (cancelled) return;

          const adminMaxQ = data.maxQuestions || data.numQuestions;
          const upperQ = count === null ? adminMaxQ : Math.min(adminMaxQ, count);
          const upperMin = data.maxMinutes || data.timeLimitMinutes;

          setBankCount(count);
          setQInput(String(clampInt(data.numQuestions, 1, upperQ)));
          setMinInput(String(clampInt(data.timeLimitMinutes, 1, upperMin)));
        }

        setSubject(data);
      } catch (err) {
        if (!cancelled) setLoadError('Could not load this subject. Check your connection and try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className={styles.container}>
          <Spinner label="Loading subject..." />
        </div>
      </DashboardLayout>
    );
  }

  if (loadError || !subject) {
    return (
      <DashboardLayout>
        <div className={styles.container}>
          <p className={styles.notFound}>{loadError || 'Subject not found.'}</p>
          <Link to="/dashboard" className={styles.backLink}>← Back to Dashboard</Link>
        </div>
      </DashboardLayout>
    );
  }

  const isCustomizable = subject.allowCustomize === true;
  const adminMaxQ = subject.maxQuestions || subject.numQuestions;
  const upperQ = bankCount === null ? adminMaxQ : Math.min(adminMaxQ, bankCount);
  const upperMin = subject.maxMinutes || subject.timeLimitMinutes;
  const noQuestions = isCustomizable && bankCount === 0;

  const defaultQ = clampInt(subject.numQuestions, 1, upperQ);
  const defaultMin = clampInt(subject.timeLimitMinutes, 1, upperMin);

  const shownQuestions = isCustomizable ? qInput || '—' : subject.numQuestions;
  const shownMinutes = isCustomizable ? minInput || '—' : subject.timeLimitMinutes;

  const handleResetDefaults = () => {
    setError('');
    setQInput(String(defaultQ));
    setMinInput(String(defaultMin));
  };

  const handleStart = () => {
    setError('');

    if (isCustomizable) {
      const q = Number(qInput);
      const m = Number(minInput);

      if (!Number.isInteger(q) || q < 1 || q > upperQ) {
        setError(`Choose between 1 and ${upperQ} questions.`);
        return;
      }
      if (!Number.isInteger(m) || m < 1 || m > upperMin) {
        setError(`Choose between 1 and ${upperMin} minutes.`);
        return;
      }
      saveCustomConfig(subject.id, { numQuestions: q, timeLimitMinutes: m });
    } else {
      clearCustomConfig();
    }

    startSession([subject.id]);
    navigate(`/exam/${subject.id}`);
  };

  return (
    <DashboardLayout>
      <div className={styles.container}>
        <Link to="/dashboard" className={styles.backLink}>← Back to Dashboard</Link>

        <div className={styles.card}>
          <div className={styles.header}>
            <div>
              <h1 className={styles.name}>{subject.name}</h1>
              <span className={styles.code}>{subject.code}</span>
            </div>
            {isCustomizable && <span className={styles.practiceTag}>Practice</span>}
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statBox}>
              <div className={styles.statValue}>{shownQuestions}</div>
              <div className={styles.statLabel}>Questions</div>
            </div>
            <div className={styles.statBox}>
              <div className={styles.statValue}>{shownMinutes}</div>
              <div className={styles.statLabel}>Minutes</div>
            </div>
          </div>

          {isCustomizable && !noQuestions && (
            <div className={styles.customizeBox}>
              <div className={styles.customizeTitle}>Customize your practice</div>
              <p className={styles.customizeSub}>
                Choose how many questions you want and how long you have. Your result is
                saved to My Results like any other exam.
              </p>

              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label htmlFor="customQuestions">Number of questions</label>
                  <input
                    id="customQuestions"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={upperQ}
                    value={qInput}
                    onChange={(e) => setQInput(e.target.value)}
                    onBlur={() => setQInput(String(clampInt(qInput, 1, upperQ)))}
                  />
                  <span className={styles.fieldHint}>1 – {upperQ}</span>
                </div>

                <div className={styles.field}>
                  <label htmlFor="customMinutes">Time (minutes)</label>
                  <input
                    id="customMinutes"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={upperMin}
                    value={minInput}
                    onChange={(e) => setMinInput(e.target.value)}
                    onBlur={() => setMinInput(String(clampInt(minInput, 1, upperMin)))}
                  />
                  <span className={styles.fieldHint}>1 – {upperMin}</span>
                </div>
              </div>

              <button type="button" className={styles.resetBtn} onClick={handleResetDefaults}>
                Reset to defaults
              </button>
            </div>
          )}

          {noQuestions && (
            <div className={styles.errorMsg}>
              No questions have been added to this subject yet. Please check back later.
            </div>
          )}

          {error && <div className={styles.errorMsg}>{error}</div>}

          <div className={styles.instructions}>
            Once you click Start, the timer begins immediately and cannot be
            paused. Answer as many questions as you can — you may move between
            questions freely and jump to any question using the navigation
            panel. You can submit at any time, and the exam auto-submits when time runs out.
          </div>

          <button className={styles.startBtn} onClick={handleStart} disabled={noQuestions}>
            {isCustomizable ? 'Start Practice' : 'Start Exam'}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}