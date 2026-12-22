import { ArrowUpRight, MessageCircle, Share2 } from 'lucide-react';
import {
  buildWhatsAppUrl,
  SALON_CONTACT,
  SALON_IMAGES,
  SALON_SERVICES,
  SOCIAL_CHANNELS,
} from '../data/salonCatalog';
import type { AppView } from '../lib/types';
import { formatZar } from '../lib/validation';
import { ContactSection } from './ContactSection';
import { SafeImage } from './SafeImage';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onBookService: (serviceId: string) => void;
  onOpenChat: () => void;
}

export function HomeView({ onNavigate, onBookService, onOpenChat }: HomeViewProps) {
  const featuredServices = SALON_SERVICES.filter((service) => service.featured);

  const shareStudio = async () => {
    const shareText = 'Discover Thato Hair Salon in Rosebank — modern hair artistry, protective styling, and online booking.';
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Thato Hair Salon',
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch {
        // Fallback silently to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${window.location.href}`);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  return (
    <div className="space-y-24 pb-20">
      {/* Hero Split Section */}
      <section className="max-w-[1200px] mx-auto px-6 pt-10 md:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#7C5A3B] mb-5">
                Rosebank, Johannesburg · Est. 2018
              </p>
              <h1 className="font-display text-[clamp(2.6rem,4.4vw,4rem)] leading-[1.06] font-medium text-[#18181B] tracking-tight mb-6">
                Modern hair rituals shaped around your natural texture.
              </h1>
              <p className="text-[15px] leading-relaxed text-[#52525B] max-w-[44ch] mb-8">
                A calm, daylight-filled salon dedicated to healthy silk presses, tension-free knotless braids, and luminous dimensional color. Reserve online in under a minute.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="px-6 py-3 text-sm font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Book an Appointment
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('blog')}
                  className="px-5 py-3 text-sm font-medium text-[#18181B] border-b border-[#18181B] hover:text-[#7C5A3B] hover:border-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Read the Journal
                </button>
              </div>
            </div>

            <div className="mt-12 pt-6 border-t border-[#E4E0D8] grid grid-cols-2 gap-6 text-xs text-[#52525B]">
              <div>
                <p className="text-[#18181B] font-semibold mb-1">Studio Hours</p>
                <p className="leading-relaxed">{SALON_CONTACT.hours}</p>
              </div>
              <div>
                <p className="text-[#18181B] font-semibold mb-1">Find Us</p>
                <p className="leading-relaxed">{SALON_CONTACT.address}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="w-full h-[360px] sm:h-[460px] lg:h-full lg:min-h-[520px] overflow-hidden bg-[#F1EFEA]">
              <SafeImage
                src={SALON_IMAGES.hero}
                alt="Sunlit interior of Thato Hair Salon with arched brass mirrors and white oak chairs"
                fallbackLabel="Thato Hair Salon Studio"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width Studio Proof Strip below Hero Split */}
        <div className="mt-10 pt-8 border-t border-[#E4E0D8] grid grid-cols-2 md:grid-cols-4 gap-8">
          <div>
            <p className="font-mono text-2xl font-medium text-[#18181B] tabular-nums">12+</p>
            <p className="text-xs text-[#52525B] mt-1">Years of master styling</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#18181B] tabular-nums">4,800</p>
            <p className="text-xs text-[#52525B] mt-1">Appointments completed since 2018</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#18181B] tabular-nums">6</p>
            <p className="text-xs text-[#52525B] mt-1">Signature care & styling rituals</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#18181B] tabular-nums">Same Day</p>
            <p className="text-xs text-[#52525B] mt-1">Direct studio chat & confirmations</p>
          </div>
        </div>
      </section>

      {/* Featured Services Collection */}
      <section className="max-w-[1200px] mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E4E0D8]">
          <div>
            <p className="text-xs font-medium text-[#7C5A3B] mb-2">Signature Menu</p>
            <h2 className="font-display text-4xl font-medium text-[#18181B]">
              Services crafted for longevity
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('book')}
            className="text-sm font-medium text-[#18181B] hover:text-[#7C5A3B] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all 6 services <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10">
          {featuredServices.map((service) => (
            <article key={service.id} className="group flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-[#F1EFEA] mb-5">
                <SafeImage
                  src={service.image}
                  alt={service.name}
                  fallbackLabel={service.name}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </div>
              <p className="text-xs text-[#71717A] mb-1.5">
                {service.category} <span aria-hidden="true">·</span> {service.durationMinutes} min
              </p>
              <div className="flex items-baseline justify-between gap-4 mb-2">
                <h3 className="text-lg font-semibold text-[#18181B]">{service.name}</h3>
                <span className="font-mono text-sm font-medium text-[#18181B] tabular-nums shrink-0">
                  {formatZar(service.priceZar)}
                </span>
              </div>
              <p className="text-sm text-[#52525B] leading-relaxed mb-5 flex-1">{service.summary}</p>
              <button
                type="button"
                onClick={() => onBookService(service.id)}
                className="self-start text-sm font-medium text-[#18181B] border-b border-[#E4E0D8] hover:border-[#7C5A3B] hover:text-[#7C5A3B] pb-0.5 transition-colors cursor-pointer"
              >
                Reserve this ritual
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Founder Story & Social Media Hub */}
      <section className="max-w-[1200px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch bg-white border border-[#E4E0D8]">
          <div className="lg:col-span-5 bg-[#F1EFEA] min-h-[380px]">
            <SafeImage
              src={SALON_IMAGES.founder}
              alt="Thato Mokoena, founder and master stylist at Thato Hair Salon"
              fallbackLabel="Thato Mokoena"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#7C5A3B] mb-3">The Atelier & Social Community</p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#18181B] mb-5">
                Every appointment begins with scalp health and an honest conversation.
              </h2>
              <p className="text-[15px] text-[#52525B] leading-relaxed mb-6">
                Founded by master stylist Thato Mokoena, our studio combines calm editorial hospitality with personalized hair recovery. Follow our daily transformations across social media, message us directly on WhatsApp, or open live chat to ask about styling prep.
              </p>
              <blockquote className="text-sm text-[#18181B] leading-relaxed border-t border-b border-[#E4E0D8] py-5 mb-8">
                “I walked in with heat-damaged ends from years of rushing. Two Silk Press recovery sessions later, my curls bounced back and I can book every visit online in seconds.”
                <footer className="text-xs text-[#71717A] mt-2">
                  Naledi Sithole · Client since 2022 · Johannesburg
                </footer>
              </blockquote>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#18181B] mb-4">Connect on social channels</p>
              <div className="flex flex-wrap items-center gap-2.5">
                {SOCIAL_CHANNELS.map((channel) => (
                  <a
                    key={channel.id}
                    href={channel.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F9F8F6] border border-[#E4E0D8] text-[#18181B] hover:border-[#7C5A3B] hover:text-[#7C5A3B] transition-colors whitespace-nowrap shrink-0"
                  >
                    {channel.label}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                ))}
                <a
                  href={buildWhatsAppUrl('Hi Thato Hair Salon, I would love to inquire about an appointment.')}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F9F8F6] border border-[#E4E0D8] text-[#18181B] hover:border-[#7C5A3B] hover:text-[#7C5A3B] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp {SALON_CONTACT.phoneDisplay}
                </a>
                <button
                  type="button"
                  onClick={onOpenChat}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Live Chat
                </button>
                <button
                  type="button"
                  onClick={shareStudio}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Contact Us Section */}
      <ContactSection />
    </div>
  );
}
