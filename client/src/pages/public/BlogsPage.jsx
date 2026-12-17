import { useEffect, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicService } from '../../services/publicService';

export function BlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    publicService
      .listBlogs({ search, limit: 12 })
      .then((res) => {
        if (active) setBlogs(res.data?.blogs || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <BookOpen className="h-6 w-6 text-emerald-600" />
            KhelSetu Community Blogs
          </h1>
          <p className="text-sm text-slate-500">
            Athlete readiness guides, tournament playbooks, and event announcements
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading published articles...</p>
      ) : blogs.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">No published articles matched.</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {blogs.map((post) => (
            <Link
              key={post.id}
              to={`/blogs/${post.slug}`}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-emerald-300"
            >
              {post.featuredImageUrl && (
                <img
                  src={post.featuredImageUrl}
                  alt={post.title}
                  className="h-44 w-full object-cover"
                />
              )}
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {post.tags?.map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <h2 className="text-base font-bold text-slate-900">{post.title}</h2>
                <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-600">
                  {post.excerpt}
                </p>
                <p className="mt-3 text-[11px] text-slate-400">
                  By {post.authorName} ·{' '}
                  {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('en-IN') : ''}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
