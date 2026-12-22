import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { buildWhatsAppUrl, SALON_CONTACT, SOCIAL_CHANNELS } from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { SocialPlatform } from '../lib/types';
import {
  cleanMultiline,
  cleanText,
  generateDocId,
  isValidEmail,
  isValidPhone,
  LIMITS,
  sanitizeEmail,
  sanitizePhone,
  SOCIAL_PLATFORMS,
} from '../lib/validation';
import { useAuth } from './AuthContext';

export function ContactSection() {
  const { user, profile, signInWithGoogle, signingIn } = useAuth();
  const [name, setName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('Instagram');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveName = name || profile?.displayName || user?.displayName || '';
  const effectiveEmail = email || profile?.email || user?.email || '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSentNotice(null);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) {
        setFormError('Please sign in with Google to save your inquiry, or message us directly on WhatsApp.');
        return;
      }
    }

    const cleanedName = cleanText(effectiveName || activeUser.displayName || '', LIMITS.nameMax);
    const cleanedPhone = sanitizePhone(phone);
    const cleanedEmail = sanitizeEmail(effectiveEmail || activeUser.email || '');
    const cleanedMessage = cleanMultiline(message, LIMITS.notesMax);

    if (!cleanedName) {
      setFormError('Please enter your name.');
      return;
    }
    if (!isValidPhone(cleanedPhone)) {
      setFormError('Please enter a valid phone or WhatsApp number.');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      const leadId = generateDocId('lead');
      await setDoc(doc(db, 'leads', leadId), {
        ownerId: activeUser.uid,
        name: cleanedName,
        phone: cleanedPhone,
        email: cleanedEmail,
        socialPlatform,
        status: 'New',
        notes: cleanedMessage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMessage('');
      setSentNotice('Thank you! Your message has been saved and our team will reach out shortly.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'leads');
      } catch (wrapped) {
        setFormError(formatUserFacingError(wrapped));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="max-w-[1200px] mx-auto px-6 scroll-mt-24">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E4E0D8]">
        <div>
          <p className="text-xs font-medium text-[#7C5A3B] mb-2">Contact Us</p>
          <h2 className="font-display text-4xl font-medium text-[#18181B]">
            Visit the salon or send a message
          </h2>
        </div>
        <a
          href={buildWhatsAppUrl('Hi Thato Hair Salon, I would like to book or ask a question.')}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp {SALON_CONTACT.phoneDisplay}
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10 items-start">
        {/* Direct Contact Details + 5 Social Media Channels */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-5 text-sm">
            <div className="flex items-start gap-3.5 pb-5 border-b border-[#E4E0D8]">
              <MapPin className="w-4 h-4 text-[#7C5A3B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#18181B] mb-1">Location</p>
                <p className="text-[#52525B]">{SALON_CONTACT.address}</p>
                <p className="text-xs text-[#71717A] mt-1">{SALON_CONTACT.hours}</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 pb-5 border-b border-[#E4E0D8]">
              <Phone className="w-4 h-4 text-[#7C5A3B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#18181B] mb-1">Phone & WhatsApp</p>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={SALON_CONTACT.phoneHref}
                    className="font-mono text-[#18181B] tabular-nums hover:text-[#7C5A3B] transition-colors"
                  >
                    {SALON_CONTACT.phoneDisplay}
                  </a>
                  <a
                    href={buildWhatsAppUrl('Hi Thato Hair Salon!')}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-[#7C5A3B] hover:underline"
                  >
                    Start WhatsApp chat
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5 pb-5 border-b border-[#E4E0D8]">
              <Mail className="w-4 h-4 text-[#7C5A3B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-[#18181B] mb-1">Email</p>
                <a
                  href={`mailto:${SALON_CONTACT.email}`}
                  className="text-[#18181B] hover:text-[#7C5A3B] transition-colors"
                >
                  {SALON_CONTACT.email}
                </a>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#18181B] mb-3">Follow & connect with us</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SOCIAL_CHANNELS.map((channel) => (
                <a
                  key={channel.id}
                  href={channel.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 px-4 py-2.5 bg-white border border-[#E4E0D8] text-xs font-medium text-[#18181B] hover:border-[#7C5A3B] hover:text-[#7C5A3B] transition-colors"
                >
                  <span className="truncate">
                    {channel.label} <span className="text-[#71717A] font-normal">· {channel.handle}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Contact Inquiry Form saved directly to Firestore leads */}
        <div className="lg:col-span-7 bg-white border border-[#E4E0D8] p-6 sm:p-8">
          <h3 className="font-display text-2xl font-medium text-[#18181B] mb-1">
            Send an inquiry
          </h3>
          <p className="text-xs text-[#52525B] mb-6">
            Every inquiry is stored securely in Cloud Firestore so our salon team can follow up promptly.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-[#52525B] mb-1">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  required
                  maxLength={LIMITS.nameMax}
                  value={effectiveName}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-medium text-[#52525B] mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  required
                  maxLength={LIMITS.phoneMax}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="060 137 5180"
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-[#52525B] mb-1">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={LIMITS.emailMax}
                  value={effectiveEmail}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-platform" className="block text-xs font-medium text-[#52525B] mb-1">
                  Where You Found Us
                </label>
                <select
                  id="contact-platform"
                  value={socialPlatform}
                  onChange={(e) => setSocialPlatform(e.target.value as SocialPlatform)}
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
              <label htmlFor="contact-message" className="block text-xs font-medium text-[#52525B] mb-1">
                Message
              </label>
              <textarea
                id="contact-message"
                rows={3}
                maxLength={LIMITS.notesMax}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what style, date, or consultation you are looking for..."
                className="w-full px-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none resize-none"
              />
            </div>

            {sentNotice && (
              <p className="text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2">
                {sentNotice}
              </p>
            )}
            {formError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={sending || signingIn}
                className="px-6 py-2.5 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {sending ? 'Sending...' : user ? 'Send Inquiry' : 'Sign in & Send Inquiry'}
              </button>
              <a
                href={`mailto:${SALON_CONTACT.email}?subject=${encodeURIComponent('Salon Inquiry — Thato Hair Salon')}`}
                className="px-4 py-2.5 text-xs font-medium text-[#52525B] hover:text-[#18181B] transition-colors"
              >
                Or email directly
              </a>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
