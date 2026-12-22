import type { Appointment, BlogPost, SalonService, Stylist } from '../lib/types';

export const SALON_IMAGES = {
  hero: '/src/assets/images/hero_thato_salon_1797780413772.jpg',
  silkPress: '/src/assets/images/service_silk_press_1797780414697.jpg',
  braids: '/src/assets/images/service_braids_editorial_1797780413427.jpg',
  color: '/src/assets/images/service_color_balayage_1797780413349.jpg',
  ritual: '/src/assets/images/blog_hair_care_ritual_1797780416516.jpg',
  founder: '/src/assets/images/stylist_portrait_thato_1797780415550.jpg',
} as const;

export const SALON_CONTACT = {
  name: 'Thato Hair Salon',
  phoneDisplay: '060 137 5180',
  phoneHref: 'tel:+27601375180',
  whatsappDigits: '27601375180',
  email: 'thatohairs@gmail.com',
  address: 'Rosebank, Johannesburg, 0001',
  hours: 'Tue – Sat: 08:30 – 18:30 · Sun: 09:30 – 15:00',
  instagramHandle: '@thatohairsalon',
  instagramUrl: 'https://instagram.com/thatohairsalon',
  tiktokHandle: '@thatohairsalon',
  tiktokUrl: 'https://tiktok.com/@thatohairsalon',
  facebookUrl: 'https://facebook.com/thatohairsalon',
  linkedinUrl: 'https://linkedin.com/company/thatohairsalon',
  pinterestUrl: 'https://pinterest.com/thatohairsalon',
  xUrl: 'https://x.com/thatohairsalon',
} as const;

export const SOCIAL_CHANNELS = [
  { id: 'facebook', label: 'Facebook', handle: 'Thato Hair Salon', url: SALON_CONTACT.facebookUrl },
  { id: 'x', label: 'X', handle: '@thatohairsalon', url: SALON_CONTACT.xUrl },
  { id: 'instagram', label: 'Instagram', handle: '@thatohairsalon', url: SALON_CONTACT.instagramUrl },
  { id: 'linkedin', label: 'LinkedIn', handle: 'Thato Hair Salon', url: SALON_CONTACT.linkedinUrl },
  { id: 'tiktok', label: 'TikTok', handle: '@thatohairsalon', url: SALON_CONTACT.tiktokUrl },
] as const;

export function buildWhatsAppUrl(message: string, phoneDigits: string = SALON_CONTACT.whatsappDigits): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

export const SALON_SERVICES: readonly SalonService[] = [
  {
    id: 'silk-press-ritual',
    name: 'Signature Silk Press',
    category: 'Natural Hair',
    durationMinutes: 90,
    priceZar: 680,
    summary: 'Deep steam hydration cleanse, tension blow-dry, and mirror-gloss press finished with cold-pressed baobab serum.',
    image: SALON_IMAGES.silkPress,
    featured: true,
  },
  {
    id: 'knotless-braids',
    name: 'Sculpted Knotless Braids',
    category: 'Protective Styles',
    durationMinutes: 240,
    priceZar: 1150,
    summary: 'Featherlight waist-length parting designed to protect delicate hairlines with zero scalp tension.',
    image: SALON_IMAGES.braids,
    featured: true,
  },
  {
    id: 'dimensional-balayage',
    name: 'Espresso & Honey Balayage',
    category: 'Color',
    durationMinutes: 180,
    priceZar: 1850,
    summary: 'Hand-painted sunlit tones, bond-rebuilding gloss treatment, and soft architectural blowout.',
    image: SALON_IMAGES.color,
    featured: true,
  },
  {
    id: 'scalp-detox-treatment',
    name: 'Botanical Scalp Detox',
    category: 'Treatment',
    durationMinutes: 60,
    priceZar: 540,
    summary: 'Micro-mist exfoliation, lymphatic scalp massage, and strengthening protein-moisture mask.',
    image: SALON_IMAGES.ritual,
  },
  {
    id: 'precision-cut-style',
    name: 'Tailored Cut & Finish',
    category: 'Styling',
    durationMinutes: 75,
    priceZar: 620,
    summary: 'Face-framing dry or wet cut engineered around natural curl pattern, density, and daily ease.',
  },
  {
    id: 'bridal-editorial-suite',
    name: 'Bridal & Editorial Styling',
    category: 'Occasion',
    durationMinutes: 120,
    priceZar: 1450,
    summary: 'Custom consultation trial and on-the-day styling tailored for weddings, shoots, and formal evenings.',
  },
];

export const SALON_STYLISTS: readonly Stylist[] = [
  {
    id: 'thato-mokoena',
    name: 'Thato Mokoena',
    title: 'Founder & Master Stylist',
    specialty: 'Silk press, precision cuts & healthy hair recovery',
    experienceYears: 12,
    image: SALON_IMAGES.founder,
  },
  {
    id: 'lerato-khumalo',
    name: 'Lerato Khumalo',
    title: 'Senior Protective Stylist',
    specialty: 'Knotless braids, cornrow geometry & loc styling',
    experienceYears: 9,
  },
  {
    id: 'zanele-dlamini',
    name: 'Zanele Dlamini',
    title: 'Lead Colorist',
    specialty: 'Dimensional balayage, gloss toning & bond care',
    experienceYears: 8,
  },
];

