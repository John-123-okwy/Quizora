import {
  collection,
  doc,
  getDocs,
  updateDoc,
  writeBatch,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from './config';
import { logActivity } from './activityLog.service';

const usersRef = collection(db, 'users');

export async function getAllUsers() {
  const q = query(usersRef, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function promoteToAdmin(targetUserId, targetUserName, actor) {
  await updateDoc(doc(db, 'users', targetUserId), { role: 'admin' });
  logActivity({
    actorId: actor.uid,
    actorRole: actor.role,
    actorName: actor.fullName,
    actorEmail: actor.email,
    action: 'Promoted user to admin',
    details: targetUserName,
  });
}

export async function demoteToUser(targetUserId, targetUserName, actor) {
  await updateDoc(doc(db, 'users', targetUserId), { role: 'user' });
  logActivity({
    actorId: actor.uid,
    actorRole: actor.role,
    actorName: actor.fullName,
    actorEmail: actor.email,
    action: 'Demoted admin to user',
    details: targetUserName,
  });
}

/**
 * Suspend or reactivate one or many users.
 * users: array of { id, fullName }
 * status: 'suspended' | 'active'
 */
export async function setUsersStatus(users, status, actor) {
  const chunks = [];
  for (let i = 0; i < users.length; i += 450) {
    chunks.push(users.slice(i, i + 450));
  }

  for (const chunk of chunks) {
    const batch = writeBatch(db);
    chunk.forEach((u) => {
      batch.update(doc(db, 'users', u.id), { status });
    });
    await batch.commit();
  }

  const names = users.slice(0, 5).map((u) => u.fullName).join(', ');
  const extra = users.length > 5 ? ` +${users.length - 5} more` : '';

  logActivity({
    actorId: actor.uid,
    actorRole: actor.role,
    actorName: actor.fullName,
    actorEmail: actor.email,
    action: status === 'suspended' ? 'Suspended user(s)' : 'Reactivated user(s)',
    details: `${users.length} user(s): ${names}${extra}`,
  });
}