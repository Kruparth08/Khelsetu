import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { publicService } from '../../services/publicService';

export function BlogDetailPage() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    publicService
      .getBlogBySlug(slug)
      .then((res) => {
        if (active) setPost(res.data?.blog || null);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Blog article not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-500">Loading article...</p>;
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card title="Article Not Found" subtitle={error}>
          <Link to="/blogs" className="text-sm font-semibold text-emerald-700 hover:underline">
            ← Back to Blogs
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/blogs"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to All Blogs
      </Link>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        {post.featuredImageUrl && (
          <img
            src={post.featuredImageUrl}
            alt={post.title}
            className="h-64 w-full object-cover"
          />
        )}
        <div className="space-y-4 p-6 sm:p-8">
          <div className="flex flex-wrap gap-1.5">
            {post.tags?.map((t) => (
              <span
                key={t}
                className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
              >
                {t}
              </span>
            ))}
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{post.title}</h1>
          <p className="text-xs text-slate-500">
            By {post.authorName} ·{' '}
            {post.publishedAt
              ? new Date(post.publishedAt).toLocaleDateString('en-IN', { dateStyle: 'long' })
              : ''}
          </p>
          <div className="border-t border-slate-100 pt-4 text-sm leading-relaxed whitespace-pre-line text-slate-700">
            {post.content}
          </div>
        </div>
      </div>
    </article>
  );
}