export const TIME_SLOTS: readonly string[] = [
  '09:00',
  '10:00',
  '11:00',
  '12:30',
  '14:00',
  '15:30',
  '16:30',
];

export const EDITORIAL_BLOG_POSTS: readonly BlogPost[] = [
  {
    id: 'editorial-humidity-proof-silk-press',
    authorId: 'thato-salon-editorial',
    authorName: 'Thato Mokoena',
    title: 'How to Keep a Silk Press Luminous Through Johannesburg Weather',
    excerpt:
      'Moisture balance starts at the shampoo bowl. Learn the exact three-step routine we use to keep heat-styled hair fluid without reverting.',
    content: `A lasting silk press has very little to do with extreme flat-iron temperature. Inside the studio, every press begins with a gentle clarifying cleanse followed by a deeply humectant-free hydration mask under warm micro-mist.

When the hair fiber is thoroughly nourished before tension drying, it requires only a single pass at a moderate temperature to achieve mirror sheen and natural movement.

At home, swap heavy coconut or castor oils for two drops of lightweight baobab or marula serum smoothed strictly along the mid-lengths and ends. At night, wrap the hair clockwise around the head with a silk scarf so natural crown volume stays intact from Tuesday through Sunday.`,
    category: 'Hair Care',
    readMinutes: 4,
    coverImage: SALON_IMAGES.silkPress,
    published: true,
    publishedDateLabel: 'March 2026',
    isEditorial: true,
  },
  {
    id: 'editorial-knotless-prep-checklist',
    authorId: 'thato-salon-editorial',
    authorName: 'Lerato Khumalo',
    title: 'Preparing Your Scalp and Ends Before Knotless Braids',
    excerpt:
      'Great protective styling should leave your hair healthier on takedown day than the morning you sat in the chair.',
    content: `The week before a protective style appointment matters just as much as the installation itself. We recommend scheduling a clarifying wash and a light protein-moisture treatment three days prior so your strands stay elastic under braiding extensions.

Avoid applying dense butter or grease to your roots on the morning of your visit. Clean, softly stretched hair allows neat partings without product buildup collecting along the base of each braid.

Once installed, mist your scalp lightly twice a week with botanical rosewater and seal only the hairline lightly to avoid tension and premature frizz.`,
    category: 'Protective Styles',
    readMinutes: 5,
    coverImage: SALON_IMAGES.braids,
    published: true,
    publishedDateLabel: 'February 2026',
    isEditorial: true,
  },
  {
    id: 'editorial-dimensional-color-care',
    authorId: 'thato-salon-editorial',
    authorName: 'Zanele Dlamini',
    title: 'Maintaining Warm Honey and Espresso Tones Without Brassiness',
    excerpt:
      'Hand-painted balayage grows out gracefully when supported by sulfate-free cleansing and eight-week gloss refreshes.',
    content: `Rich caramel and honey tones look most refined when the underlying hair cuticle stays smooth and light-reflective. After any lifting service, we seal the strand with a bond-rebuilding demi-permanent gloss that neutralizes warmth and restores bounce.

Turn the shower temperature down slightly during washes and limit clarifying shampoo strictly to once a month. Between full color sessions, a quick 30-minute salon gloss brings brightness back without adding cumulative damage.`,
    category: 'Color Guide',
    readMinutes: 4,
    coverImage: SALON_IMAGES.color,
    published: true,
    publishedDateLabel: 'January 2026',
    isEditorial: true,
  },
  {
    id: 'editorial-botanical-scalp-ritual',
    authorId: 'thato-salon-editorial',
    authorName: 'Thato Mokoena',
    title: 'Inside Our Rosebank Botanical Scalp Detox Ritual',
    excerpt:
      'Why treating the scalp like facial skin unlocks stronger density, natural shine, and longer intervals between wash days.',
    content: `Healthy hair starts beneath the surface. Hard water minerals, urban dust, and styling gels gradually form a barrier around follicles that blocks moisture absorption and dulls shine.

Our sixty-minute Botanical Scalp Detox combines warm steam infusion, gentle enzymatic exfoliation, and a slow lymphatic massage designed to stimulate circulation and release tension. Clients notice lighter roots and softer curls immediately after the very first session.`,
    category: 'Salon News',
    readMinutes: 3,
    coverImage: SALON_IMAGES.ritual,
    published: true,
    publishedDateLabel: 'January 2026',
    isEditorial: true,
  },
];

export function downloadAppointmentIcs(appointment: Appointment): void {
  const [year, month, day] = appointment.date.split('-').map(Number);
  const [hour, minute] = appointment.timeSlot.split(':').map(Number);
  const start = new Date(year, month - 1, day, hour, minute);
  const end = new Date(start.getTime() + appointment.durationMinutes * 60_000);

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thato Hair Salon//Booking Portal//EN',
    'BEGIN:VEVENT',
    `UID:${appointment.referenceCode}@thatohairsalon.co.za`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${appointment.serviceName} — Thato Hair Salon`,
    `DESCRIPTION:Stylist: ${appointment.stylistName} | Ref: ${appointment.referenceCode}`,
    `LOCATION:${SALON_CONTACT.address}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `thato-salon-${appointment.referenceCode}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
