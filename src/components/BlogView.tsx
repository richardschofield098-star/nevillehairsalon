import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, Search, Share2, Trash2, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { buildWhatsAppUrl, EDITORIAL_BLOG_POSTS, SALON_IMAGES } from '../data/salonCatalog';
import { db, formatUserFacingError, handleFirestoreError, OperationType } from '../lib/firebase';
import type { BlogCategory, BlogPost } from '../lib/types';
import { BLOG_CATEGORIES, cleanMultiline, cleanText, generateDocId, LIMITS } from '../lib/validation';
import { useAuth } from './AuthContext';
import { SafeImage } from './SafeImage';

export function BlogView() {
  const { user, isAdmin, signInWithGoogle } = useAuth();

  const [cloudPosts, setCloudPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<'All' | BlogCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Composer form
  const [title, setTitle] = useState('');
  const [postCategory, setPostCategory] = useState<BlogCategory>('Hair Care');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [readMinutes, setReadMinutes] = useState(4);
  const [coverImage, setCoverImage] = useState<string>(SALON_IMAGES.ritual);
  const [publishing, setPublishing] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = query(
        collection(db, 'blogPosts'),
        where('published', '==', true),
        limit(25),
      );
      const snap = await getDocs(q);
      const loaded = snap.docs.map((d) => ({
        ...(d.data() as Omit<BlogPost, 'id'>),
        id: d.id,
      }));
      loaded.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      setCloudPosts(loaded);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'blogPosts');
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const allPosts = useMemo(() => [...cloudPosts, ...EDITORIAL_BLOG_POSTS], [cloudPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      const matchCat = category === 'All' || post.category === category;
      const matchSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [allPosts, category, searchQuery]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    const cleanTitle = cleanText(title, LIMITS.blogTitleMax);
    const cleanExcerpt = cleanText(excerpt, LIMITS.blogExcerptMax);
    const cleanContent = cleanMultiline(content, LIMITS.blogContentMax);

    if (cleanTitle.length < LIMITS.blogTitleMin) {
      setError('Article title must be at least 3 characters.');
      return;
    }
    if (cleanExcerpt.length < LIMITS.blogExcerptMin) {
      setError('Please write a short summary of at least 10 characters.');
      return;
    }
    if (cleanContent.length < LIMITS.blogContentMin) {
      setError('Article content must be at least 20 characters.');
      return;
    }

    const postId = generateDocId('post');
    setPublishing(true);
    try {
      await setDoc(doc(db, 'blogPosts', postId), {
        authorId: activeUser.uid,
        authorName: cleanText(activeUser.displayName || 'Thato Hair Salon', 80),
        title: cleanTitle,
        excerpt: cleanExcerpt,
        content: cleanContent,
        category: postCategory,
        readMinutes: Math.max(1, Math.min(60, Number(readMinutes) || 4)),
        coverImage: coverImage.slice(0, LIMITS.urlMax),
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setExcerpt('');
      setContent('');
      setShowComposer(false);
      await loadPosts();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `blogPosts/${postId}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async (post: BlogPost) => {
    if (post.isEditorial) return;
    try {
      await deleteDoc(doc(db, 'blogPosts', post.id));
      setSelectedPost(null);
      await loadPosts();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `blogPosts/${post.id}`);
      } catch (wrapped) {
        setError(formatUserFacingError(wrapped));
      }
    }
  };

  const copyShareLink = async (post: BlogPost) => {
    const text = `${post.title} — Thato Hair Salon Journal ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(post.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (selectedPost) {
    const dateLabel =
      selectedPost.publishedDateLabel ||
      selectedPost.createdAt?.toDate().toLocaleDateString('en-ZA', {
        month: 'long',
        year: 'numeric',
      }) ||
      'Recent';

    const canDelete =
      !selectedPost.isEditorial &&
      Boolean(user) &&
      (isAdmin || user?.uid === selectedPost.authorId);

    return (
      <article className="max-w-[820px] mx-auto px-6 py-12">
        <button
          type="button"
          onClick={() => setSelectedPost(null)}
          className="inline-flex items-center gap-2 text-sm text-[#52525B] hover:text-[#18181B] mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Journal
        </button>

        <p className="text-xs text-[#71717A] mb-3">
          {selectedPost.category} <span aria-hidden="true">·</span> {dateLabel}{' '}
          <span aria-hidden="true">·</span> {selectedPost.readMinutes} min read
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#18181B] leading-[1.1] mb-4">
          {selectedPost.title}
        </h1>
        <p className="text-sm text-[#52525B] mb-8">By {selectedPost.authorName}</p>

        <div className="aspect-[16/9] bg-[#F1EFEA] overflow-hidden mb-10">
          <SafeImage
            src={selectedPost.coverImage}
            alt={selectedPost.title}
            fallbackLabel={selectedPost.category}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-5 text-[16px] leading-[1.75] text-[#27272A] mb-12">
          {selectedPost.content.split(/\n{2,}/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="pt-6 border-t border-[#E4E0D8] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={buildWhatsAppUrl(`${selectedPost.title} — from Thato Hair Salon Journal`)}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 text-xs font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors"
            >
              Share on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => copyShareLink(selectedPost)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E4E0D8] text-[#18181B] hover:border-[#7C5A3B] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copiedId === selectedPost.id ? 'Copied link' : 'Copy link'}
            </button>
          </div>
          {canDelete && (
            <button
              type="button"
              onClick={() => handleDeletePost(selectedPost)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete article
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E4E0D8]">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-[#7C5A3B] mb-2">Thato Hair Salon Journal</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#18181B] mb-2">
            Hair care notes & studio stories
          </h1>
          <p className="text-sm text-[#52525B]">
            Practical styling guides, scalp recovery routines, and seasonal salon news.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowComposer(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#18181B] text-white hover:bg-[#7C5A3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Write Article
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...BLOG_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#18181B] text-white'
                    : 'bg-[#F1EFEA] text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E0D8] focus:border-[#7C5A3B] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p className="mb-6 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-4 py-3">
          {error}
        </p>
      )}

      {loading && cloudPosts.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 py-6">
          {[0, 1].map((i) => (
            <div key={i} className="animate-pulse space-y-3">
              <div className="aspect-[16/10] bg-[#E4E0D8]" />
              <div className="h-4 w-32 bg-[#E4E0D8]" />
              <div className="h-6 w-3/4 bg-[#E4E0D8]" />
            </div>
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="py-16 text-center border border-[#E4E0D8] bg-white">
          <p className="text-sm text-[#52525B] mb-4">No articles match your search.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearchQuery('');
            }}
            className="text-xs font-medium text-[#7C5A3B] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-12 pt-2">
          {filteredPosts.map((post) => {
            const dateLabel =
              post.publishedDateLabel ||
              post.createdAt?.toDate().toLocaleDateString('en-ZA', {
                month: 'short',
                year: 'numeric',
              }) ||
              'Recent';
            return (
              <article
                key={post.id}
                onClick={() => setSelectedPost(post)}
                className="group cursor-pointer flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#F1EFEA] mb-4">
                  <SafeImage
                    src={post.coverImage}
                    alt={post.title}
                    fallbackLabel={post.category}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <p className="text-xs text-[#71717A] mb-1.5">
                  {post.category} <span aria-hidden="true">·</span> {dateLabel}{' '}
                  <span aria-hidden="true">·</span> {post.readMinutes} min read
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B] group-hover:text-[#7C5A3B] transition-colors mb-2 leading-snug">
                  {post.title}
                </h2>
                <p className="text-sm text-[#52525B] leading-relaxed mb-3 flex-1">{post.excerpt}</p>
                <p className="text-xs font-medium text-[#18181B]">By {post.authorName}</p>
              </article>
            );
          })}
        </div>
      )}

      {/* Article Composer Modal */}
      {showComposer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E4E0D8] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E4E0D8] mb-6">
              <h2 className="font-display text-2xl font-medium text-[#18181B]">Publish a Journal Article</h2>
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                aria-label="Close article composer"
                className="p-1 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <label htmlFor="blog-title" className="block text-xs font-medium text-[#52525B] mb-1">
                  Title
                </label>
                <input
                  id="blog-title"
                  required
                  maxLength={LIMITS.blogTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Seasonal Hydration Guide for Natural Curls"
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="blog-category" className="block text-xs font-medium text-[#52525B] mb-1">
                    Category
                  </label>
                  <select
                    id="blog-category"
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as BlogCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  >
                    {BLOG_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="blog-read-min" className="block text-xs font-medium text-[#52525B] mb-1">
                    Read Time (minutes)
                  </label>
                  <input
                    id="blog-read-min"
                    type="number"
                    min={1}
                    max={60}
                    value={readMinutes}
                    onChange={(e) => setReadMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] font-mono tabular-nums focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="blog-cover" className="block text-xs font-medium text-[#52525B] mb-1">
                  Cover Photograph
                </label>
                <select
                  id="blog-cover"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                >
                  <option value={SALON_IMAGES.ritual}>Botanical Oil & Comb</option>
                  <option value={SALON_IMAGES.silkPress}>Silk Press Studio</option>
                  <option value={SALON_IMAGES.braids}>Knotless Braids</option>
                  <option value={SALON_IMAGES.color}>Dimensional Balayage</option>
                  <option value={SALON_IMAGES.hero}>Salon Interior</option>
                </select>
              </div>

              <div>
                <label htmlFor="blog-excerpt" className="block text-xs font-medium text-[#52525B] mb-1">
                  Short Summary
                </label>
                <input
                  id="blog-excerpt"
                  required
                  maxLength={LIMITS.blogExcerptMax}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="A crisp two-sentence overview for readers."
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="blog-content" className="block text-xs font-medium text-[#52525B] mb-1">
                  Article Body
                </label>
                <textarea
                  id="blog-content"
                  required
                  rows={6}
                  maxLength={LIMITS.blogContentMax}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your full article. Separate paragraphs with a blank line."
                  className="w-full px-3 py-2 text-sm border border-[#E4E0D8] bg-[#F9F8F6] focus:bg-white focus:border-[#7C5A3B] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  className="px-4 py-2 text-sm text-[#52525B] hover:text-[#18181B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="px-5 py-2 text-sm font-medium bg-[#18181B] text-white hover:bg-[#7C5A3B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {publishing ? 'Publishing...' : user ? 'Publish Article' : 'Sign In & Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
