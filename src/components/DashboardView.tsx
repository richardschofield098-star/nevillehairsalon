import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { buildWhatsAppUrl } from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Lead, LeadStatus, SocialPlatform, UserPublic } from '../lib/types';
import {
  cleanMultiline,
  cleanText,
  digitsOnly,
  formatRelativeTime,
  generateDocId,
  isValidEmail,
  isValidPhone,
  LEAD_STATUSES,
  LIMITS,
  sanitizeEmail,
  sanitizePhone,
  SOCIAL_PLATFORMS,
} from '../lib/validation';
import { useAuth } from './AuthContext';
import { UsersDatabasePanel } from './UsersDatabasePanel';

const STATUS_STYLE: Record<LeadStatus, string> = {
  New: 'text-[#7C5A3B] font-semibold',
  Contacted: 'text-[#1D4ED8] font-semibold',
  Booked: 'text-[#15803D] font-semibold',
  Converted: 'text-[#18181B] font-semibold',
};

const SAMPLE_LEADS: readonly {
  name: string;
  phone: string;
  email: string;
  socialPlatform: SocialPlatform;
  status: LeadStatus;
  notes: string;
}[] = [
  {
    name: 'Amahle Nkosi',
    phone: '+27 82 419 3082',
    email: 'amahle.nkosi@example.com',
    socialPlatform: 'Instagram',
    status: 'New',
    notes: 'Inquired about waist-length knotless braids for next Friday.',
  },
  {
    name: 'Tshepiso Molefe',
    phone: '+27 73 842 1190',
    email: 'tshepiso.m@example.com',
    socialPlatform: 'TikTok',
    status: 'Contacted',
    notes: 'Saw our Silk Press reel. Sent morning availability on WhatsApp.',
  },
  {
    name: 'Karabo Phiri',
    phone: '+27 84 610 5521',
    email: 'karabo.phiri@example.com',
    socialPlatform: 'WhatsApp',
    status: 'Booked',
    notes: 'Requested Botanical Scalp Detox followed by trim.',
  },
  {
    name: 'Nokuthula Zulu',
    phone: '+27 71 394 8812',
    email: 'nokuthula.z@example.com',
    socialPlatform: 'Facebook',
    status: 'Contacted',
    notes: 'Interested in bridal hair consultation for June wedding.',
  },
  {
    name: 'Palesa Mahlangu',
    phone: '+27 83 227 9043',
    email: 'palesa.m@example.com',
    socialPlatform: 'Pinterest',
    status: 'Converted',
    notes: 'Completed Espresso & Honey Balayage session.',
  },
];

