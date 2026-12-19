import { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ConfirmModal from '../../components/common/ConfirmModal';
import Spinner from '../../components/common/Spinner';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAllUsers,
  promoteToAdmin,
  demoteToUser,
  setUsersStatus,
} from '../../firebase/users.service';
import styles from './ManageUsers.module.css';

const getStatus = (u) => u.status || 'active';

function buildModalCopy(action) {
  const { type, users } = action;
  const first = users[0];
  const count = users.length;

  if (type === 'promote') {
    return {
      title: 'Promote User',
      message: `Give ${first.fullName} admin access? They'll be able to manage questions and results.`,
      label: 'Promote',
    };
  }
  if (type === 'demote') {
    return {
      title: 'Demote Admin',
      message: `Remove admin access from ${first.fullName}? They'll return to a normal student account.`,
      label: 'Demote',
    };
  }
  if (type === 'suspend') {
    return {
      title: count > 1 ? 'Suspend Users' : 'Suspend User',
      message:
        count > 1
          ? `Suspend ${count} selected user(s)? They will be signed out and blocked from logging in until reactivated. Their exam history is kept.`
          : `Suspend ${first.fullName}? They will be signed out and blocked from logging in until reactivated. Their exam history is kept.`,
      label: 'Suspend',
    };
  }
  return {
    title: count > 1 ? 'Reactivate Users' : 'Reactivate User',
    message:
      count > 1
        ? `Reactivate ${count} selected user(s)? They will be able to log in again.`
        : `Reactivate ${first.fullName}? They will be able to log in again.`,
    label: 'Reactivate',
  };
}

