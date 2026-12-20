import { useState, useEffect } from 'react';
import styles from './SubjectForm.module.css';

const EMPTY_FORM = {
  name: '',
  code: '',
  numQuestions: '',
  timeLimitMinutes: '',
  resultsVisibility: 'immediate',
  tabSwitchLimit: '',
  allowCustomize: false,
  maxQuestions: '',
  maxMinutes: '',
};

export default function SubjectForm({ onSubmit, editingSubject, onCancelEdit }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingSubject) {
      setForm({
        name: editingSubject.name,
        code: editingSubject.code,
        numQuestions: editingSubject.numQuestions,
        timeLimitMinutes: editingSubject.timeLimitMinutes,
        resultsVisibility: editingSubject.resultsVisibility || 'immediate',
        tabSwitchLimit: editingSubject.tabSwitchLimit || '',
        allowCustomize: editingSubject.allowCustomize === true,
        maxQuestions: editingSubject.maxQuestions || '',
        maxMinutes: editingSubject.maxMinutes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [editingSubject]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCustomizeToggle = (e) => {
    const checked = e.target.checked;
    setForm((prev) => ({
      ...prev,
      allowCustomize: checked,
      maxQuestions: checked && !prev.maxQuestions ? prev.numQuestions : prev.maxQuestions,
      maxMinutes: checked && !prev.maxMinutes ? prev.timeLimitMinutes : prev.maxMinutes,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || !form.code.trim()) {
      setError('Subject name and code are required.');
      return;
    }
    const numQ = Number(form.numQuestions);
    const timeLimit = Number(form.timeLimitMinutes);
    if (!numQ || numQ < 1) {
      setError('Number of questions must be at least 1.');
      return;
    }
    if (!timeLimit || timeLimit < 1) {
      setError('Time limit must be at least 1 minute.');
      return;
    }
    if (form.tabSwitchLimit && Number(form.tabSwitchLimit) < 1) {
      setError('Tab-switch limit must be at least 1, or left blank to disable.');
      return;
    }
    if (form.allowCustomize) {
      const maxQ = Number(form.maxQuestions);
      const maxM = Number(form.maxMinutes);
      if (!maxQ || maxQ < 1) {
        setError('Set the maximum number of questions students can choose (at least 1).');
        return;
      }
      if (!maxM || maxM < 1) {
        setError('Set the maximum minutes students can choose (at least 1).');
        return;
      }
    }

    try {
      setSaving(true);
      await onSubmit(form, editingSubject?.id);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError('Could not save subject. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.title}>
        {editingSubject ? 'Edit Subject' : 'Add New Subject'}
      </h3>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor="name">Subject Name</label>
          <input
            id="name"
            name="name"
            type="text"
            placeholder="e.g. Chemistry"
            value={form.name}
            onChange={handleChange}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="code">Subject Code</label>
          <input
            id="code"
            name="code"
            type="text"
            placeholder="e.g. CHEM101"
            value={form.code}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor="numQuestions">Number of Questions (default)</label>
          <input
            id="numQuestions"
            name="numQuestions"
            type="number"
            inputMode="numeric"
            min="1"
            value={form.numQuestions}
            onChange={handleChange}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="timeLimitMinutes">Time Limit in minutes (default)</label>
          <input
            id="timeLimitMinutes"
            name="timeLimitMinutes"
            type="number"
            inputMode="numeric"
            min="1"
            value={form.timeLimitMinutes}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="resultsVisibility">Result Visibility</label>
        <select
          id="resultsVisibility"
          name="resultsVisibility"
          value={form.resultsVisibility}
          onChange={handleChange}
        >
          <option value="immediate">Show immediately after submission</option>
          <option value="locked">Locked until admin releases it</option>
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor="tabSwitchLimit">Tab-Switch Auto-Submit Limit (optional)</label>
        <input
          id="tabSwitchLimit"
          name="tabSwitchLimit"
          type="number"
          inputMode="numeric"
          min="1"
          placeholder="Leave blank to disable — just log violations instead"
          value={form.tabSwitchLimit}
          onChange={handleChange}
        />
      </div>

      <div className={styles.customizeBox}>
        <label className={styles.checkRow}>
          <input
            type="checkbox"
            name="allowCustomize"
            checked={form.allowCustomize}
            onChange={handleCustomizeToggle}
          />
          <span>
            <strong>Practice subject</strong> — let students choose their own number of
            questions and time
          </span>
        </label>
        <p className={styles.helperText}>
          Results still save to My Results as usual. Practice subjects skip result emails,
          activity-log entries, and tab-switch checks. Leave this off for real exams.
        </p>

        {form.allowCustomize && (
          <div className={`${styles.row} ${styles.customizeFields}`}>
            <div className={styles.field}>
              <label htmlFor="maxQuestions">Max questions students can choose</label>
              <input
                id="maxQuestions"
                name="maxQuestions"
                type="number"
                inputMode="numeric"
                min="1"
                value={form.maxQuestions}
                onChange={handleChange}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="maxMinutes">Max minutes students can choose</label>
              <input
                id="maxMinutes"
                name="maxMinutes"
                type="number"
                inputMode="numeric"
                min="1"
                value={form.maxMinutes}
                onChange={handleChange}
              />
            </div>
          </div>
        )}
      </div>

      <div className={styles.actions}>
        <button className={styles.submitBtn} type="submit" disabled={saving}>
          {saving ? 'Saving...' : editingSubject ? 'Update Subject' : 'Add Subject'}
        </button>
        {editingSubject && (
          <button type="button" className={styles.cancelBtn} onClick={onCancelEdit}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}