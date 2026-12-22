import { ArrowUpRight } from 'lucide-react';
import { buildWhatsAppUrl, SALON_CONTACT } from '../data/salonCatalog';
import type { AppView } from '../lib/types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#E4E0D8] bg-white mt-16">
      <div className="max-w-[1200px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
        <div className="md:col-span-2">
          <p className="font-display text-2xl font-semibold text-[#18181B] mb-2">
            Thato Hair Salon
          </p>
          <p className="text-xs text-[#52525B] leading-relaxed max-w-sm">
            {SALON_CONTACT.address}
            <br />
            {SALON_CONTACT.hours}
            <br />
            {SALON_CONTACT.phoneDisplay} · {SALON_CONTACT.email}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#18181B] mb-3">Explore</p>
          <ul className="space-y-2 text-xs text-[#52525B]">
            <li>
              <button type="button" onClick={() => onNavigate('book')} className="hover:text-[#18181B] cursor-pointer">
                Book Appointment
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('blog')} className="hover:text-[#18181B] cursor-pointer">
                Hair Care Blog
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-[#18181B] cursor-pointer">
                Leads Dashboard
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('account')} className="hover:text-[#18181B] cursor-pointer">
                Client Account
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onNavigate('home');
                  window.setTimeout(() => {
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
                  }, 120);
                }}
                className="hover:text-[#18181B] cursor-pointer"
              >
                Contact Us
              </button>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#18181B] mb-3">Social Channels</p>
          <ul className="space-y-2 text-xs text-[#52525B]">
            <li>
              <a href={SALON_CONTACT.facebookUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                Facebook <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href={SALON_CONTACT.xUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                X <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href={SALON_CONTACT.instagramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                Instagram <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href={SALON_CONTACT.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                LinkedIn <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href={SALON_CONTACT.tiktokUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                TikTok <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
            <li>
              <a href={buildWhatsAppUrl('Hi Thato Hair Salon!')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#18181B]">
                WhatsApp <ArrowUpRight className="w-3 h-3" />
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E4E0D8] py-4 px-6 text-center text-[11px] text-[#71717A]">
        © {new Date().getFullYear()} Thato Hair Salon. All rights reserved.
      </div>
    </footer>
  );
}