export default function ManageUsers() {
  const { currentUser, userProfile } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState(null); // { type, users: [] }
  const [processing, setProcessing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);

  const actor = {
    uid: currentUser.uid,
    role: userProfile.role,
    fullName: userProfile.fullName,
    email: userProfile.email,
  };

  const loadUsers = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (err) {
      setActionError('Could not load users. Check your connection and refresh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(true);
  }, []);

  const isSelectable = (u) => u.role !== 'chief' && u.id !== currentUser.uid;

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !term ||
        (u.fullName || '').toLowerCase().includes(term) ||
        (u.email || '').toLowerCase().includes(term);
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesStatus = statusFilter === 'all' || getStatus(u) === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, searchTerm, roleFilter, statusFilter]);

  const selectableFilteredIds = useMemo(
    () => filtered.filter((u) => u.role !== 'chief' && u.id !== currentUser.uid).map((u) => u.id),
    [filtered, currentUser.uid]
  );

  // Drop selections that are no longer in the visible (filtered) list
  useEffect(() => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => selectableFilteredIds.includes(id));
      return next.length === prev.length ? prev : next;
    });
  }, [selectableFilteredIds]);

  const allSelected =
    selectableFilteredIds.length > 0 &&
    selectableFilteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectableFilteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableFilteredIds])));
    }
  };

  const selectedUsers = useMemo(
    () => users.filter((u) => selectedIds.includes(u.id)),
    [users, selectedIds]
  );
  const selectedActive = selectedUsers.filter((u) => getStatus(u) === 'active');
  const selectedSuspended = selectedUsers.filter((u) => getStatus(u) === 'suspended');

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => getStatus(u) === 'active').length,
      suspended: users.filter((u) => getStatus(u) === 'suspended').length,
      admins: users.filter((u) => u.role === 'admin' || u.role === 'chief').length,
    }),
    [users]
  );

  const handleConfirmAction = async () => {
    if (!pendingAction || processing) return;
    const { type, users: targets } = pendingAction;

    setProcessing(true);
    setActionError('');
    try {
      if (type === 'promote') {
        await promoteToAdmin(targets[0].id, targets[0].fullName, actor);
      } else if (type === 'demote') {
        await demoteToUser(targets[0].id, targets[0].fullName, actor);
      } else if (type === 'suspend') {
        await setUsersStatus(targets, 'suspended', actor);
      } else if (type === 'reactivate') {
        await setUsersStatus(targets, 'active', actor);
      }
      setSelectedIds([]);
      await loadUsers();
    } catch (err) {
      setActionError('Could not complete that action. Check your connection and try again.');
    } finally {
      setPendingAction(null);
      setProcessing(false);
    }
  };

  const roleBadgeClass = (role) => {
    if (role === 'chief') return styles.roleChief;
    if (role === 'admin') return styles.roleAdmin;
    return styles.roleUser;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <Spinner label="Loading users..." />
      </DashboardLayout>
    );
  }

  const modalCopy = pendingAction ? buildModalCopy(pendingAction) : null;

  return (
    <DashboardLayout>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1>Manage Users</h1>
          <p>
            Promote users to admin, or suspend accounts to block access without losing
            exam history. Chief Admins cannot be modified here.
          </p>
        </div>

        <div className={styles.statsRow}>
          <div className={styles.statBox}>
            <div className={styles.statValue}>{stats.total}</div>
            <div className={styles.statLabel}>Total Users</div>
          </div>
          <div className={styles.statBox}>
            <div className={styles.statValue}>{stats.active}</div>
            <div className={styles.statLabel}>Active</div>
          </div>
          <div className={styles.statBox}>
            <div className={styles.statValue}>{stats.suspended}</div>
            <div className={styles.statLabel}>Suspended</div>
          </div>
          <div className={styles.statBox}>
            <div className={styles.statValue}>{stats.admins}</div>
            <div className={styles.statLabel}>Admins</div>
          </div>
        </div>

        {actionError && <div className={styles.errorBanner}>{actionError}</div>}

        <div className={styles.filters}>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            <option value="user">Students</option>
            <option value="admin">Admins</option>
            <option value="chief">Chiefs</option>
          </select>
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <div className={styles.resultsCount}>
          Showing {filtered.length} of {users.length} user(s)
        </div>

        {filtered.length === 0 ? (
          <div className={styles.tableWrapper}>
            <p className={styles.empty}>No users match your search or filters.</p>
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
                      checked={allSelected}
                      disabled={selectableFilteredIds.length === 0}
                      onChange={toggleSelectAll}
                      aria-label="Select all users"
                    />
                  </th>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const isSelf = u.id === currentUser.uid;
                  const isChief = u.role === 'chief';
                  const status = getStatus(u);
                  const selectable = isSelectable(u);

                  return (
                    <tr
                      key={u.id}
                      className={`${selectedIds.includes(u.id) ? styles.rowSelected : ''} ${
                        status === 'suspended' ? styles.rowSuspended : ''
                      }`}
                    >
                      <td className={styles.checkboxCell}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(u.id)}
                          disabled={!selectable}
                          onChange={() => toggleSelectOne(u.id)}
                          aria-label={`Select ${u.fullName}`}
                        />
                      </td>
                      <td className={styles.userCell}>
                        <div className={styles.userName}>{u.fullName}</div>
                        <div className={styles.userEmail}>{u.email}</div>
                      </td>
                      <td>
                        <span className={`${styles.roleBadge} ${roleBadgeClass(u.role)}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.statusBadge} ${
                            status === 'suspended' ? styles.statusSuspended : styles.statusActive
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td>
                        {isChief || isSelf ? (
                          <span className={styles.protectedTag}>
                            {isChief ? 'Protected role' : 'This is you'}
                          </span>
                        ) : (
                          <div className={styles.actionsCell}>
                            {u.role === 'admin' ? (
                              <button
                                className={`${styles.actionBtn} ${styles.demoteBtn}`}
                                onClick={() => setPendingAction({ type: 'demote', users: [u] })}
                              >
                                Demote to User
                              </button>
                            ) : (
                              <button
                                className={`${styles.actionBtn} ${styles.promoteBtn}`}
                                onClick={() => setPendingAction({ type: 'promote', users: [u] })}
                              >
                                Promote to Admin
                              </button>
                            )}

                            {status === 'suspended' ? (
                              <button
                                className={`${styles.actionBtn} ${styles.reactivateBtn}`}
                                onClick={() => setPendingAction({ type: 'reactivate', users: [u] })}
                              >
                                Reactivate
                              </button>
                            ) : (
                              <button
                                className={`${styles.actionBtn} ${styles.suspendBtn}`}
                                onClick={() => setPendingAction({ type: 'suspend', users: [u] })}
                              >
                                Suspend
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedIds.length > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkBarText}>{selectedIds.length} user(s) selected</span>
          {selectedActive.length > 0 && (
            <button
              className={styles.bulkSuspendBtn}
              onClick={() => setPendingAction({ type: 'suspend', users: selectedActive })}
            >
              Suspend ({selectedActive.length})
            </button>
          )}
          {selectedSuspended.length > 0 && (
            <button
              className={styles.bulkReactivateBtn}
              onClick={() => setPendingAction({ type: 'reactivate', users: selectedSuspended })}
            >
              Reactivate ({selectedSuspended.length})
            </button>
          )}
          <button className={styles.clearSelectionBtn} onClick={() => setSelectedIds([])}>
            Clear Selection
          </button>
        </div>
      )}

      {pendingAction && modalCopy && (
        <ConfirmModal
          title={modalCopy.title}
          message={modalCopy.message}
          confirmLabel={processing ? 'Working...' : modalCopy.label}
          onConfirm={handleConfirmAction}
          onCancel={() => {
            if (!processing) setPendingAction(null);
          }}
        />
      )}
    </DashboardLayout>
  );
}