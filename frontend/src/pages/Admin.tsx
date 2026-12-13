import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheckIcon,
  PackageIcon,
  ShoppingCartIcon,
  IndianRupeeIcon,
  AlertTriangleIcon,
  SearchIcon,
  PlusIcon,
  TruckIcon,
  RefreshCwIcon,
  ExternalLinkIcon,
  LogOutIcon,
  CheckIcon,
  SlidersIcon,
  PencilIcon,
  Trash2Icon,
  BoxIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api, type Product, type Order, type AdminStats } from '../utils/transport';
import { formatInr } from '../utils/currency';

const MODEL_3D_PRESETS = [
  { label: 'Auto-match by frame shape', value: '' },
  { label: 'Classic Square (.glb)', value: '/models/glasses/glasses-5c.glb' },
  { label: 'Round Vintage (.glb)', value: '/models/glasses/glasses-7.glb' },
  { label: 'Aviator Wireframe (.glb)', value: '/models/glasses/glasses-11c.glb' },
  { label: 'Cat-Eye Sculpted (.glb)', value: '/models/glasses/glasses-12.glb' },
  { label: 'Oval Minimal (.glb)', value: '/models/glasses/glasses-6.glb' },
  { label: 'Geometric Browline (.glb)', value: '/models/glasses/glasses-7c.glb' },
  { label: 'Rimless Titanium (.glb)', value: '/models/glasses/glasses-1-.glb' },
  { label: 'Bold Acetate (.glb)', value: '/models/glasses/glasses-8c.glb' },
];

