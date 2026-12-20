import { useNavigate } from 'react-router-dom';
import styles from './SubjectCard.module.css';

export default function SubjectCard({ subject, isSelected, onToggleSelect }) {
  const navigate = useNavigate();
  const isPractice = subject.allowCustomize === true;

  return (
    <div className={`${styles.card} ${isSelected ? styles.cardSelected : ''}`}>
      <label className={styles.checkboxRow}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(subject.id)}
        />
        Select for combined exam
      </label>

      <div className={styles.header}>
        <div>
          <h3 className={styles.name}>{subject.name}</h3>
        </div>
        <div className={styles.headerRight}>
          <span className={styles.code}>{subject.code}</span>
          {isPractice && <span className={styles.practiceBadge}>Practice</span>}
        </div>
      </div>

      <div className={styles.meta}>
        <div className={styles.metaItem}>
          <span>{isPractice ? 'Default questions' : 'Questions'}</span>
          <span className={styles.metaValue}>{subject.numQuestions}</span>
        </div>
        <div className={styles.metaItem}>
          <span>{isPractice ? 'Default time' : 'Duration'}</span>
          <span className={styles.metaValue}>{subject.timeLimitMinutes} min</span>
        </div>
      </div>

      {isPractice && (
        <div className={styles.practiceHint}>You can set your own questions and time.</div>
      )}

      <button
        className={styles.proceedBtn}
        onClick={() => navigate(`/subject/${subject.id}`)}
      >
        {isPractice ? 'Customize & Start' : 'Proceed to Exam'}
      </button>
    </div>
  );
}