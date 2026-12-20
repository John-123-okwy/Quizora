import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import QuestionCard from '../../components/exam/QuestionCard';
import QuestionNavPanel from '../../components/exam/QuestionNavPanel';
import Timer from '../../components/exam/Timer';
import ProgressCounter from '../../components/exam/ProgressCounter';
import ConfirmModal from '../../components/common/ConfirmModal';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../contexts/AuthContext';
import { useExamSession } from '../../contexts/ExamSessionContext';
import { useTimer } from '../../hooks/useTimer';
import { useTabSwitchDetection } from '../../hooks/useTabSwitchDetection';
import { getSubjectById } from '../../firebase/subjects.service';
import { getQuestionsBySubject } from '../../firebase/questions.service';
import { submitExamResult } from '../../firebase/results.service';
import { shuffleArray } from '../../utils/shuffle';
import { shuffleQuestionOptions } from '../../utils/shuffleOptions';
import {
  readCustomConfig,
  clearCustomConfig,
  clampInt,
} from '../../utils/customExamConfig';
import styles from './Quiz.module.css';

export default function Quiz() {
  const { subjectId } = useParams();
  // key forces a full remount whenever the subject changes (multi-subject sessions)
  return <QuizInner key={subjectId} subjectId={subjectId} />;
}

function QuizInner({ subjectId }) {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { getSessionInfoForSubject, recordResult } = useExamSession();

  // Captured once at mount: is this subject part of a multi-subject session?
  const [initialSessionInfo] = useState(() => getSessionInfoForSubject(subjectId));

  const [subject, setSubject] = useState(null);
  const [examConfig, setExamConfig] = useState(null); // { numQuestions, timeLimitMinutes }
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showNextSubjectModal, setShowNextSubjectModal] = useState(false);
  const [pendingNextSubjectId, setPendingNextSubjectId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const startTimeRef = useRef(Date.now());
  const hasSubmittedRef = useRef(false);

  const isPractice = subject?.allowCustomize === true;

  const { switchCount, showWarning, dismissWarning, getViolations } = useTabSwitchDetection(
    !!subject && !submitting && !isPractice
  );

  useEffect(() => {
    let cancelled = false;

    async function loadExam() {
      try {
        const subjectData = await getSubjectById(subjectId);
        const questionsData = await getQuestionsBySubject(subjectId);
        if (cancelled) return;

        if (subjectData) {
          let numQ = subjectData.numQuestions;
          let minutes = subjectData.timeLimitMinutes;

          // Student customization only applies to practice subjects started on their
          // own (not inside a combined session), and is always re-checked against the
          // admin's limits.
          if (subjectData.allowCustomize === true && initialSessionInfo.totalSubjects === 1) {
            const cfg = readCustomConfig(subjectId);
            if (cfg) {
              const maxQ = Math.min(
                subjectData.maxQuestions || subjectData.numQuestions,
                questionsData.length
              );
              const maxM = subjectData.maxMinutes || subjectData.timeLimitMinutes;
              numQ = clampInt(cfg.numQuestions, 1, Math.max(1, maxQ));
              minutes = clampInt(cfg.timeLimitMinutes, 1, Math.max(1, maxM));
            }
          }

          const limited = shuffleArray(questionsData).slice(0, numQ);
          const withShuffledOptions = limited.map(shuffleQuestionOptions);

          setQuestions(withShuffledOptions);
          setExamConfig({ numQuestions: numQ, timeLimitMinutes: minutes });
          setSubject(subjectData);
        }
      } catch (err) {
        console.error('Failed to load exam:', err);
        if (!cancelled) {
          setLoadError('Could not load this exam. Check your connection and refresh the page.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadExam();
    return () => {
      cancelled = true;
    };
  }, [subjectId, initialSessionInfo]);

  const handleSubmit = useCallback(
    async (isTimeout = false) => {
      if (hasSubmittedRef.current) return;
      if (!subject || !examConfig || questions.length === 0) return;
      hasSubmittedRef.current = true;
      setSubmitting(true);
      setSubmitError('');
      setShowSubmitConfirm(false);

      const timeTakenSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);

      try {
        const result = await submitExamResult({
          userId: currentUser.uid,
          subjectId,
          subjectName: subject.name,
          subjectCode: subject.code,
          resultsVisibility: subject.resultsVisibility || 'immediate',
          answers,
          questions,
          timeTakenSeconds,
          tabSwitchCount: isPractice ? 0 : switchCount,
          tabSwitchViolations: isPractice ? [] : getViolations(),
          isPractice,
        });

        clearCustomConfig();
        recordResult(subjectId, result.id);
        const { isLast, nextSubjectId, totalSubjects } = getSessionInfoForSubject(subjectId);

        if (!isLast && nextSubjectId) {
          if (isTimeout) {
            navigate(`/exam/${nextSubjectId}`, { replace: true });
          } else {
            setPendingNextSubjectId(nextSubjectId);
            setShowNextSubjectModal(true);
            setSubmitting(false);
          }
        } else if (totalSubjects > 1) {
          navigate('/session-result', { replace: true });
        } else {
          navigate(`/result/${result.id}`, { replace: true });
        }
      } catch (err) {
        console.error('Submit failed:', err);
        hasSubmittedRef.current = false;
        setSubmitting(false);
        setSubmitError(
          'Could not submit your exam. Check your internet connection and press Submit again.'
        );
      }
    },
    [
      currentUser,
      subjectId,
      subject,
      examConfig,
      answers,
      questions,
      navigate,
      recordResult,
      getSessionInfoForSubject,
      switchCount,
      getViolations,
      isPractice,
    ]
  );

  // Auto-submit if this subject has an admin-set tab-switch limit and it's been exceeded
  useEffect(() => {
    if (
      !isPractice &&
      subject?.tabSwitchLimit &&
      switchCount >= subject.tabSwitchLimit &&
      !hasSubmittedRef.current
    ) {
      handleSubmit(false);
    }
  }, [switchCount, subject, isPractice, handleSubmit]);

  const { secondsLeft } = useTimer(
    examConfig ? examConfig.timeLimitMinutes * 60 : 0,
    () => {
      if (!hasSubmittedRef.current) handleSubmit(true);
    },
    !!examConfig
  );

  const answeredMap = useMemo(() => {
    const map = {};
    questions.forEach((q, idx) => {
      map[idx] = answers[q.id] !== undefined;
    });
    return map;
  }, [questions, answers]);

  const answeredCount = Object.values(answeredMap).filter(Boolean).length;
  const isLastQuestion = currentIndex === questions.length - 1;

  const handleSelectOption = (optionIndex) => {
    const currentQuestion = questions[currentIndex];
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionIndex }));
  };

  const handleNext = () => {
    if (!isLastQuestion) setCurrentIndex((prev) => prev + 1);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((prev) => prev - 1);
  };

  const handleJumpTo = (index) => {
    setCurrentIndex(index);
  };

  // Students may submit at any time — unanswered questions are simply marked wrong
  const requestSubmit = () => {
    if (submitting) return;
    setSubmitError('');
    setShowSubmitConfirm(true);
  };

  const handleContinueToNextSubject = () => {
    if (pendingNextSubjectId) navigate(`/exam/${pendingNextSubjectId}`);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <Spinner label="Loading exam..." />
      </DashboardLayout>
    );
  }

  if (loadError) {
    return (
      <DashboardLayout>
        <p className={styles.loading}>{loadError}</p>
      </DashboardLayout>
    );
  }

  if (!subject || questions.length === 0) {
    return (
      <DashboardLayout>
        <p className={styles.loading}>
          This exam has no questions available yet. Please contact your admin.
        </p>
      </DashboardLayout>
    );
  }

  const currentQuestion = questions[currentIndex];
  const unansweredCount = questions.length - answeredCount;

  const submitTitle = unansweredCount > 0 ? 'Unanswered Questions' : 'Submit Exam';
  const submitMessage =
    unansweredCount > 0
      ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Unanswered questions are marked wrong. Submit anyway, or cancel to go back and finish them.`
      : `You've answered all ${questions.length} questions. Once submitted, you cannot change your answers. Submit now?`;
  const submitLabel = unansweredCount > 0 ? 'Submit Anyway' : 'Submit';

  return (
    <DashboardLayout>
      <div className={styles.layout}>
        <div className={styles.topBar}>
          <div className={styles.titleGroup}>
            <span className={styles.subjectName}>{subject.name}</span>
            {isPractice && <span className={styles.practiceTag}>Practice</span>}
          </div>
          <ProgressCounter answeredCount={answeredCount} totalCount={questions.length} />
          <div className={styles.topBarRight}>
            <Timer secondsLeft={secondsLeft} />
            <button
              className={styles.topSubmitBtn}
              onClick={requestSubmit}
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </div>

        {submitError && <div className={styles.errorBanner}>{submitError}</div>}

        <div>
          <QuestionCard
            question={currentQuestion}
            questionNumber={currentIndex + 1}
            totalCount={questions.length}
            selectedIndex={answers[currentQuestion.id]}
            onSelect={handleSelectOption}
          />

          <div className={styles.navButtons}>
            <button
              className={`${styles.navBtn} ${styles.prevBtn}`}
              onClick={handlePrev}
              disabled={currentIndex === 0}
            >
              Previous
            </button>

            {isLastQuestion ? (
              <button
                className={`${styles.navBtn} ${styles.submitBtn}`}
                onClick={requestSubmit}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            ) : (
              <button className={`${styles.navBtn} ${styles.nextBtn}`} onClick={handleNext}>
                Next
              </button>
            )}
          </div>
        </div>

        <div className={styles.sidebarStack}>
          <QuestionNavPanel
            totalCount={questions.length}
            currentIndex={currentIndex}
            answeredMap={answeredMap}
            onJumpTo={handleJumpTo}
          />
        </div>
      </div>

      {showWarning && (
        <div className={styles.tabWarningOverlay}>
          <div className={styles.tabWarningBox}>
            <div className={styles.tabWarningIcon}>⚠️</div>
            <div className={styles.tabWarningTitle}>Tab Switch Detected</div>
            <p className={styles.tabWarningText}>
              Leaving this exam tab has been recorded ({switchCount} time{switchCount > 1 ? 's' : ''} so far).
              This is visible to your administrator. Please stay on this page until you submit.
            </p>
            <button className={styles.tabWarningBtn} onClick={dismissWarning}>
              I Understand, Continue
            </button>
          </div>
        </div>
      )}

      {showSubmitConfirm && (
        <ConfirmModal
          title={submitTitle}
          message={submitMessage}
          confirmLabel={submitLabel}
          onConfirm={() => handleSubmit(false)}
          onCancel={() => setShowSubmitConfirm(false)}
        />
      )}

      {showNextSubjectModal && (
        <ConfirmModal
          title="Subject Complete"
          message={`Well done! You've completed ${subject.name}. Click continue to move to the next subject — its timer will start immediately.`}
          confirmLabel="Continue"
          onConfirm={handleContinueToNextSubject}
          onCancel={handleContinueToNextSubject}
        />
      )}
    </DashboardLayout>
  );
}