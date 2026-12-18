import { useState, useMemo, useEffect } from 'react';
import ConfirmModal from '../common/ConfirmModal';
import styles from './QuestionTable.module.css';

export default function QuestionTable({ questions, subjects, onEdit, onDelete, onBulkDelete }) {
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const subjectsById = useMemo(
    () => subjects.reduce((acc, s) => ({ ...acc, [s.id]: s }), {}),
    [subjects]
  );

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      const subjectMatch = subjectFilter === 'all' || q.subjectId === subjectFilter;
      const difficultyMatch = difficultyFilter === 'all' || q.difficulty === difficultyFilter;
      const searchMatch =
        !searchTerm.trim() || q.text.toLowerCase().includes(searchTerm.trim().toLowerCase());
      return subjectMatch && difficultyMatch && searchMatch;
    });
  }, [questions, subjectFilter, difficultyFilter, searchTerm]);

  const filteredIds = useMemo(() => filtered.map((q) => q.id), [filtered]);

  // Drop any selected id that's no longer part of the current filtered view
  // (e.g. the admin changed a filter after selecting rows)
  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => filteredIds.includes(id)));
  }, [filteredIds]);

  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleBulkDeleteConfirmed = async () => {
    setBulkDeleting(true);
    await onBulkDelete(selectedIds);
    setSelectedIds([]);
    setShowBulkConfirm(false);
    setBulkDeleting(false);
  };

  return (
    <div>
      <div className={styles.filters}>
        <input
          className={styles.searchInput}
          type="text"
          placeholder="Search question text..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="all">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>

        <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
          <option value="all">All Difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      <div className={styles.resultsCount}>
        Showing {filtered.length} of {questions.length} question(s)
      </div>

      {filtered.length === 0 ? (
        <div className={styles.tableWrapper}>
          <p className={styles.empty}>
            {questions.length === 0 ? 'No questions added yet.' : 'No questions match your search or filters.'}
          </p>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.checkboxCell}>
                  <input
                    type="checkbox"
                    className={styles.headerCheckbox}
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all questions"
                  />
                </th>
                <th>Subject</th>
                <th>Question</th>
                <th>Difficulty</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((q) => (
                <tr key={q.id} className={selectedIds.includes(q.id) ? styles.rowSelected : ''}>
                  <td className={styles.checkboxCell}>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(q.id)}
                      onChange={() => toggleSelectOne(q.id)}
                      aria-label={`Select question: ${q.text.slice(0, 30)}`}
                    />
                  </td>
                  <td>{subjectsById[q.subjectId]?.code || 'Unknown'}</td>
                  <td className={styles.questionCell}>
                    {q.text.length > 80 ? `${q.text.slice(0, 80)}...` : q.text}
                    {q.imageURL && <span className={styles.imageIndicator} title="Has diagram">📷</span>}
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles[q.difficulty] || styles.medium}`}>
                      {q.difficulty}
                    </span>
                  </td>
                  <td>
                    <div className={styles.actionsCell}>
                      <button className={`${styles.iconBtn} ${styles.editBtn}`} onClick={() => onEdit(q)}>
                        Edit
                      </button>
                      <button className={`${styles.iconBtn} ${styles.deleteBtn}`} onClick={() => onDelete(q)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkBarText}>{selectedIds.length} question(s) selected</span>
          <button className={styles.bulkDeleteBtn} onClick={() => setShowBulkConfirm(true)}>
            Delete Selected
          </button>
          <button className={styles.clearSelectionBtn} onClick={() => setSelectedIds([])}>
            Clear Selection
          </button>
        </div>
      )}

      {showBulkConfirm && (
        <ConfirmModal
          title="Delete Selected Questions"
          message={`Are you sure you want to permanently delete ${selectedIds.length} question(s)? This cannot be undone.`}
          confirmLabel={bulkDeleting ? 'Deleting...' : 'Delete All Selected'}
          onConfirm={handleBulkDeleteConfirmed}
          onCancel={() => setShowBulkConfirm(false)}
        />
      )}
    </div>
  );
}