export function Admin() {
  const { user, login, logout, isLoading: authLoading } = useAuth();

  // Tabs: 'overview' | 'products' | 'orders'
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders'>('overview');

  // Login form state for quick admin access
  const [loginEmail, setLoginEmail] = useState('admin@radar.com');
  const [loginPassword, setLoginPassword] = useState('AdminRadar2026!');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Admin Data States
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [selectedOrderStatus, setSelectedOrderStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingData, setIsLoadingData] = useState(false);

  // New Product Modal State
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('Radar Signature');
  const [newProdShape, setNewProdShape] = useState('square');
  const [newProdGender, setNewProdGender] = useState<'unisex' | 'men' | 'women'>('unisex');
  const [newProdMaterial, setNewProdMaterial] = useState('acetate');
  const [newProdPrice, setNewProdPrice] = useState(4999);
  const [newProdWidth, setNewProdWidth] = useState(136);
  const [newProdImage, setNewProdImage] = useState('');
  const [newProdModel3D, setNewProdModel3D] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdColor, setNewProdColor] = useState('Jet Black');
  const [newProdHex, setNewProdHex] = useState('#1C1917');
  const [newProdStock, setNewProdStock] = useState(25);
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editShape, setEditShape] = useState('square');
  const [editGender, setEditGender] = useState<'unisex' | 'men' | 'women'>('unisex');
  const [editMaterial, setEditMaterial] = useState('acetate');
  const [editPrice, setEditPrice] = useState(4999);
  const [editWidth, setEditWidth] = useState(136);
  const [editImage, setEditImage] = useState('');
  const [editModel3D, setEditModel3D] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editIsFeatured, setEditIsFeatured] = useState(false);
  const [editIsTrending, setEditIsTrending] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [newVarColor, setNewVarColor] = useState('');
  const [newVarHex, setNewVarHex] = useState('#1C1917');
  const [newVarStock, setNewVarStock] = useState(15);
  const [isAddingVariant, setIsAddingVariant] = useState(false);

  // Stock edit tracking
  const [editingStock, setEditingStock] = useState<Record<string, number>>({});
  const [updatingVariantId, setUpdatingVariantId] = useState<string | null>(null);

  // Load Admin Data
  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setIsLoadingData(true);
    try {
      const [statsRes, productsRes, ordersRes] = await Promise.all([
        api.adminStats().catch(() => null),
        api.adminProducts(1, 100).catch(() => ({ products: [], total: 0 })),
        api.adminOrders(1, 50, selectedOrderStatus === 'all' ? undefined : selectedOrderStatus).catch(() => ({ orders: [], total: 0 }))
      ]);

      if (statsRes) setStats(statsRes);
      if (productsRes?.products) setProducts(productsRes.products);
      if (ordersRes?.orders) {
        setOrders(ordersRes.orders);
        setOrdersTotal(ordersRes.total);
      }
    } catch {
      toast.error('Failed to load some admin data.');
    } finally {
      setIsLoadingData(false);
    }
  }, [user, selectedOrderStatus]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user, activeTab, loadAdminData]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    const onFocus = () => loadAdminData();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user, loadAdminData]);

  // Handle Quick Login
  const handleAdminLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoggingIn(true);
    try {
      const res = await login(loginEmail, loginPassword);
      if (res.ok) {
        toast.success('Welcome back, Administrator!');
      } else {
        toast.error(res.error || 'Invalid admin credentials');
      }
    } catch {
      toast.error('Authentication error occurred.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Toggle Product Active Status
  const handleToggleProductActive = async (product: Product) => {
    try {
      const nextActive = !product.isActive;
      await api.updateProduct(product.id, { isActive: nextActive });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isActive: nextActive } : p))
      );
      toast.success(`${product.name} is now ${nextActive ? 'active in store' : 'hidden from catalogue'}`);
    } catch {
      toast.error('Failed to update product status.');
    }
  };

  // Update Variant Stock
  const handleUpdateStock = async (variantId: string) => {
    const newStock = editingStock[variantId];
    if (newStock === undefined || newStock < 0) return;
    setUpdatingVariantId(variantId);
    try {
      await api.updateVariant(variantId, { stock: newStock });
      setProducts((prev) =>
        prev.map((p) => ({
          ...p,
          variants: p.variants.map((v) => (v.id === variantId ? { ...v, stock: newStock } : v))
        }))
      );
      toast.success('Inventory stock level updated.');
      const copy = { ...editingStock };
      delete copy[variantId];
      setEditingStock(copy);
    } catch {
      toast.error('Failed to update variant stock.');
    } finally {
      setUpdatingVariantId(null);
    }
  };

  // Update Order Status
  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      await api.updateOrderStatus(orderId, newStatus);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );
      toast.success(`Order #${orderId.slice(0, 8)} status updated to "${newStatus}".`);
      // Refresh inventory & stats so any cancellation restock reflects immediately
      loadAdminData();
    } catch {
      toast.error('Failed to update order status.');
    }
  };

  // Create Product Submit
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) {
      toast.error('Please enter a product name');
      return;
    }
    setIsSubmittingProduct(true);
    const slug = newProdName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const variantId = `${slug}-primary`;
    const sku = `SKU-${slug.toUpperCase().slice(0, 8)}-01`;

    try {
      const imgUrl = newProdImage.trim() || `/frames/${newProdShape}.png`;
      const tags = ['New Arrival', 'Handcrafted', newProdShape];
      if (newProdModel3D.trim()) tags.push(`model:${newProdModel3D.trim()}`);

      const payload = {
        id: slug,
        name: newProdName,
        brand: newProdBrand,
        description: newProdDesc || `Handcrafted ${newProdShape} frame engineered in ${newProdMaterial} for optical precision.`,
        shape: newProdShape,
        gender: newProdGender,
        pricePaise: Math.round(newProdPrice * 100),
        image: imgUrl,
        images: [imgUrl],
        frameWidthMm: Number(newProdWidth),
        material: newProdMaterial,
        tags,
        isActive: true,
        variants: [
          {
            id: variantId,
            color: newProdColor,
            hex: newProdHex,
            colorTone: 'neutral' as const,
            position: 0,
            sku,
            stock: Number(newProdStock),
            isActive: true
          }
        ]
      };

      await api.createProduct(payload);
      toast.success(`Product "${newProdName}" published to catalogue!`);
      setShowAddProductModal(false);
      setNewProdName('');
      setNewProdDesc('');
      setNewProdImage('');
      setNewProdModel3D('');
      loadAdminData();
    } catch {
      toast.error('Failed to create new product. Check slug uniqueness.');
    } finally {
      setIsSubmittingProduct(false);
    }
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditBrand(product.brand);
    setEditShape(product.shape);
    setEditGender((product.gender as 'unisex' | 'men' | 'women') || 'unisex');
    setEditMaterial(product.material);
    setEditPrice(Math.round(product.pricePaise / 100));
    setEditWidth(product.frameWidthMm);
    setEditImage(product.image);
    setEditModel3D(product.tags?.find((t) => t.startsWith('model:'))?.slice(6) || '');
    setEditDesc(product.description);
    setEditIsActive(product.isActive);
    setEditIsFeatured(product.isFeatured);
    setEditIsTrending(product.isTrending);
    setNewVarColor('');
    setNewVarHex('#1C1917');
    setNewVarStock(15);
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setIsSavingEdit(true);
    try {
      const cleanTags = (editingProduct.tags || []).filter((t) => !t.startsWith('model:'));
      if (editModel3D.trim()) cleanTags.push(`model:${editModel3D.trim()}`);
      const img = editImage.trim() || editingProduct.image;
      await api.updateProduct(editingProduct.id, {
        name: editName.trim(),
        brand: editBrand.trim(),
        shape: editShape,
        gender: editGender,
        material: editMaterial,
        pricePaise: Math.round(editPrice * 100),
        frameWidthMm: Number(editWidth),
        image: img,
        images: [img, ...(editingProduct.images || []).filter((x) => x !== img)].slice(0, 6),
        description: editDesc.trim(),
        tags: cleanTags,
        isActive: editIsActive,
        isFeatured: editIsFeatured,
        isTrending: editIsTrending,
      });
      toast.success(`Updated "${editName}"`);
      setEditingProduct(null);
      loadAdminData();
    } catch {
      toast.error('Failed to save frame updates.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Remove "${product.name}" from the storefront catalogue?`)) return;
    try {
      await api.deleteProduct(product.id);
      toast.success(`Removed "${product.name}" from storefront.`);
      loadAdminData();
    } catch {
      toast.error('Failed to remove frame.');
    }
  };

  const handleAddVariant = async () => {
    if (!editingProduct || !newVarColor.trim()) return;
    setIsAddingVariant(true);
    const varSlug = `${editingProduct.id}-${newVarColor.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
    const sku = `SKU-${varSlug.toUpperCase().slice(0, 12)}-${Math.floor(10 + Math.random() * 89)}`;
    try {
      const res = await api.createVariant(editingProduct.id, {
        id: varSlug,
        color: newVarColor.trim(),
        hex: newVarHex,
        colorTone: 'neutral',
        sku,
        stock: Number(newVarStock),
        isActive: true,
      });
      setEditingProduct(res.product);
      setNewVarColor('');
      toast.success(`Added ${newVarColor} variant`);
      loadAdminData();
    } catch {
      toast.error('Failed to add variant (check color name uniqueness).');
    } finally {
      setIsAddingVariant(false);
    }
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shape.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.variants.some((v) => v.sku.toLowerCase().includes(q) || v.color.toLowerCase().includes(q))
    );
  }, [products, searchQuery]);

  // Auth Loading
  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  // Not logged in or not admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-[80vh] bg-surface-50 px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700 mx-auto">
            <ShieldCheckIcon className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-center font-display text-2xl font-bold text-ink">
            Radar Admin Portal
          </h2>
          <p className="mt-1 text-center text-xs text-ink-500">
            Sign in with authorized administrator credentials to manage catalogue inventory and customer orders.
          </p>

          {user && user.role !== 'admin' && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2">
              <AlertTriangleIcon className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold">Signed in as Customer ({user.email})</p>
                <p className="mt-0.5">Please sign out or log in using the administrator account.</p>
              </div>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-700">Administrator Email</label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink focus:border-primary-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-700">Password</label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink focus:border-primary-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-full bg-primary-600 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-primary-700 active:scale-[0.98] disabled:opacity-50"
            >
              {isLoggingIn ? 'Authenticating...' : 'Sign In as Administrator'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-line text-center">
            <p className="text-[11px] text-ink-400">
              Pre-configured admin login: <code className="bg-surface-100 px-1 py-0.5 rounded text-ink-700">admin@radar.com</code> / <code className="bg-surface-100 px-1 py-0.5 rounded text-ink-700">AdminRadar2026!</code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="min-h-screen bg-surface-50 pb-20">
      {/* Dedicated Admin Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-ink-800/15 bg-ink text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-xs">
                <ShieldCheckIcon className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold tracking-tight text-white">Radar Admin</span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    POSTGRES LIVE
                  </span>
                </div>
                <p className="text-[11px] text-white/60">
                  {user.email}
                </p>
              </div>
            </div>

            {/* Admin Primary Navigation */}
            <nav className="hidden items-center gap-1 md:flex" aria-label="Admin navigation">
              <button
                onClick={() => setActiveTab('overview')}
                className={`inline-flex !min-h-0 h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'overview' ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                Overview
              </button>
              <button
                onClick={() => setActiveTab('products')}
                className={`inline-flex !min-h-0 h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'products' ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                Frames & 3D ({products.length})
              </button>
              <button
                onClick={() => setActiveTab('orders')}
                className={`inline-flex !min-h-0 h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'orders' ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                Orders ({ordersTotal || orders.length})
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setActiveTab('products');
                setShowAddProductModal(true);
              }}
              className="inline-flex !min-h-0 h-8 items-center gap-1.5 rounded-full bg-primary-600 px-3 text-xs font-semibold text-white hover:bg-primary-500"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Frame</span>
            </button>

            <button
              onClick={loadAdminData}
              disabled={isLoadingData}
              className="inline-flex !min-h-0 h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
              title="Refresh Data"
            >
              <RefreshCwIcon className={`h-3.5 w-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">Refresh</span>
            </button>

            <a
              href="/shop"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex !min-h-0 h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
            >
              <ExternalLinkIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Storefront</span>
            </a>

            <button
              onClick={() => logout()}
              className="inline-flex !min-h-0 h-8 items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/20 px-3 text-xs font-semibold text-red-200 hover:bg-red-500/30"
            >
              <LogOutIcon className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Admin Sub-Navigation */}
        <div className="mx-auto flex max-w-7xl gap-4 border-t border-white/10 px-4 sm:px-6 md:hidden">
          <button
            onClick={() => setActiveTab('overview')}
            className={`border-b-2 py-3 text-xs font-semibold transition-all ${
              activeTab === 'overview'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-ink-500 hover:text-ink'
            }`}
          >
            Dashboard Overview
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`border-b-2 py-3 text-xs font-semibold transition-all ${
              activeTab === 'products'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-ink-500 hover:text-ink'
            }`}
          >
            Catalogue & Inventory ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`border-b-2 py-3 text-xs font-semibold transition-all ${
              activeTab === 'orders'
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-ink-500 hover:text-ink'
            }`}
          >
            Orders & Fulfillment ({ordersTotal || orders.length})
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* ========================================================= */}
        {/* TAB 1: OVERVIEW & KPIS                                   */}
        {/* ========================================================= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-500">Total Store Revenue</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
                    <IndianRupeeIcon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 font-display text-2xl font-bold text-ink">
                  {formatInr(stats ? stats.totalRevenuePaise / 100 : 0)}
                </div>
                <p className="mt-1 text-[11px] text-ink-400">Paid customer orders</p>
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-500">Total Customer Orders</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <ShoppingCartIcon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 font-display text-2xl font-bold text-ink">
                  {stats?.totalOrders ?? orders.length}
                </div>
                <p className="mt-1 text-[11px] text-ink-400">All-time order volume</p>
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-500">Live Active Frames</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <PackageIcon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 font-display text-2xl font-bold text-ink">
                  {stats?.activeProducts ?? products.filter((p) => p.isActive).length}
                </div>
                <p className="mt-1 text-[11px] text-ink-400">
                  {products.length} total SKUs listed
                </p>
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-500">Low Stock Variants</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <AlertTriangleIcon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-3 font-display text-2xl font-bold text-amber-600">
                  {stats?.lowStockVariants ?? 0}
                </div>
                <p className="mt-1 text-[11px] text-ink-400">Items with ≤ 5 units left</p>
              </div>
            </div>

            {/* Quick Actions & Recent Orders */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Recent Orders Card */}
              <div className="lg:col-span-2 rounded-3xl border border-line bg-surface p-6 shadow-sm">
                <div className="flex items-center justify-between pb-4 border-b border-line">
                  <div>
                    <h3 className="font-display text-sm font-bold text-ink">Recent Store Orders</h3>
                    <p className="text-xs text-ink-500">Latest customer checkouts</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-primary-700 hover:text-primary-800"
                  >
                    View All Orders →
                  </button>
                </div>

                <div className="mt-4 overflow-x-auto">
                  {orders.length === 0 ? (
                    <div className="py-8 text-center text-xs text-ink-400">
                      No customer orders recorded yet.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-line text-ink-400">
                          <th className="pb-2 font-medium">Order ID</th>
                          <th className="pb-2 font-medium">Customer</th>
                          <th className="pb-2 font-medium">Total</th>
                          <th className="pb-2 font-medium">Status</th>
                          <th className="pb-2 font-medium text-right">Items</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.id} className="hover:bg-surface-50">
                            <td className="py-3 font-mono font-medium text-ink-700">
                              #{order.id.slice(0, 8)}
                            </td>
                            <td className="py-3">
                              <p className="font-medium text-ink">{order.shippingAddress?.fullName || 'Customer'}</p>
                              <p className="text-[11px] text-ink-400">{order.shippingAddress?.city}</p>
                            </td>
                            <td className="py-3 font-semibold text-ink">
                              {formatInr(order.totalPaise / 100)}
                            </td>
                            <td className="py-3">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  order.status === 'delivered'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : order.status === 'shipped'
                                      ? 'bg-blue-100 text-blue-800'
                                      : order.status === 'processing'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-surface-200 text-ink-700'
                                }`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="py-3 text-right text-ink-500">
                              {order.items?.length || 0} frame(s)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Quick Actions Panel */}
              <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">Quick Management</h3>
                  <p className="text-xs text-ink-500">Common administrative workflows</p>

                  <div className="mt-5 space-y-3">
                    <button
                      onClick={() => {
                        setActiveTab('products');
                        setShowAddProductModal(true);
                      }}
                      className="flex w-full items-center justify-between rounded-2xl border border-line p-3.5 text-left transition-all hover:border-primary-500 hover:bg-primary-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
                          <PlusIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink">Add New Frame</p>
                          <p className="text-[10px] text-ink-400">Publish a new eyewear design</p>
                        </div>
                      </div>
                      <span className="text-xs text-primary-700">→</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('products')}
                      className="flex w-full items-center justify-between rounded-2xl border border-line p-3.5 text-left transition-all hover:border-primary-500 hover:bg-primary-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                          <SlidersIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink">Update Inventory</p>
                          <p className="text-[10px] text-ink-400">Adjust stock counts for variants</p>
                        </div>
                      </div>
                      <span className="text-xs text-primary-700">→</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('orders')}
                      className="flex w-full items-center justify-between rounded-2xl border border-line p-3.5 text-left transition-all hover:border-primary-500 hover:bg-primary-50/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                          <TruckIcon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-ink">Fulfill Orders</p>
                          <p className="text-[10px] text-ink-400">Mark processing or shipped</p>
                        </div>
                      </div>
                      <span className="text-xs text-primary-700">→</span>
                    </button>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl bg-surface-100 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <ShieldCheckIcon className="h-4 w-4 text-primary-600" />
                    <span>Security & Privacy Active</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-500">
                    Biometric scans remain strictly client-side. Catalogue mutations enforce strict schema validation.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: CATALOGUE & INVENTORY MANAGEMENT                   */}
        {/* ========================================================= */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            {/* Header / Search / Add Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input
                  type="text"
                  placeholder="Search by frame name, shape, material, or SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-ink-400 focus:border-primary-600 focus:outline-none"
                />
              </div>

              <button
                onClick={() => setShowAddProductModal(true)}
                className="flex items-center justify-center gap-2 rounded-full bg-primary-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 active:scale-95"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Add New Frame</span>
              </button>
            </div>

            {/* Products Table */}
            <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface-50 text-ink-500">
                      <th className="py-3.5 pl-6 font-semibold">Frame Details</th>
                      <th className="py-3.5 font-semibold">Specs</th>
                      <th className="py-3.5 font-semibold">Base Price</th>
                      <th className="py-3.5 font-semibold">Variants & Stock</th>
                      <th className="py-3.5 font-semibold">Status</th>
                      <th className="py-3.5 pr-6 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-surface-50/70">
                        {/* Frame Details */}
                        <td className="py-4 pl-6">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-12 w-16 rounded-xl border border-line object-contain bg-white p-1"
                            />
                            <div>
                              <p className="font-display font-semibold text-ink text-sm">{p.name}</p>
                              <p className="text-[11px] text-ink-400">{p.brand} • #{p.id}</p>
                            </div>
                          </div>
                        </td>

                        {/* Specs */}
                        <td className="py-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-block rounded-md bg-surface-100 px-2 py-0.5 text-[10px] font-medium text-ink-600 uppercase">
                                {p.shape}
                              </span>
                              {p.tags?.some((t) => t.startsWith('model:')) && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-primary-100 px-1.5 py-0.5 text-[9px] font-bold text-primary-800">
                                  <BoxIcon className="h-2.5 w-2.5" /> 3D GLB
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-ink-500 capitalize">{p.material} • {p.frameWidthMm}mm</p>
                          </div>
                        </td>

                        {/* Base Price */}
                        <td className="py-4 font-semibold text-ink text-sm">
                          {formatInr(p.pricePaise / 100)}
                        </td>

                        {/* Variants & Stock Editor */}
                        <td className="py-4">
                          <div className="space-y-2 max-w-xs">
                            {p.variants.map((v) => {
                              const currentVal = editingStock[v.id] !== undefined ? editingStock[v.id] : v.stock;
                              const isModified = editingStock[v.id] !== undefined && editingStock[v.id] !== v.stock;
                              return (
                                <div key={v.id} className="flex items-center gap-2 text-[11px]">
                                  <span
                                    className="h-3 w-3 rounded-full border border-black/20 shrink-0"
                                    style={{ backgroundColor: v.hex }}
                                  />
                                  <span className="text-ink-700 truncate w-20">{v.color}</span>
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      min="0"
                                      value={currentVal}
                                      onChange={(e) =>
                                        setEditingStock((prev) => ({
                                          ...prev,
                                          [v.id]: parseInt(e.target.value) || 0
                                        }))
                                      }
                                      className="w-14 rounded-lg border border-line px-2 py-1 text-center font-mono text-xs focus:border-primary-600 focus:outline-none"
                                    />
                                    {isModified && (
                                      <button
                                        onClick={() => handleUpdateStock(v.id)}
                                        disabled={updatingVariantId === v.id}
                                        className="rounded-lg bg-primary-600 p-1 text-white hover:bg-primary-700 disabled:opacity-50"
                                        title="Save Stock"
                                      >
                                        <CheckIcon className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>
                                  {v.stock <= 5 && (
                                    <span className="text-[9px] font-bold text-amber-600">LOW</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4">
                          <button
                            onClick={() => handleToggleProductActive(p)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                              p.isActive
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-surface-200 text-ink-500 hover:bg-surface-300'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                p.isActive ? 'bg-emerald-600' : 'bg-ink-400'
                              }`}
                            />
                            {p.isActive ? 'Active' : 'Hidden'}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="py-4 pr-6 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEditModal(p)}
                              className="inline-flex !min-h-0 h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink-700 hover:bg-surface-100"
                              title="Edit Frame"
                            >
                              <PencilIcon className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              className="inline-flex !min-h-0 h-8 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                              title="Remove Frame"
                            >
                              <Trash2Icon className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                            <a
                              href={`/product/${p.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex !min-h-0 h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-medium text-ink-600 hover:bg-surface-100"
                            >
                              <span>Preview</span>
                              <ExternalLinkIcon className="h-3 w-3" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: ORDERS & FULFILLMENT                               */}
        {/* ========================================================= */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink-500 mr-2">Status Filter:</span>
              {['all', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => (
                <button
                  key={st}
                  onClick={() => setSelectedOrderStatus(st)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-all ${
                    selectedOrderStatus === st
                      ? 'bg-primary-600 text-white'
                      : 'border border-line bg-surface text-ink-600 hover:bg-surface-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Orders List */}
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="rounded-3xl border border-line bg-surface p-12 text-center text-ink-400">
                  <ShoppingCartIcon className="h-10 w-10 mx-auto text-ink-300" />
                  <p className="mt-3 text-sm font-semibold text-ink">No orders found</p>
                  <p className="mt-1 text-xs">No orders match the selected filter.</p>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-3xl border border-line bg-surface p-6 shadow-sm space-y-4"
                  >
                    {/* Order Top Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-mono text-sm font-bold text-ink">
                            Order #{order.id}
                          </h3>
                          <span className="rounded-full bg-surface-100 px-2 py-0.5 text-[10px] font-medium text-ink-500">
                            {new Date(order.createdAt).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-500">
                          Customer: <span className="font-semibold text-ink">{order.shippingAddress?.fullName}</span> ({order.shippingAddress?.email})
                        </p>
                      </div>

                      {/* Status Dropdown */}
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-ink-500">Status:</label>
                        <select
                          value={order.status}
                          onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                          className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink focus:border-primary-600 focus:outline-none"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    {/* Order Details Grid */}
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                      {/* Items List */}
                      <div className="md:col-span-2 space-y-3">
                        <h4 className="text-xs font-semibold text-ink-700 uppercase tracking-wider">
                          Ordered Items ({order.items.length})
                        </h4>
                        <div className="space-y-2">
                          {order.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-3 rounded-2xl border border-line bg-surface-50 p-3"
                            >
                              <img
                                src={item.image}
                                alt={item.productName}
                                className="h-10 w-14 rounded-lg border border-line object-contain bg-white"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-xs text-ink truncate">
                                  {item.productName}
                                </p>
                                <p className="text-[11px] text-ink-500">
                                  Color: {item.color} • Lens: {item.lensName}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-semibold text-xs text-ink">
                                  {formatInr(item.lineTotalPaise / 100)}
                                </p>
                                <p className="text-[10px] text-ink-400">Qty: {item.quantity}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Shipping & Payment Summary */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold text-ink-700 uppercase tracking-wider">
                          Delivery & Payment
                        </h4>
                        <div className="rounded-2xl border border-line bg-surface-50 p-4 text-xs space-y-2">
                          <div>
                            <p className="font-medium text-ink">{order.shippingAddress?.addressLine1}</p>
                            {order.shippingAddress?.addressLine2 && (
                              <p className="text-ink-600">{order.shippingAddress.addressLine2}</p>
                            )}
                            <p className="text-ink-600">
                              {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.postalCode}
                            </p>
                            <p className="text-ink-400">{order.shippingAddress?.country}</p>
                          </div>

                          <div className="pt-2 border-t border-line/60">
                            <div className="flex justify-between text-ink-600">
                              <span>Payment Status:</span>
                              <span className="font-bold text-emerald-700 uppercase">{order.paymentStatus}</span>
                            </div>
                            <div className="flex justify-between text-ink-600">
                              <span>Reference:</span>
                              <span className="font-mono text-[10px] text-ink-500">{order.paymentReference || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between font-bold text-sm text-ink pt-1 mt-1 border-t border-line/60">
                              <span>Order Total:</span>
                              <span>{formatInr(order.totalPaise / 100)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* ADD PRODUCT MODAL                                         */}
      {/* ========================================================= */}
      {showAddProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <h3 className="font-display text-base font-bold text-ink">Publish New Eyewear Frame</h3>
              <button
                onClick={() => setShowAddProductModal(false)}
                className="rounded-full p-1 text-ink-400 hover:bg-surface-100 hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Frame Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Nolan Aviator Bold"
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Brand</label>
                  <input
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Shape</label>
                  <select
                    value={newProdShape}
                    onChange={(e) => setNewProdShape(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="square">Square</option>
                    <option value="round">Round</option>
                    <option value="aviator">Aviator</option>
                    <option value="rectangle">Rectangle</option>
                    <option value="cat-eye">Cat Eye</option>
                    <option value="geometric">Geometric</option>
                    <option value="rimless">Rimless</option>
                    <option value="oval">Oval</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-700">Gender</label>
                  <select
                    value={newProdGender}
                    onChange={(e) => setNewProdGender(e.target.value as 'unisex' | 'men' | 'women')}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="unisex">Unisex</option>
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-700">Material</label>
                  <select
                    value={newProdMaterial}
                    onChange={(e) => setNewProdMaterial(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="acetate">Acetate</option>
                    <option value="titanium">Titanium</option>
                    <option value="metal">Metal</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Price (INR ₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(Number(e.target.value))}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-700">Frame Width (mm)</label>
                  <input
                    type="number"
                    min="110"
                    max="170"
                    value={newProdWidth}
                    onChange={(e) => setNewProdWidth(Number(e.target.value))}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Color Name</label>
                  <input
                    type="text"
                    value={newProdColor}
                    onChange={(e) => setNewProdColor(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-700">Hex Code</label>
                  <input
                    type="text"
                    value={newProdHex}
                    onChange={(e) => setNewProdHex(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-700">Initial Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={newProdStock}
                    onChange={(e) => setNewProdStock(Number(e.target.value))}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">3D Model Format (.glb / .gltf)</label>
                <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={MODEL_3D_PRESETS.some((m) => m.value === newProdModel3D) ? newProdModel3D : ''}
                    onChange={(e) => setNewProdModel3D(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    {MODEL_3D_PRESETS.map((m) => (
                      <option key={m.label} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Or custom /models/.../frame.glb URL"
                    value={newProdModel3D}
                    onChange={(e) => setNewProdModel3D(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 font-mono text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">Image URL (optional)</label>
                <input
                  type="text"
                  placeholder={`/frames/${newProdShape}.png`}
                  value={newProdImage}
                  onChange={(e) => setNewProdImage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-mono text-xs text-ink focus:border-primary-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">Description</label>
                <textarea
                  rows={2}
                  placeholder="Design details and craftsmanship..."
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowAddProductModal(false)}
                  className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink-600 hover:bg-surface-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingProduct}
                  className="rounded-full bg-primary-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {isSubmittingProduct ? 'Creating...' : 'Publish to Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* EDIT FRAME MODAL                                          */}
      {/* ========================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-surface p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <h3 className="font-display text-base font-bold text-ink">Edit Frame • {editingProduct.name}</h3>
                <p className="text-[11px] font-mono text-ink-400">#{editingProduct.id}</p>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="rounded-full p-1 text-ink-400 hover:bg-surface-100 hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Frame Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Brand</label>
                  <input
                    type="text"
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Shape</label>
                  <select
                    value={editShape}
                    onChange={(e) => setEditShape(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="square">Square</option>
                    <option value="round">Round</option>
                    <option value="aviator">Aviator</option>
                    <option value="rectangle">Rectangle</option>
                    <option value="cat-eye">Cat Eye</option>
                    <option value="geometric">Geometric</option>
                    <option value="rimless">Rimless</option>
                    <option value="oval">Oval</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value as 'unisex' | 'men' | 'women')}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="unisex">Unisex</option>
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Material</label>
                  <select
                    value={editMaterial}
                    onChange={(e) => setEditMaterial(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    <option value="acetate">Acetate</option>
                    <option value="titanium">Titanium</option>
                    <option value="metal">Metal</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Price (INR ₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-700">Frame Width (mm)</label>
                  <input
                    type="number"
                    min="100"
                    max="180"
                    value={editWidth}
                    onChange={(e) => setEditWidth(Number(e.target.value))}
                    required
                    className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">3D Model Format (.glb / .gltf)</label>
                <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={MODEL_3D_PRESETS.some((m) => m.value === editModel3D) ? editModel3D : ''}
                    onChange={(e) => setEditModel3D(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  >
                    {MODEL_3D_PRESETS.map((m) => (
                      <option key={m.label} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Or custom .glb / .gltf URL"
                    value={editModel3D}
                    onChange={(e) => setEditModel3D(e.target.value)}
                    className="w-full rounded-xl border border-line px-3 py-2 font-mono text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">Image URL</label>
                <input
                  type="text"
                  value={editImage}
                  onChange={(e) => setEditImage(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 font-mono text-xs text-ink focus:border-primary-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-700">Description</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-xs text-ink focus:border-primary-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-4 rounded-xl border border-line bg-surface-50 p-3 text-xs font-medium text-ink-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsActive} onChange={(e) => setEditIsActive(e.target.checked)} className="h-4 w-4 rounded text-primary-600" />
                  Active in Store
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsFeatured} onChange={(e) => setEditIsFeatured(e.target.checked)} className="h-4 w-4 rounded text-primary-600" />
                  Featured
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsTrending} onChange={(e) => setEditIsTrending(e.target.checked)} className="h-4 w-4 rounded text-primary-600" />
                  Trending
                </label>
              </div>

              {/* Add New Variant Section */}
              <div className="rounded-xl border border-line p-3">
                <p className="text-xs font-semibold text-ink-700 mb-2">Add Color Variant</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_80px_auto]">
                  <input
                    type="text"
                    placeholder="Color (e.g. Champagne)"
                    value={newVarColor}
                    onChange={(e) => setNewVarColor(e.target.value)}
                    className="rounded-xl border border-line px-3 py-1.5 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newVarHex}
                    onChange={(e) => setNewVarHex(e.target.value)}
                    className="rounded-xl border border-line px-2 py-1.5 font-mono text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={newVarStock}
                    onChange={(e) => setNewVarStock(Number(e.target.value))}
                    className="rounded-xl border border-line px-2 py-1.5 text-xs text-ink focus:border-primary-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isAddingVariant || !newVarColor.trim()}
                    onClick={handleAddVariant}
                    className="rounded-xl bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink-700 disabled:opacity-40"
                  >
                    {isAddingVariant ? '...' : '+ Add'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink-600 hover:bg-surface-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="rounded-full bg-primary-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
