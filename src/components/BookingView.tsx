import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, Check, Clock, Download, MessageCircle } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  buildWhatsAppUrl,
  downloadAppointmentIcs,
  SALON_SERVICES,
  SALON_STYLISTS,
  TIME_SLOTS,
} from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Appointment, AppView } from '../lib/types';
import {
  cleanMultiline,
  cleanText,
  formatZar,
  generateDocId,
  generateReferenceCode,
  isValidEmail,
  isValidPhone,
  LIMITS,
  sanitizeEmail,
  sanitizePhone,
} from '../lib/validation';
import { useAuth } from './AuthContext';

interface BookingViewProps {
  initialServiceId?: string;
  onNavigate: (view: AppView) => void;
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function BookingView({ initialServiceId, onNavigate }: BookingViewProps) {
  const { user, profile, signInWithGoogle, signingIn } = useAuth();

  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId && SALON_SERVICES.some((s) => s.id === initialServiceId)
      ? initialServiceId
      : SALON_SERVICES[0].id,
  );
  const [stylistName, setStylistName] = useState(profile?.preferredStylist || SALON_STYLISTS[0].name);
  const [date, setDate] = useState(getTomorrowIso());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [clientName, setClientName] = useState(profile?.displayName || user?.displayName || '');
  const [clientEmail, setClientEmail] = useState(profile?.email || user?.email || '');
  const [clientPhone, setClientPhone] = useState(profile?.phone || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const selectedService = useMemo(
    () => SALON_SERVICES.find((s) => s.id === selectedServiceId) || SALON_SERVICES[0],
    [selectedServiceId],
  );

  const effectiveName = clientName || profile?.displayName || user?.displayName || '';
  const effectiveEmail = clientEmail || profile?.email || user?.email || '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) {
        setFormError('Please sign in with Google to confirm your appointment.');
        return;
      }
    }

    const name = cleanText(effectiveName || activeUser.displayName || '', LIMITS.nameMax);
    const email = sanitizeEmail(effectiveEmail || activeUser.email || '');
    const phone = sanitizePhone(clientPhone);
    const cleanNote = cleanMultiline(notes, LIMITS.notesMax);

    if (!name) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!isValidPhone(phone)) {
      setFormError('Please enter a reachable phone number (at least 5 characters).');
      return;
    }
    if (!date) {
      setFormError('Please select a preferred appointment date.');
      return;
    }

    const apptId = generateDocId('appt');
    const referenceCode = generateReferenceCode();
    const payload = {
      userId: activeUser.uid,
      clientName: name,
      clientEmail: email,
      clientPhone: phone,
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      stylistName,
      priceZar: selectedService.priceZar,
      durationMinutes: selectedService.durationMinutes,
      date,
      timeSlot,
      status: 'confirmed' as const,
      notes: cleanNote,
      referenceCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'appointments', apptId), payload);
      setConfirmed({
        ...(payload as unknown as Appointment),
        id: apptId,
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, `appointments/${apptId}`);
      } catch (wrapped) {
        setFormError(formatUserFacingError(wrapped));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    const shareText = `Hi Thato Hair Salon, my booking ${confirmed.referenceCode} for ${confirmed.serviceName} with ${confirmed.stylistName} is confirmed for ${confirmed.date} at ${confirmed.timeSlot}.`;
    return (
      <div className="max-w-[760px] mx-auto px-6 py-16">
        <div className="bg-white border border-[#E4E0D8] p-8 sm:p-12">
          <div className="w-11 h-11 bg-[#F1EFEA] text-[#7C5A3B] flex items-center justify-center mb-6">
            <Check className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium text-[#7C5A3B] mb-2">
            Booking Confirmed · Ref {confirmed.referenceCode}
          </p>
          <h1 className="font-display text-4xl font-medium text-[#18181B] mb-4">
            We look forward to welcoming you, {confirmed.clientName.split(' ')[0]}.
          </h1>
          <p className="text-sm text-[#52525B] mb-8">
            Your appointment is saved to Cloud Firestore under your account. You can reschedule or cancel anytime from your Account page.
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 py-6 border-t border-b border-[#E4E0D8] text-sm mb-8">
            <div>
              <dt className="text-xs text-[#71717A] mb-1">Service</dt>
              <dd className="font-medium text-[#18181B]">{confirmed.serviceName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#71717A] mb-1">Stylist</dt>
              <dd className="font-medium text-[#18181B]">{confirmed.stylistName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#71717A] mb-1">Date & Time</dt>
              <dd className="font-mono text-[#18181B] tabular-nums">
                {confirmed.date} · {confirmed.timeSlot}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#71717A] mb-1">Total Estimate</dt>
              <dd className="font-mono text-[#18181B] tabular-nums">
                {formatZar(confirmed.priceZar)} · {confirmed.durationMinutes} min
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => downloadAppointmentIcs(confirmed)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Add to Calendar
            </button>
            <a
              href={buildWhatsAppUrl(shareText)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#E4E0D8] text-[#18181B] hover:border-[#7C5A3B] hover:text-[#7C5A3B] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Share via WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="px-4 py-2.5 text-sm font-medium text-[#52525B] hover:text-[#18181B] transition-colors cursor-pointer"
            >
              Manage in Account
            </button>
            <button
              type="button"
              onClick={() => setConfirmed(null)}
              className="px-4 py-2.5 text-sm font-medium text-[#7C5A3B] hover:underline cursor-pointer"
            >
              Book Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-12">
      <div className="max-w-2xl mb-10">
        <p className="text-xs font-medium text-[#7C5A3B] mb-2">Appointments & Scheduling</p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#18181B] mb-3">
          Reserve your chair
        </h1>
        <p className="text-[15px] text-[#52525B] leading-relaxed">
          Select a service, preferred stylist, and time slot. Every confirmed reservation is saved to your personal account for easy rescheduling.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Service, Stylist, Date & Time */}
        <div className="lg:col-span-7 space-y-10">
          {/* Step 1: Services */}
          <section>
            <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-5">
              01. Choose a service
            </h2>
            <div className="divide-y divide-[#E4E0D8] border-b border-[#E4E0D8]">
              {SALON_SERVICES.map((service) => {
                const selected = service.id === selectedServiceId;
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => setSelectedServiceId(service.id)}
                    className={`w-full text-left py-4 px-4 flex items-start justify-between gap-6 transition-colors cursor-pointer ${
                      selected ? 'bg-white border-r-2 border-r-[#7C5A3B]' : 'hover:bg-[#F1EFEA]/60'
                    }`}
                  >
                    <div>
                      <p className="text-xs text-[#71717A] mb-0.5">
                        {service.category} · {service.durationMinutes} min
                      </p>
                      <p className="text-sm font-semibold text-[#18181B]">{service.name}</p>
                      <p className="text-xs text-[#52525B] mt-1 leading-relaxed">{service.summary}</p>
                    </div>
                    <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums shrink-0 pt-1">
                      {formatZar(service.priceZar)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Stylist */}
          <section>
            <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-5">
              02. Preferred stylist
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {SALON_STYLISTS.map((stylist) => {
                const selected = stylistName === stylist.name;
                return (
                  <button
                    key={stylist.id}
                    type="button"
                    onClick={() => setStylistName(stylist.name)}
                    className={`text-left p-4 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white border-[#7C5A3B]'
                        : 'bg-[#F9F8F6] border-[#E4E0D8] hover:border-[#7C5A3B]/50'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#18181B]">{stylist.name}</p>
                    <p className="text-xs text-[#7C5A3B] mt-0.5">{stylist.title}</p>
                    <p className="text-xs text-[#52525B] mt-2 leading-relaxed">{stylist.specialty}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Date & Time */}
          <section>
            <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-5">
              03. Date & time slot
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label htmlFor="booking-date" className="block text-xs font-medium text-[#52525B] mb-2">
                  Preferred Date
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="booking-date"
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 text-sm bg-white border border-[#E4E0D8] text-[#18181B] font-mono tabular-nums focus:border-[#7C5A3B] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-[#52525B] mb-2">Available Times</p>
                <div className="grid grid-cols-4 gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const active = timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`py-2 text-xs font-mono tabular-nums border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#18181B] border-[#E4E0D8] hover:border-[#7C5A3B]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Sticky Summary & Client Details */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E4E0D8] p-6 sm:p-8 space-y-6">
          <div className="pb-5 border-b border-[#E4E0D8]">
            <p className="text-xs text-[#7C5A3B] font-medium mb-1">Reservation Summary</p>
            <h3 className="text-xl font-semibold text-[#18181B]">{selectedService.name}</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#52525B] mt-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {selectedService.durationMinutes} min
              </span>
              <span aria-hidden="true">·</span>
              <span>{stylistName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {date} {timeSlot}
              </span>
            </div>
            <p className="font-mono text-2xl font-medium text-[#18181B] tabular-nums mt-4">
              {formatZar(selectedService.priceZar)}
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Full Name
              </label>
              <input
                id="client-name"
                type="text"
                required
                maxLength={LIMITS.nameMax}
                value={effectiveName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Kgomotso Molefe"
                className="w-full px-3 py-2.5 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="client-email" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Email Address
              </label>
              <input
                id="client-email"
                type="email"
                required
                maxLength={LIMITS.emailMax}
                value={effectiveEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2.5 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="client-phone" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Phone / WhatsApp Number
              </label>
              <input
                id="client-phone"
                type="tel"
                required
                maxLength={LIMITS.phoneMax}
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+27 82 555 0194"
                className="w-full px-3 py-2.5 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="client-notes" className="block text-xs font-medium text-[#52525B] mb-1.5">
                Hair Texture or Prep Notes (optional)
              </label>
              <textarea
                id="client-notes"
                rows={3}
                maxLength={LIMITS.notesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share desired length, color inspiration, or scalp sensitivities..."
                className="w-full px-3 py-2.5 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none resize-none"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || signingIn}
            className="w-full py-3 px-6 text-sm font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Saving Reservation...'
              : user
                ? 'Confirm Appointment'
                : 'Sign in with Google & Confirm'}
          </button>

          {!user && (
            <p className="text-xs text-[#71717A] text-center leading-relaxed">
              Google Sign-In creates your private salon account so you can reschedule or cancel anytime.
            </p>
          )}
        </aside>
      </form>
    </div>
  );
}
