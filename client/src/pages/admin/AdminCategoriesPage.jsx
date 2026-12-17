import { useEffect, useState } from 'react';
import { FolderTree, Plus, Trash2, Upload } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [newCat, setNewCat] = useState({ name: '', description: '', displayOrder: 0 });
  const [subInputs, setSubInputs] = useState({});

  async function load() {
    setLoading(true);
    try {
      const res = await adminService.listCategories();
      setCategories(res.data?.categories || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreateCategory(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await adminService.createCategory({
        name: newCat.name,
        description: newCat.description || null,
        displayOrder: Number(newCat.displayOrder) || 0,
        isActive: true,
      });
      setNewCat({ name: '', description: '', displayOrder: 0 });
      setMsg({ type: 'success', text: 'Sport category created.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleToggleCategory(cat) {
    setMsg({ type: '', text: '' });
    try {
      await adminService.updateCategory(cat.id, { isActive: !cat.isActive });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleOrderChange(cat, nextOrder) {
    try {
      await adminService.updateCategory(cat.id, { displayOrder: Number(nextOrder) || 0 });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleUploadImage(catId, file) {
    if (!file) return;
    setMsg({ type: '', text: '' });
    try {
      await adminService.uploadCategoryImage(catId, file);
      setMsg({ type: 'success', text: 'Category image uploaded.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleDeleteCategory(catId) {
    setMsg({ type: '', text: '' });
    try {
      await adminService.deleteCategory(catId);
      setMsg({ type: 'success', text: 'Category deleted.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleAddSubcategory(catId) {
    const val = (subInputs[catId] || '').trim();
    if (!val) return;
    setMsg({ type: '', text: '' });
    try {
      await adminService.createSubcategory(catId, { name: val, isActive: true });
      setSubInputs((p) => ({ ...p, [catId]: '' }));
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleToggleSub(sub) {
    try {
      await adminService.updateSubcategory(sub.id, { isActive: !sub.isActive });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <Card
        title="Sports Category & Subcategory Management"
        subtitle="Configure display ordering, images, active visibility, and safe deletion rules"
        action={<FolderTree className="h-5 w-5 text-indigo-600" />}
      >
        {msg.text && (
          <div
            className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
              msg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        <form onSubmit={handleCreateCategory} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
          <input
            type="text"
            placeholder="New Sport Name"
            value={newCat.name}
            onChange={(e) => setNewCat((p) => ({ ...p, name: e.target.value }))}
            required
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Short description"
            value={newCat.description}
            onChange={(e) => setNewCat((p) => ({ ...p, description: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Order"
            value={newCat.displayOrder}
            onChange={(e) => setNewCat((p) => ({ ...p, displayOrder: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        </form>
      </Card>

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading categories...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {categories.map((cat) => (
            <Card
              key={cat.id}
              title={cat.name}
              subtitle={`${cat.eventsCount} linked events · Order #${cat.displayOrder}`}
              action={
                <StatusPill
                  variant={cat.isActive ? 'success' : 'neutral'}
                  label={cat.isActive ? 'Active' : 'Archived'}
                />
              }
            >
              <div className="space-y-4">
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-28 w-full rounded-xl object-cover"
                  />
                )}
                <p className="text-xs text-slate-600">{cat.description || 'No description'}</p>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleUploadImage(cat.id, e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleToggleCategory(cat)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {cat.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <input
                    type="number"
                    min={0}
                    defaultValue={cat.displayOrder}
                    onBlur={(e) => handleOrderChange(cat, e.target.value)}
                    title="Display Order"
                    className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    title="Delete unused category"
                    className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[11px] font-bold text-slate-500 uppercase">
                    Subcategories
                  </p>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {cat.subcategories.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleToggleSub(sub)}
                        className={`rounded-md border px-2 py-1 text-xs ${
                          sub.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-500 line-through'
                        }`}
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={subInputs[cat.id] || ''}
                      onChange={(e) =>
                        setSubInputs((p) => ({ ...p, [cat.id]: e.target.value }))
                      }
                      placeholder="New subcategory..."
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSubcategory(cat.id)}
                      className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
