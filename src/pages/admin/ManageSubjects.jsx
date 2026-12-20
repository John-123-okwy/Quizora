import { useState, useEffect } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import SubjectForm from '../../components/admin/SubjectForm';
import SubjectTable from '../../components/admin/SubjectTable';
import ConfirmModal from '../../components/common/ConfirmModal';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAllSubjects,
  createSubject,
  updateSubject,
  toggleSubjectActive,
  deleteSubject,
  getQuestionCountForSubject,
} from '../../firebase/subjects.service';
import styles from './ManageSubjects.module.css';

export default function ManageSubjects() {
  const { currentUser, userProfile } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectToDelete, setSubjectToDelete] = useState(null);
  const [linkedQuestionCount, setLinkedQuestionCount] = useState(0);
  const [checkingCount, setCheckingCount] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const actor = { uid: currentUser.uid, role: userProfile.role, fullName: userProfile.fullName, email: userProfile.email };

  const loadSubjects = async () => {
    setLoading(true);
    const data = await getAllSubjects();
    setSubjects(data);
    setLoading(false);
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const handleSubmit = async (form, editingId) => {
    if (editingId) {
      await updateSubject(editingId, {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        numQuestions: Number(form.numQuestions),
        timeLimitMinutes: Number(form.timeLimitMinutes),
        resultsVisibility: form.resultsVisibility,
        tabSwitchLimit: form.tabSwitchLimit ? Number(form.tabSwitchLimit) : null,
        allowCustomize: !!form.allowCustomize,
        maxQuestions: form.allowCustomize ? Number(form.maxQuestions) : null,
        maxMinutes: form.allowCustomize ? Number(form.maxMinutes) : null,
      }, actor);
      setEditingSubject(null);
    } else {
      await createSubject({ ...form, createdBy: currentUser.uid, actor });
    }
    await loadSubjects();
  };

  const handleToggleActive = async (subject) => {
    await toggleSubjectActive(subject.id, !subject.isActive, subject.name, actor, subject.code);
    await loadSubjects();
  };

  const handleRequestDelete = async (subject) => {
    setSubjectToDelete(subject);
    setCheckingCount(true);
    const count = await getQuestionCountForSubject(subject.id);
    setLinkedQuestionCount(count);
    setCheckingCount(false);
  };

  const handleDeleteConfirmed = async () => {
    setDeleting(true);
    await deleteSubject(subjectToDelete.id, subjectToDelete.name, actor, subjectToDelete.code);
    setSubjectToDelete(null);
    setDeleting(false);
    await loadSubjects();
  };

  return (
    <DashboardLayout>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Manage Subjects</h1>
          <p>Create the subjects students will see and set their question count and time limit.</p>
        </div>

        <SubjectForm
          onSubmit={handleSubmit}
          editingSubject={editingSubject}
          onCancelEdit={() => setEditingSubject(null)}
        />

        {loading ? (
          <Spinner label="Loading subjects..." />
        ) : (
          <SubjectTable
            subjects={subjects}
            onEdit={setEditingSubject}
            onDelete={handleRequestDelete}
            onToggleActive={handleToggleActive}
          />
        )}
      </div>

      {subjectToDelete && (
        <ConfirmModal
          title="Delete Subject"
          message={
            checkingCount
              ? 'Checking linked questions...'
              : `Are you sure you want to delete "${subjectToDelete.name}"? This cannot be undone, and will also permanently delete ${linkedQuestionCount} linked question(s).`
          }
          confirmLabel={deleting ? 'Deleting...' : 'Delete'}
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setSubjectToDelete(null)}
        />
      )}
    </DashboardLayout>
  );
}