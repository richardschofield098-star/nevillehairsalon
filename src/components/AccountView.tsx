import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Calendar, LogOut } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { downloadAppointmentIcs, SALON_STYLISTS, TIME_SLOTS } from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Appointment, AppView, SocialPlatform } from '../lib/types';
import {
  cleanMultiline,
  cleanText,
  formatZar,
  LIMITS,
  sanitizePhone,
  SOCIAL_PLATFORMS,
} from '../lib/validation';
import { useAuth } from './AuthContext';

interface AccountViewProps {
  onNavigate: (view: AppView) => void;
  onOpenChat: () => void;
}

export function AccountView({ onNavigate, onOpenChat }: AccountViewProps) {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    signingIn,
    signInWithGoogle,
    signOut,
    refreshProfile,
  } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredStylist, setPreferredStylist] = useState(SALON_STYLISTS[0].name);
  const [preferredPlatform, setPreferredPlatform] = useState<SocialPlatform>('Instagram');
  const [socialHandle, setSocialHandle] = useState('');
  const [hairNotes, setHairNotes] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState(TIME_SLOTS[0]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setPreferredStylist(profile.preferredStylist || SALON_STYLISTS[0].name);
      setPreferredPlatform(profile.preferredPlatform || 'Instagram');
      setSocialHandle(profile.socialHandle || '');
      setHairNotes(profile.hairNotes || '');
      setNotificationsEnabled(Boolean(profile.notificationsEnabled));
    }
  }, [profile]);

  const loadAppointments = useCallback(async () => {
    if (!user) return;
    setLoadingAppts(true);
    try {
      const q = isAdmin
        ? query(collection(db, 'appointments'), limit(50))
        : query(collection(db, 'appointments'), where('userId', '==', user.uid), limit(50));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({
        ...(d.data() as Omit<Appointment, 'id'>),
        id: d.id,
      }));
      list.sort((a, b) => (b.date + b.timeSlot).localeCompare(a.date + a.timeSlot));
      setAppointments(list);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'appointments');
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setLoadingAppts(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    if (authReady && user) {
      void loadAppointments();
    } else {
      setAppointments([]);
    }
  }, [authReady, loadAppointments, user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setMessage(null);

    const cleanedName = cleanText(displayName, LIMITS.nameMax);
    if (!cleanedName) {
      setError('Display name cannot be empty.');
      return;
    }

    setSavingProfile(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        displayName: cleanedName,
        phone: sanitizePhone(phone),
        preferredStylist: cleanText(preferredStylist, LIMITS.stylistMax),
        preferredPlatform,
        socialHandle: cleanText(socialHandle, LIMITS.handleMax),
        hairNotes: cleanMultiline(hairNotes, LIMITS.notesMax),
        notificationsEnabled,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'usersPublic', user.uid), {
        displayName: cleanedName,
        preferredPlatform,
      });
      await batch.commit();
      await refreshProfile();
      setMessage('Account profile saved to Cloud Firestore.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelAppointment = async (appt: Appointment) => {
    setError(null);
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setMessage(`Appointment ${appt.referenceCode} cancelled.`);
      await loadAppointments();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `appointments/${appt.id}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    }
  };

  const handleConfirmReschedule = async (appt: Appointment) => {
    if (!newDate) return;
    setError(null);
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        date: newDate,
        timeSlot: newTime,
        status: 'rescheduled',
        updatedAt: serverTimestamp(),
      });
      setReschedulingId(null);
      setMessage(`Appointment ${appt.referenceCode} moved to ${newDate} at ${newTime}.`);
      await loadAppointments();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `appointments/${appt.id}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="h-8 w-56 bg-[#E4E0D8] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[640px] mx-auto px-6 py-20">
        <div className="bg-white border border-[#E4E0D8] p-10 text-center">
          <p className="text-xs font-medium text-[#7C5A3B] mb-2">Client Self-Service</p>
          <h1 className="font-display text-4xl font-medium text-[#18181B] mb-4">
            Manage your salon account
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed mb-8 max-w-md mx-auto">
            Sign in with Google to update your hair preferences, manage upcoming appointments, reschedule online, and continue conversations with your stylist.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void signInWithGoogle()}
            className="px-6 py-3 text-sm font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E0D8]">
        <div>
          <p className="text-xs font-medium text-[#7C5A3B] mb-1">
            Self-Managed Account <span aria-hidden="true">·</span> {user.email}
          </p>
          <h1 className="font-display text-4xl font-medium text-[#18181B]">
            Welcome, {(profile?.displayName || user.displayName || 'Guest').split(' ')[0]}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenChat}
            className="px-4 py-2 text-xs font-medium border border-[#E4E0D8] bg-white text-[#18181B] hover:border-[#7C5A3B] transition-colors cursor-pointer"
          >
            Message Salon
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {message && (
        <div className="text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-4 py-2.5">
          {message}
        </div>
      )}
      {error && (
        <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile Form */}
        <section className="lg:col-span-5 bg-white border border-[#E4E0D8] p-6 sm:p-8">
          <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-5">
            Personal Profile & Preferences
          </h2>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-[#52525B] mb-1">
                Display Name
              </label>
              <input
                id="acc-name"
                required
                maxLength={LIMITS.nameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-phone" className="block text-xs font-medium text-[#52525B] mb-1">
                Phone / WhatsApp Number
              </label>
              <input
                id="acc-phone"
                type="tel"
                maxLength={LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 82 555 0194"
                className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="acc-stylist" className="block text-xs font-medium text-[#52525B] mb-1">
                  Preferred Stylist
                </label>
                <select
                  id="acc-stylist"
                  value={preferredStylist}
                  onChange={(e) => setPreferredStylist(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                >
                  {SALON_STYLISTS.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="acc-platform" className="block text-xs font-medium text-[#52525B] mb-1">
                  How You Found Us
                </label>
                <select
                  id="acc-platform"
                  value={preferredPlatform}
                  onChange={(e) => setPreferredPlatform(e.target.value as SocialPlatform)}
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                >
                  {SOCIAL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="acc-handle" className="block text-xs font-medium text-[#52525B] mb-1">
                Social Handle (optional)
              </label>
              <input
                id="acc-handle"
                maxLength={LIMITS.handleMax}
                value={socialHandle}
                onChange={(e) => setSocialHandle(e.target.value)}
                placeholder="@yourhandle"
                className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="acc-notes" className="block text-xs font-medium text-[#52525B] mb-1">
                Hair Care Notes
              </label>
              <textarea
                id="acc-notes"
                rows={3}
                maxLength={LIMITS.notesMax}
                value={hairNotes}
                onChange={(e) => setHairNotes(e.target.value)}
                placeholder="Texture, sensitivities, or color goals..."
                className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none resize-none"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#52525B] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="accent-[#7C5A3B]"
              />
              Receive appointment reminders and seasonal studio notes
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 text-sm font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Appointments List */}
        <section className="lg:col-span-7 bg-white border border-[#E4E0D8] p-6 sm:p-8">
          <div className="flex items-center justify-between pb-3 border-b border-[#E4E0D8] mb-5">
            <h2 className="font-sans text-sm font-semibold text-[#18181B]">
              {isAdmin ? 'All Studio Appointments' : 'My Appointments'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="text-xs font-medium text-[#7C5A3B] hover:underline cursor-pointer"
            >
              Book New Visit
            </button>
          </div>

          {loadingAppts ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="h-20 bg-[#F1EFEA] animate-pulse" />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <div className="py-12 text-center">
              <Calendar className="w-6 h-6 text-[#7C5A3B] mx-auto mb-3 opacity-70" strokeWidth={1.5} />
              <p className="text-sm font-medium text-[#18181B] mb-1">No appointments yet</p>
              <p className="text-xs text-[#52525B] mb-5">
                Book your first visit online and track every upcoming reservation here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="px-4 py-2 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E0D8]">
              {appointments.map((appt) => {
                const isRescheduling = reschedulingId === appt.id;
                const locked = appt.status === 'completed' || appt.status === 'cancelled';
                return (
                  <li key={appt.id} className="py-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#71717A] mb-0.5">
                          Ref {appt.referenceCode} <span aria-hidden="true">·</span>{' '}
                          <span className="capitalize text-[#18181B] font-medium">
                            {appt.status}
                          </span>
                        </p>
                        <h3 className="text-base font-semibold text-[#18181B]">
                          {appt.serviceName}
                        </h3>
                        <p className="text-xs text-[#52525B] mt-0.5">
                          {appt.stylistName} · {appt.clientName}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <p className="font-mono text-sm font-medium text-[#18181B] tabular-nums">
                          {appt.date} · {appt.timeSlot}
                        </p>
                        <p className="font-mono text-xs text-[#71717A] tabular-nums">
                          {formatZar(appt.priceZar)} · {appt.durationMinutes} min
                        </p>
                      </div>
                    </div>

                    {isRescheduling ? (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <input
                          type="date"
                          min={new Date().toISOString().slice(0, 10)}
                          value={newDate}
                          onChange={(e) => setNewDate(e.target.value)}
                          className="px-2.5 py-1.5 text-xs border border-[#E4E0D8] font-mono tabular-nums"
                        />
                        <select
                          value={newTime}
                          onChange={(e) => setNewTime(e.target.value)}
                          className="px-2.5 py-1.5 text-xs border border-[#E4E0D8] font-mono tabular-nums"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleConfirmReschedule(appt)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#18181B] text-white cursor-pointer"
                        >
                          Save Time
                        </button>
                        <button
                          type="button"
                          onClick={() => setReschedulingId(null)}
                          className="px-2 py-1.5 text-xs text-[#52525B] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => downloadAppointmentIcs(appt)}
                          className="text-[#52525B] hover:text-[#18181B] font-medium cursor-pointer"
                        >
                          Download .ics
                        </button>
                        {!locked && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setReschedulingId(appt.id);
                                setNewDate(appt.date);
                                setNewTime(appt.timeSlot);
                              }}
                              className="text-[#7C5A3B] hover:underline font-medium cursor-pointer"
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCancelAppointment(appt)}
                              className="text-[#B91C1C] hover:underline font-medium cursor-pointer"
                            >
                              Cancel Visit
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
