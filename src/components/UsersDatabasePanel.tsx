import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Mail, MessageCircle, Pencil, Phone, Search, ShieldCheck, X } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { buildWhatsAppUrl, SALON_STYLISTS } from '../data/salonCatalog';
import {
  ADMIN_EMAIL,
  db,
  formatUserFacingError,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { SocialPlatform, UserProfile, UserPublic } from '../lib/types';
import {
  cleanMultiline,
  cleanText,
  digitsOnly,
  formatRelativeTime,
  LIMITS,
  SOCIAL_PLATFORMS,
} from '../lib/validation';

interface UsersDatabasePanelProps {
  isAdmin: boolean;
}

interface CombinedUser {
  profile: UserProfile;
  role: 'admin' | 'client';
}

export function UsersDatabasePanel({ isAdmin }: UsersDatabasePanelProps) {
  const [users, setUsers] = useState<CombinedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'All' | SocialPlatform>('All');

  const [editing, setEditing] = useState<CombinedUser | null>(null);
  const [preferredStylist, setPreferredStylist] = useState(SALON_STYLISTS[0].name);
  const [hairNotes, setHairNotes] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [profilesSnap, publicSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(150))),
        getDocs(
          query(
            collection(db, 'usersPublic'),
            where('role', 'in', ['client', 'admin']),
            limit(150),
          ),
        ),
      ]);

      const roleMap = new Map<string, 'admin' | 'client'>();
      for (const d of publicSnap.docs) {
        const pub = d.data() as UserPublic;
        roleMap.set(pub.uid, pub.role);
      }

      const combined: CombinedUser[] = profilesSnap.docs.map((d) => {
        const raw = d.data() as Partial<UserProfile>;
        const prof: UserProfile = {
          ...raw,
          uid: typeof raw.uid === 'string' ? raw.uid : d.id,
          displayName:
            typeof raw.displayName === 'string' && raw.displayName.trim()
              ? raw.displayName
              : 'Salon Guest',
          email: typeof raw.email === 'string' ? raw.email : '',
          phone: typeof raw.phone === 'string' ? raw.phone : '',
          preferredPlatform: SOCIAL_PLATFORMS.includes(raw.preferredPlatform as SocialPlatform)
            ? (raw.preferredPlatform as SocialPlatform)
            : 'Website',
          notificationsEnabled: Boolean(raw.notificationsEnabled),
          createdAt: raw.createdAt as UserProfile['createdAt'],
          updatedAt: raw.updatedAt as UserProfile['updatedAt'],
        };
        const isBootstrappedAdmin = prof.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        return {
          profile: prof,
          role: isBootstrappedAdmin ? 'admin' : roleMap.get(prof.uid) || 'client',
        };
      });

      combined.sort(
        (a, b) =>
          (typeof b.profile.createdAt?.toMillis === 'function'
            ? b.profile.createdAt.toMillis()
            : 0) -
          (typeof a.profile.createdAt?.toMillis === 'function'
            ? a.profile.createdAt.toMillis()
            : 0),
      );
      setUsers(combined);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter(({ profile, role }) => {
      const matchPlatform = platformFilter === 'All' || profile.preferredPlatform === platformFilter;
      const matchSearch =
        !q ||
        (profile.displayName || '').toLowerCase().includes(q) ||
        (profile.email || '').toLowerCase().includes(q) ||
        (profile.phone || '').toLowerCase().includes(q) ||
        (profile.socialHandle || '').toLowerCase().includes(q) ||
        role.toLowerCase().includes(q);
      return matchPlatform && matchSearch;
    });
  }, [platformFilter, searchQuery, users]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const optedIn = users.filter((u) => u.profile.notificationsEnabled).length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const joinedRecently = users.filter(
      (u) => (u.profile.createdAt?.toMillis() ?? 0) >= weekAgo,
    ).length;
    return { total, admins, optedIn, joinedRecently };
  }, [users]);

  const openEdit = (entry: CombinedUser) => {
    setEditing(entry);
    setPreferredStylist(entry.profile.preferredStylist || SALON_STYLISTS[0].name);
    setHairNotes(entry.profile.hairNotes || '');
    setNotificationsEnabled(Boolean(entry.profile.notificationsEnabled));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateDoc(doc(db, 'users', editing.profile.uid), {
        preferredStylist: cleanText(preferredStylist, LIMITS.stylistMax),
        hairNotes: cleanMultiline(hairNotes, LIMITS.notesMax),
        notificationsEnabled,
        updatedAt: serverTimestamp(),
      });
      setNotice(`Updated account record for ${editing.profile.displayName}.`);
      setEditing(null);
      await loadUsers();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${editing.profile.uid}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E4E0D8] p-10 text-center">
        <ShieldCheck className="w-6 h-6 text-[#7C5A3B] mx-auto mb-3 opacity-80" strokeWidth={1.5} />
        <h2 className="font-display text-2xl font-medium text-[#18181B] mb-2">
          Admin Access Required
        </h2>
        <p className="text-xs text-[#52525B] max-w-md mx-auto leading-relaxed">
          The full users accounts database contains private client contact records and is restricted to the salon administrator ({ADMIN_EMAIL}). Use the Account tab to self-manage your own profile.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-2.5">
          {notice}
        </div>
      )}
      {error && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5">
          {error}
        </div>
      )}

      {/* User KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E0D8] bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E4E0D8]">
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Registered Accounts</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">{stats.total}</p>
          <p className="text-xs text-[#52525B] mt-1">Stored in Firestore</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Administrators</p>
          <p className="font-mono text-3xl font-medium text-[#7C5A3B] tabular-nums">{stats.admins}</p>
          <p className="text-xs text-[#52525B] mt-1 truncate">{ADMIN_EMAIL}</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Notifications Opt-In</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">{stats.optedIn}</p>
          <p className="text-xs text-[#52525B] mt-1">Active reminders</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Joined Last 7 Days</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">
            {stats.joinedRecently}
          </p>
          <p className="text-xs text-[#52525B] mt-1">Recent sign-ups</p>
        </div>
      </section>

      {/* Search & Platform Filter */}
      <div className="bg-white border border-[#E4E0D8] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search accounts by name, email, phone, or handle..."
            aria-label="Search user accounts"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter users by social platform"
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value as 'All' | SocialPlatform)}
          className="px-3 py-2 text-xs font-medium bg-[#F9F8F6] border border-[#E4E0D8] text-[#18181B] focus:border-[#7C5A3B] focus:outline-none"
        >
          <option value="All">All Social Platforms</option>
          {SOCIAL_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Users Database Table */}
      <div className="bg-white border border-[#E4E0D8] overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 bg-[#F1EFEA] animate-pulse" />
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#52525B]">
            No registered user accounts match your search.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E4E0D8] text-[11px] font-medium text-[#71717A] bg-[#F9F8F6]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Social Source</th>
                <th className="py-3 px-4">Stylist & Prefs</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E0D8] text-sm">
              {filteredUsers.map((entry) => {
                const { profile, role } = entry;
                const phoneDigits = digitsOnly(profile.phone || '');
                return (
                  <tr key={profile.uid} className="hover:bg-[#F9F8F6]/70 transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <p className="font-medium text-[#18181B]">{profile.displayName}</p>
                      <p className="text-[11px] font-mono text-[#71717A] mt-0.5 tabular-nums">
                        Joined {formatRelativeTime(profile.createdAt?.toDate() ?? null)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs">
                      <span
                        className={
                          role === 'admin'
                            ? 'font-semibold text-[#7C5A3B]'
                            : 'text-[#52525B]'
                        }
                      >
                        {role === 'admin' ? 'Admin' : 'Client'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs space-y-0.5">
                      <p className="text-[#18181B] truncate max-w-[210px]">{profile.email}</p>
                      <p className="font-mono tabular-nums text-[#52525B]">
                        {profile.phone || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#52525B]">
                      <p className="text-[#18181B]">{profile.preferredPlatform}</p>
                      {profile.socialHandle && (
                        <p className="text-[11px] text-[#71717A]">{profile.socialHandle}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#52525B]">
                      <p className="text-[#18181B]">{profile.preferredStylist || 'Any stylist'}</p>
                      <p className="text-[11px] text-[#71717A]">
                        Reminders: {profile.notificationsEnabled ? 'On' : 'Off'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex items-center justify-end gap-1">
                        {phoneDigits.length >= 7 && (
                          <a
                            href={buildWhatsAppUrl(
                              `Hi ${(profile.displayName || 'there').trim().split(' ')[0]}, hello from Thato Hair Salon!`,
                              phoneDigits,
                            )}
                            target="_blank"
                            rel="noreferrer"
                            title="WhatsApp user"
                            className="p-1.5 text-[#52525B] hover:text-[#15803D]"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        {profile.phone && (
                          <a
                            href={`tel:${profile.phone}`}
                            title="Call user"
                            className="p-1.5 text-[#52525B] hover:text-[#18181B]"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                        <a
                          href={`mailto:${profile.email}`}
                          title="Email user"
                          className="p-1.5 text-[#52525B] hover:text-[#18181B]"
                        >
                          <Mail className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEdit(entry)}
                          title="Edit client preferences"
                          aria-label={`Edit ${profile.displayName}`}
                          className="p-1.5 text-[#52525B] hover:text-[#7C5A3B] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit User Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E0D8] w-full max-w-md p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E0D8] mb-5">
              <div>
                <h3 className="font-display text-2xl font-medium text-[#18181B]">
                  {editing.profile.displayName}
                </h3>
                <p className="text-xs text-[#71717A]">{editing.profile.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit user modal"
                className="p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="admin-user-stylist" className="block text-xs font-medium text-[#52525B] mb-1">
                  Preferred Stylist
                </label>
                <select
                  id="admin-user-stylist"
                  value={preferredStylist}
                  onChange={(e) => setPreferredStylist(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                >
                  {SALON_STYLISTS.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="admin-user-notes" className="block text-xs font-medium text-[#52525B] mb-1">
                  Client Hair Notes
                </label>
                <textarea
                  id="admin-user-notes"
                  rows={3}
                  maxLength={LIMITS.notesMax}
                  value={hairNotes}
                  onChange={(e) => setHairNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none resize-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#52525B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="accent-[#7C5A3B]"
                />
                Reminders and salon notes enabled
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-sm text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