export function DashboardView() {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [recentMembers, setRecentMembers] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'leads' | 'users'>('leads');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | LeadStatus>('All');
  const [platformFilter, setPlatformFilter] = useState<'All' | SocialPlatform>('All');

  // Lead Form state (create or edit)
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [socialPlatform, setSocialPlatform] = useState<SocialPlatform>('Instagram');
  const [status, setStatus] = useState<LeadStatus>('New');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadDashboardData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoading(true);
    setError(null);
    try {
      const leadsQuery = isAdmin
        ? query(collection(db, 'leads'), limit(150))
        : query(collection(db, 'leads'), where('ownerId', '==', user.uid), limit(150));

      const membersQuery = query(
        collection(db, 'usersPublic'),
        where('role', 'in', ['client', 'admin']),
        limit(20),
      );

      const [leadsSnap, membersSnap] = await Promise.all([
        getDocs(leadsQuery),
        getDocs(membersQuery),
      ]);

      const loadedLeads: Lead[] = leadsSnap.docs.map((d) => {
        const raw = d.data() as Partial<Lead>;
        return {
          ...raw,
          id: d.id,
          ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : user.uid,
          name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Unnamed Lead',
          phone: typeof raw.phone === 'string' ? raw.phone : '',
          email: typeof raw.email === 'string' ? raw.email : '',
          socialPlatform: SOCIAL_PLATFORMS.includes(raw.socialPlatform as SocialPlatform)
            ? (raw.socialPlatform as SocialPlatform)
            : 'Website',
          status: LEAD_STATUSES.includes(raw.status as LeadStatus)
            ? (raw.status as LeadStatus)
            : 'New',
          notes: typeof raw.notes === 'string' ? raw.notes : '',
          createdAt: raw.createdAt as Lead['createdAt'],
          updatedAt: raw.updatedAt as Lead['updatedAt'],
        };
      });
      loadedLeads.sort(
        (a, b) =>
          (typeof b.createdAt?.toMillis === 'function' ? b.createdAt.toMillis() : 0) -
          (typeof a.createdAt?.toMillis === 'function' ? a.createdAt.toMillis() : 0),
      );
      setLeads(loadedLeads);

      const loadedMembers: UserPublic[] = membersSnap.docs.map((d) => {
        const raw = d.data() as Partial<UserPublic>;
        return {
          ...raw,
          uid: typeof raw.uid === 'string' ? raw.uid : d.id,
          displayName:
            typeof raw.displayName === 'string' && raw.displayName.trim()
              ? raw.displayName
              : 'Salon Member',
          preferredPlatform: SOCIAL_PLATFORMS.includes(raw.preferredPlatform as SocialPlatform)
            ? (raw.preferredPlatform as SocialPlatform)
            : 'Website',
          role: raw.role === 'admin' ? 'admin' : 'client',
          joinedAt: raw.joinedAt as UserPublic['joinedAt'],
        };
      });
      loadedMembers.sort(
        (a, b) =>
          (typeof b.joinedAt?.toMillis === 'function' ? b.joinedAt.toMillis() : 0) -
          (typeof a.joinedAt?.toMillis === 'function' ? a.joinedAt.toMillis() : 0),
      );
      setRecentMembers(loadedMembers);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'leads');
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setLoading(false);
    }
  }, [authReady, isAdmin, user]);

  useEffect(() => {
    if (authReady && user) {
      void loadDashboardData();
    } else {
      setLeads([]);
      setRecentMembers([]);
    }
  }, [authReady, loadDashboardData, user]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const resetForm = () => {
    setEditingLead(null);
    setName('');
    setPhone('');
    setEmail('');
    setSocialPlatform('Instagram');
    setStatus('New');
    setNotes('');
  };

  const openNewLeadForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditLeadForm = (lead: Lead) => {
    setEditingLead(lead);
    setName(lead.name);
    setPhone(lead.phone);
    setEmail(lead.email);
    setSocialPlatform(lead.socialPlatform);
    setStatus(lead.status);
    setNotes(lead.notes || '');
    setShowForm(true);
  };

  const handleSaveLead = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);

    const cleanedName = cleanText(name, LIMITS.nameMax);
    const cleanedPhone = sanitizePhone(phone);
    const cleanedEmail = sanitizeEmail(email);
    const cleanedNotes = cleanMultiline(notes, LIMITS.notesMax);

    if (!cleanedName) {
      setError('Please enter the lead name.');
      return;
    }
    if (!isValidPhone(cleanedPhone)) {
      setError('Please enter a valid phone number (at least 5 characters).');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      if (editingLead) {
        await updateDoc(doc(db, 'leads', editingLead.id), {
          name: cleanedName,
          phone: cleanedPhone,
          email: cleanedEmail,
          socialPlatform,
          status,
          notes: cleanedNotes,
          updatedAt: serverTimestamp(),
        });
        showToast(`Updated ${cleanedName}.`);
      } else {
        const leadId = generateDocId('lead');
        await setDoc(doc(db, 'leads', leadId), {
          ownerId: user.uid,
          name: cleanedName,
          phone: cleanedPhone,
          email: cleanedEmail,
          socialPlatform,
          status,
          notes: cleanedNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Saved ${cleanedName} to Cloud Firestore.`);
      }
      setShowForm(false);
      resetForm();
      await loadDashboardData();
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingLead ? OperationType.UPDATE : OperationType.CREATE,
          editingLead ? `leads/${editingLead.id}` : 'leads',
        );
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (lead: Lead, nextStatus: LeadStatus) => {
    setError(null);
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setLeads((prev) =>
        prev.map((item) => (item.id === lead.id ? { ...item, status: nextStatus } : item)),
      );
      showToast(`${lead.name} marked as ${nextStatus}.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `leads/${lead.id}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    }
  };

  const handleDeleteLead = async (lead: Lead) => {
    setError(null);
    try {
      await deleteDoc(doc(db, 'leads', lead.id));
      setLeads((prev) => prev.filter((item) => item.id !== lead.id));
      showToast(`Removed ${lead.name}.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `leads/${lead.id}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    }
  };

  const handleSeedSamples = async () => {
    if (!user || leads.length > 0) return;
    setSeeding(true);
    setError(null);
    try {
      const batch = writeBatch(db);
      for (const sample of SAMPLE_LEADS) {
        const ref = doc(db, 'leads', generateDocId('lead'));
        batch.set(ref, {
          ownerId: user.uid,
          name: sample.name,
          phone: sample.phone,
          email: sample.email,
          socialPlatform: sample.socialPlatform,
          status: sample.status,
          notes: sample.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('Added 5 sample salon leads to Cloud Firestore.');
      await loadDashboardData();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'leads');
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setSeeding(false);
    }
  };

  const kpis = useMemo(() => {
    const total = leads.length;
    const newCount = leads.filter((l) => l.status === 'New').length;
    const contactedCount = leads.filter((l) => l.status === 'Contacted').length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const joinedThisWeek = recentMembers.filter(
      (m) => (m.joinedAt?.toMillis() ?? Date.now()) >= weekAgo,
    ).length;
    return { total, newCount, contactedCount, joinedThisWeek };
  }, [leads, recentMembers]);

  const platformBreakdown = useMemo(() => {
    const counts = new Map<SocialPlatform, number>();
    for (const lead of leads) {
      counts.set(lead.socialPlatform, (counts.get(lead.socialPlatform) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchStatus = statusFilter === 'All' || lead.status === statusFilter;
      const matchPlatform = platformFilter === 'All' || lead.socialPlatform === platformFilter;
      const matchSearch =
        !q ||
        (lead.name || '').toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        (lead.socialPlatform || '').toLowerCase().includes(q);
      return matchStatus && matchPlatform && matchSearch;
    });
  }, [leads, platformFilter, searchQuery, statusFilter]);

  if (!authReady) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="h-8 w-64 bg-[#E4E0D8] animate-pulse mb-4" />
        <div className="h-4 w-96 bg-[#E4E0D8] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto px-6 py-20">
        <div className="bg-white border border-[#E4E0D8] p-10 text-center">
          <p className="text-xs font-medium text-[#7C5A3B] mb-2">Studio Leads CRM</p>
          <h1 className="font-display text-4xl font-medium text-[#18181B] mb-4">
            Sign in to manage leads & growth
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed mb-8 max-w-md mx-auto">
            Lead records contain private phone numbers and email addresses protected by Cloud Firestore security rules. Sign in with Google to add leads, filter social channels, and see who just joined.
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
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E4E0D8]">
        <div>
          <p className="text-xs font-medium text-[#7C5A3B] mb-1">
            Studio Dashboard <span aria-hidden="true">·</span>{' '}
            {isAdmin ? 'Admin Access' : 'Personal Workspace'}
          </p>
          <h1 className="font-display text-4xl font-medium text-[#18181B]">
            {activeTab === 'leads' ? 'Leads & Client Growth' : 'Users Accounts Database'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {activeTab === 'leads' && leads.length === 0 && !loading && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedSamples}
              className="px-4 py-2.5 text-xs font-medium border border-[#E4E0D8] bg-white text-[#18181B] hover:border-[#7C5A3B] hover:text-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {seeding ? 'Adding samples...' : 'Load 5 Sample Leads'}
            </button>
          )}
          {activeTab === 'leads' && (
            <button
              type="button"
              onClick={openNewLeadForm}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Lead
            </button>
          )}
        </div>
      </div>

      {/* Tab Switcher: Leads CRM vs Users Accounts Database */}
      <div className="flex items-center gap-1 p-1 bg-[#F1EFEA] w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('leads')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'leads'
              ? 'bg-white text-[#18181B] shadow-sm'
              : 'text-[#52525B] hover:text-[#18181B]'
          }`}
        >
          Leads & Inquiries
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'users'
              ? 'bg-white text-[#18181B] shadow-sm'
              : 'text-[#52525B] hover:text-[#18181B]'
          }`}
        >
          Users Database
        </button>
      </div>

      {activeTab === 'users' ? (
        <UsersDatabasePanel isAdmin={isAdmin} />
      ) : (
        <>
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

      {/* 4 KPI Strip — Single elevation hairline layout */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E0D8] bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E4E0D8]">
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Total Leads</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">{kpis.total}</p>
          <p className="text-xs text-[#52525B] mt-1">Stored in Cloud Firestore</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">New Leads</p>
          <p className="font-mono text-3xl font-medium text-[#7C5A3B] tabular-nums">
            {kpis.newCount}
          </p>
          <p className="text-xs text-[#52525B] mt-1">Awaiting first follow-up</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Contacted Leads</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">
            {kpis.contactedCount}
          </p>
          <p className="text-xs text-[#52525B] mt-1">Active conversations</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#71717A] mb-2">Who Just Joined</p>
          <p className="font-mono text-3xl font-medium text-[#18181B] tabular-nums">
            {recentMembers.length}
          </p>
          <p className="text-xs text-[#52525B] mt-1">
            {kpis.joinedThisWeek} new member{kpis.joinedThisWeek === 1 ? '' : 's'} this week
          </p>
        </div>
      </section>

      {/* Main CRM Grid: Left Table (8 cols), Right Who Just Joined & Channel Mix (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Search & Filter Bar */}
          <div className="bg-white border border-[#E4E0D8] p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, email, or platform..."
                aria-label="Search leads"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F9F8F6] border border-[#E4E0D8] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | LeadStatus)}
              className="px-3 py-2 text-xs font-medium bg-[#F9F8F6] border border-[#E4E0D8] text-[#18181B] focus:border-[#7C5A3B] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by social platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'All' | SocialPlatform)}
              className="px-3 py-2 text-xs font-medium bg-[#F9F8F6] border border-[#E4E0D8] text-[#18181B] focus:border-[#7C5A3B] focus:outline-none"
            >
              <option value="All">All Platforms</option>
              {SOCIAL_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Leads Table */}
          <div className="bg-white border border-[#E4E0D8] overflow-x-auto">
            {loading ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-10 bg-[#F1EFEA] animate-pulse" />
                ))}
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-12 text-center">
                <UserPlus className="w-6 h-6 text-[#7C5A3B] mx-auto mb-3 opacity-75" strokeWidth={1.5} />
                <p className="text-sm font-medium text-[#18181B] mb-1">
                  {leads.length === 0 ? 'No leads recorded yet' : 'No leads match your filters'}
                </p>
                <p className="text-xs text-[#52525B] mb-5">
                  {leads.length === 0
                    ? 'Add your first salon inquiry with their contact details and social channel.'
                    : 'Try clearing your search term or selecting a different status.'}
                </p>
                {leads.length === 0 ? (
                  <button
                    type="button"
                    onClick={openNewLeadForm}
                    className="px-4 py-2 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors cursor-pointer"
                  >
                    Add First Lead
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('All');
                      setPlatformFilter('All');
                    }}
                    className="text-xs font-medium text-[#7C5A3B] hover:underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#E4E0D8] text-[11px] font-medium text-[#71717A] bg-[#F9F8F6]">
                    <th className="py-3 px-4">Lead</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Platform</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0D8] text-sm">
                  {filteredLeads.map((lead) => {
                    const safeName = lead.name || 'Unnamed Lead';
                    const firstName = safeName.trim().split(' ')[0] || 'there';
                    const safePlatform = lead.socialPlatform || 'Website';
                    const phoneDigits = digitsOnly(lead.phone || '');
                    const waGreeting = `Hi ${firstName}, thank you for reaching out to Thato Hair Salon via ${safePlatform}. Would you like to reserve an appointment this week?`;
                    const createdDate =
                      typeof lead.createdAt?.toDate === 'function' ? lead.createdAt.toDate() : null;
                    return (
                      <tr key={lead.id} className="hover:bg-[#F9F8F6]/70 transition-colors">
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-[#18181B]">{safeName}</p>
                          {lead.notes && (
                            <p className="text-xs text-[#71717A] mt-0.5 line-clamp-1 max-w-[220px]">
                              {lead.notes}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-[#52525B] space-y-0.5">
                          <p className="font-mono tabular-nums text-[#18181B]">
                            {lead.phone || '—'}
                          </p>
                          <p className="truncate max-w-[180px]">{lead.email || '—'}</p>
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs text-[#52525B]">
                          {safePlatform}
                          <p className="text-[11px] text-[#71717A] mt-0.5">
                            {formatRelativeTime(createdDate)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <select
                            aria-label={`Change status for ${safeName}`}
                            value={lead.status}
                            onChange={(e) =>
                              void handleQuickStatusChange(lead, e.target.value as LeadStatus)
                            }
                            className={`text-xs bg-transparent border border-[#E4E0D8] px-2 py-1 focus:border-[#7C5A3B] focus:outline-none ${STATUS_STYLE[lead.status] || STATUS_STYLE.New}`}
                          >
                            {LEAD_STATUSES.map((s) => (
                              <option key={s} value={s} className="text-[#18181B] font-normal">
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center justify-end gap-1">
                            {phoneDigits.length >= 7 && (
                              <a
                                href={buildWhatsAppUrl(waGreeting, phoneDigits)}
                                target="_blank"
                                rel="noreferrer"
                                title="Message on WhatsApp"
                                aria-label={`Message ${lead.name} on WhatsApp`}
                                className="p-1.5 text-[#52525B] hover:text-[#15803D] transition-colors"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            )}
                            <a
                              href={`tel:${lead.phone}`}
                              title="Call lead"
                              aria-label={`Call ${lead.name}`}
                              className="p-1.5 text-[#52525B] hover:text-[#18181B] transition-colors"
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                            <a
                              href={`mailto:${lead.email}`}
                              title="Email lead"
                              aria-label={`Email ${lead.name}`}
                              className="p-1.5 text-[#52525B] hover:text-[#18181B] transition-colors"
                            >
                              <Mail className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => openEditLeadForm(lead)}
                              title="Edit lead"
                              aria-label={`Edit ${lead.name}`}
                              className="p-1.5 text-[#52525B] hover:text-[#7C5A3B] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLead(lead)}
                              title="Delete lead"
                              aria-label={`Delete ${lead.name}`}
                              className="p-1.5 text-[#52525B] hover:text-[#B91C1C] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </div>

        {/* Right Sidebar: Who Just Joined + Social Platform Breakdown */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#E4E0D8] p-6">
            <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-4">
              Who Just Joined
            </h2>
            {recentMembers.length === 0 ? (
              <p className="text-xs text-[#71717A] leading-relaxed">
                New client accounts will appear here automatically after Google Sign-In.
              </p>
            ) : (
              <ul className="divide-y divide-[#E4E0D8]">
                {recentMembers.slice(0, 6).map((member) => (
                  <li key={member.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#18181B] truncate">
                        {member.displayName}
                      </p>
                      <p className="text-xs text-[#71717A]">
                        via {member.preferredPlatform} · {member.role}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-[#71717A] shrink-0 tabular-nums">
                      {formatRelativeTime(member.joinedAt?.toDate() ?? null)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {leads.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#E4E0D8]">
                <p className="text-xs font-medium text-[#71717A] mb-3">Latest Lead Inquiries</p>
                <ul className="space-y-2.5">
                  {leads.slice(0, 3).map((lead) => (
                    <li key={lead.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#18181B] truncate">{lead.name}</span>
                      <span className="text-[#71717A] shrink-0">{lead.socialPlatform}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="bg-white border border-[#E4E0D8] p-6">
            <h2 className="font-sans text-sm font-semibold text-[#18181B] pb-3 border-b border-[#E4E0D8] mb-4">
              Social Source Breakdown
            </h2>
            {platformBreakdown.length === 0 ? (
              <p className="text-xs text-[#71717A]">
                Add leads to see which social media channels bring the most salon bookings.
              </p>
            ) : (
              <div className="space-y-3">
                {platformBreakdown.map(([platform, count]) => {
                  const pct = Math.round((count / Math.max(leads.length, 1)) * 100);
                  return (
                    <div key={platform}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#18181B] font-medium">{platform}</span>
                        <span className="font-mono text-[#52525B] tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#F1EFEA] w-full overflow-hidden">
                        <div
                          className="h-full bg-[#7C5A3B]"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Add / Edit Lead Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E0D8] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E0D8] mb-6">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">
                {editingLead ? 'Edit Lead Details' : 'Add New Lead'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                aria-label="Close lead form"
                className="p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLead} className="space-y-4">
              <div>
                <label htmlFor="lead-name" className="block text-xs font-medium text-[#52525B] mb-1">
                  Full Name
                </label>
                <input
                  id="lead-name"
                  required
                  maxLength={LIMITS.nameMax}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bonolo Dube"
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lead-phone" className="block text-xs font-medium text-[#52525B] mb-1">
                    Phone Number
                  </label>
                  <input
                    id="lead-phone"
                    type="tel"
                    required
                    maxLength={LIMITS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+27 82 555 0140"
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="lead-email" className="block text-xs font-medium text-[#52525B] mb-1">
                    Email Address
                  </label>
                  <input
                    id="lead-email"
                    type="email"
                    required
                    maxLength={LIMITS.emailMax}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="lead-platform"
                    className="block text-xs font-medium text-[#52525B] mb-1"
                  >
                    Social Platform Found Us
                  </label>
                  <select
                    id="lead-platform"
                    value={socialPlatform}
                    onChange={(e) => setSocialPlatform(e.target.value as SocialPlatform)}
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  >
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="lead-status" className="block text-xs font-medium text-[#52525B] mb-1">
                    Status
                  </label>
                  <select
                    id="lead-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as LeadStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="lead-notes" className="block text-xs font-medium text-[#52525B] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="lead-notes"
                  rows={3}
                  maxLength={LIMITS.notesMax}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred service, stylist request, or follow-up timing..."
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-sm text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? 'Saving...' : editingLead ? 'Save Changes' : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
