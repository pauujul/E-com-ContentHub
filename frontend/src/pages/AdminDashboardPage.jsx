import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import InvoiceReceiptModal from '../components/InvoiceReceiptModal';
import { formatWitaDateTime } from '../utils/dateHelper';

export default function AdminDashboardPage() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();

  // Active Admin Menu (1 s.d. 9 sesuai spesifikasi)
  const [activeMenu, setActiveMenu] = useState('dashboard');

  // Reset scroll ke atas saat tab menu admin berganti
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const mainEl = document.querySelector('main');
    if (mainEl && typeof mainEl.scrollTo === 'function') {
      mainEl.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [activeMenu]);

  // Loading & Feedback
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // 1. Dashboard State
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [previewProofOrder, setPreviewProofOrder] = useState(null);
  const [previewReceiptOrder, setPreviewReceiptOrder] = useState(null);
  const [verifyingOrderId, setVerifyingOrderId] = useState(null);
  // Multi-Filtering & Real-Time Search Orders State
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all'); // 'all' | 'paid' | 'pending'

  // 2. Users Management State
  const [usersList, setUsersList] = useState([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'customer',
    phone: '',
    business_name: '',
    industry: 'Kuliner & F&B',
    avatar_url: '',
  });

  // Monitoring Jadwal Konten Pengguna State
  const [allUserPosts, setAllUserPosts] = useState([]);
  const [postSearchQuery, setPostSearchQuery] = useState('');
  const [postStageFilter, setPostStageFilter] = useState('ALL');
  const [selectedPostDetail, setSelectedPostDetail] = useState(null);

  // 3. Subscription Catalog State
  const [plans, setPlans] = useState([]);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    sku: '',
    name: '',
    description: '',
    price: '',
    billing_cycle: 'Bulanan',
    featuresText: '',
    badge: '',
    is_hero: false,
    is_active: true,
  });

  // 3B. Hero Slides CMS State
  const [heroSlides, setHeroSlides] = useState([]);
  const [heroModalOpen, setHeroModalOpen] = useState(false);
  const [editingHeroSlide, setEditingHeroSlide] = useState(null);
  const [heroSlideForm, setHeroSlideForm] = useState({
    title: '',
    subtitle: '',
    image_url: '',
    cta_text: 'Pilih Paket Langganan',
    cta_link: '#pricing',
    order_index: 0,
    is_active: true,
  });
  const [savingHeroSlide, setSavingHeroSlide] = useState(false);

  // 3C. Content Templates CMS State (Kelola Template Canva)
  const [adminTemplates, setAdminTemplates] = useState([]);
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState('all');
  const [templateFormatFilter, setTemplateFormatFilter] = useState('all');
  const [templateTierFilter, setTemplateTierFilter] = useState('all');
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateForm, setTemplateForm] = useState({
    title: '',
    description: '',
    category: 'Promosi',
    format_ratio: '1:1',
    access_tier: 'free',
    thumbnail_url: '',
    canva_url: '',
    is_active: true,
  });
  const [savingTemplate, setSavingTemplate] = useState(false);

  // 4 & 5. Legal State & Sub-tab
  const [legalSubTab, setLegalSubTab] = useState('terms'); // 'terms' | 'privacy'
  const [termsData, setTermsData] = useState(null);
  const [privacyData, setPrivacyData] = useState(null);
  // 6. Partnerships State
  const [partnershipData, setPartnershipData] = useState(null);
  // 7. Blog State
  const [articles, setArticles] = useState([]);
  const [articleModalOpen, setArticleModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [articleForm, setArticleForm] = useState({
    title: '',
    slug: '',
    description: '',
    image_url: '',
    author: 'Editorial ContentHub',
    category: 'Strategi Konten',
  });
  const [articleLogs, setArticleLogs] = useState([]);
  // 8. About State
  const [aboutData, setAboutData] = useState(null);

  // 9. Web Settings State (3 Tab: General, Email, Payment)
  const [settingsTab, setSettingsTab] = useState('general'); // 'general' | 'email' | 'payment'
  const [generalSettings, setGeneralSettings] = useState({
    tagline: '',
    description: '',
    logo_url: '',
    favicon_url: '',
    support_email: '',
    support_phone: '',
    address: '',
    social_instagram: '',
    social_tiktok: '',
  });
  const [emailSettings, setEmailSettings] = useState({
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_from: 'no-reply@contenthub.id',
    smtp_user: '',
    smtp_pass: '',
    smtp_secure: false,
    templates: {
      welcome: { subject: '', body: '' },
      invoice: { subject: '', body: '' },
      reset_password: { subject: '', body: '' },
    },
  });
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [paymentSettings, setPaymentSettings] = useState({
    mode: 'sandbox',
    provider: 'Midtrans',
    server_key: '',
    client_key: '',
    merchant_id: '',
    supported_channels: [],
  });

  // Load All Data
  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [
        statsRes,
        ordersRes,
        usersRes,
        productsRes,
        termsRes,
        privacyRes,
        partnershipsRes,
        articlesRes,
        aboutRes,
        settingsRes,
        postsRes,
        heroSlidesRes,
        templatesRes,
      ] = await Promise.all([
        api.getAdminStats().catch((e) => { console.warn('stats err:', e); return { success: false, data: null }; }),
        api.getOrders().catch((e) => { console.warn('orders err:', e); return { success: false, data: [] }; }),
        api.getUsers().catch((e) => { console.warn('users err:', e); return { success: false, data: [] }; }),
        api.getProducts(true).catch((e) => { console.warn('products err:', e); return { success: false, data: [] }; }),
        api.getContent('terms').catch((e) => { console.warn('terms err:', e); return { success: false, data: [] }; }),
        api.getContent('privacy').catch((e) => { console.warn('privacy err:', e); return { success: false, data: [] }; }),
        api.getContent('partnerships').catch((e) => { console.warn('partnerships err:', e); return { success: false, data: [] }; }),
        api.getContent('articles').catch((e) => { console.warn('articles err:', e); return { success: false, data: [] }; }),
        api.getContent('about').catch((e) => { console.warn('about err:', e); return { success: false, data: [] }; }),
        api.getSettings().catch((e) => { console.warn('settings err:', e); return { success: false, data: null }; }),
        api.getPosts().catch((e) => { console.warn('posts err:', e); return { success: false, data: [] }; }),
        api.getAdminHeroSlides().catch((e) => { console.warn('hero slides err:', e); return { success: false, data: [] }; }),
        api.getAdminTemplates().catch((e) => { console.warn('admin templates err:', e); return { success: false, data: [] }; }),
      ]);

      if (statsRes.success) setStats(statsRes.data);
      if (ordersRes.success) setOrders(ordersRes.data);
      if (usersRes.success) setUsersList(usersRes.data);
      if (productsRes.success) setPlans(productsRes.data);
      if (postsRes && postsRes.success) setAllUserPosts(postsRes.data);
      if (heroSlidesRes && heroSlidesRes.success) setHeroSlides(heroSlidesRes.data);
      if (templatesRes && templatesRes.success) setAdminTemplates(templatesRes.data);
      if (termsRes.success && termsRes.data?.length > 0) setTermsData(termsRes.data[0]);
      if (privacyRes.success && privacyRes.data?.length > 0) setPrivacyData(privacyRes.data[0]);
      if (partnershipsRes.success && partnershipsRes.data?.length > 0) setPartnershipData(partnershipsRes.data[0]);
      if (articlesRes.success) setArticles(articlesRes.data);
      api.getArticleLogs().then(r => { if (r?.success && r.data) setArticleLogs(r.data); }).catch(() => {});
      if (aboutRes.success && aboutRes.data?.length > 0) setAboutData(aboutRes.data[0]);

      if (settingsRes.success && settingsRes.data) {
        if (settingsRes.data.general) setGeneralSettings(settingsRes.data.general);
        if (settingsRes.data.email) setEmailSettings(settingsRes.data.email);
        if (settingsRes.data.payment_gateway) setPaymentSettings(settingsRes.data.payment_gateway);
      }
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
  }, []);

  const showToast = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4000);
  };

  // 1. Order Status Update
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await api.updateOrderStatus(orderId, newStatus);
      if (res.success) {
        showToast(res.message);
        // Refresh orders & stats
        const ordersRes = await api.getOrders();
        if (ordersRes.success) setOrders(ordersRes.data);
        const statsRes = await api.getAdminStats();
        if (statsRes.success) setStats(statsRes.data);
      }
    } catch (err) {
      console.error('Error updating order:', err);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // 1b. Verifikasi Pembayaran Manual (Terima / Tolak)
  const handleVerifyOrder = async (orderId, action) => {
    setVerifyingOrderId(orderId);
    try {
      const res = await api.verifyOrder(orderId, action);
      if (res.success) {
        showToast(res.message);
        // Refresh orders & stats
        const ordersRes = await api.getOrders();
        if (ordersRes.success) setOrders(ordersRes.data);
        const statsRes = await api.getAdminStats();
        if (statsRes.success) setStats(statsRes.data);
        setPreviewProofOrder(null);
      }
    } catch (err) {
      console.error('Error verifying order:', err);
      alert('Gagal memproses verifikasi: ' + (err.response?.data?.message || err.message));
    } finally {
      setVerifyingOrderId(null);
    }
  };

  // 2. Users Management Actions
  const handleOpenUserModal = (user = null) => {
    if (user) {
      setEditingUser(user);
      setUserForm({
        name: user.name,
        email: user.email,
        password: '',
        role: user.role === 'editor' ? 'customer' : (user.role || 'customer'),
        phone: user.phone || '',
        business_name: user.business_name || '',
        industry: user.industry || 'Kuliner & F&B',
        avatar_url: user.avatar_url || '',
      });
    } else {
      setEditingUser(null);
      setUserForm({
        name: '',
        email: '',
        password: '',
        role: 'customer',
        phone: '',
        business_name: '',
        industry: 'Kuliner & F&B',
        avatar_url: '',
      });
    }
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (editingUser) {
        const res = await api.updateUser(editingUser.id, userForm);
        if (res.success) showToast('Data pengguna berhasil diperbarui.');
      } else {
        const res = await api.createUser(userForm);
        if (res.success) showToast('Pengguna baru berhasil ditambahkan.');
      }
      setUserModalOpen(false);
      const usersRes = await api.getUsers();
      if (usersRes.success) setUsersList(usersRes.data);
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleDeleteUser = async (id, name) => {
    if (!window.confirm(`Hapus pengguna '${name}' secara permanen?`)) return;
    try {
      const res = await api.deleteUser(id);
      if (res.success) {
        showToast(`Pengguna '${name}' berhasil dihapus.`);
        const usersRes = await api.getUsers();
        if (usersRes.success) setUsersList(usersRes.data);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // 3. Catalog Management Actions
  const handleOpenPlanModal = (plan = null) => {
    if (plan) {
      setEditingPlan(plan);
      const feats = Array.isArray(plan.features) ? plan.features.join('\n') : '';
      setPlanForm({
        sku: plan.sku,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        billing_cycle: plan.billing_cycle,
        featuresText: feats,
        badge: plan.badge || '',
        is_hero: Boolean(plan.is_hero),
        is_active: plan.is_active !== false,
      });
    } else {
      setEditingPlan(null);
      setPlanForm({
        sku: '',
        name: '',
        description: '',
        price: '',
        billing_cycle: 'Bulanan',
        featuresText: '',
        badge: '',
        is_hero: false,
        is_active: true,
      });
    }
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    const features = planForm.featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);

    const payload = {
      ...planForm,
      features,
    };

    try {
      if (editingPlan) {
        const res = await api.updateProduct(editingPlan.id, payload);
        if (res.success) showToast('Paket langganan berhasil diperbarui.');
      } else {
        const res = await api.createProduct(payload);
        if (res.success) showToast('Paket langganan baru berhasil ditambahkan.');
      }
      setPlanModalOpen(false);
      const productsRes = await api.getProducts(true);
      if (productsRes.success) setPlans(productsRes.data);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeletePlan = async (id, name) => {
    if (!window.confirm(`Hapus paket '${name}'?`)) return;
    try {
      const res = await api.deleteProduct(id);
      if (res.success) {
        showToast(`Paket '${name}' berhasil dihapus.`);
        const productsRes = await api.getProducts(true);
        if (productsRes.success) setPlans(productsRes.data);
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // 3B. Hero Slides Actions
  const handleOpenAddHeroModal = () => {
    setEditingHeroSlide(null);
    const nextOrder = heroSlides.length > 0 ? Math.max(...heroSlides.map((s) => s.order_index || 0)) + 1 : 1;
    setHeroSlideForm({
      title: '',
      subtitle: '',
      image_url: '',
      cta_text: 'Pilih Paket Langganan',
      cta_link: '#pricing',
      order_index: nextOrder,
      is_active: true,
    });
    setHeroModalOpen(true);
  };

  const handleOpenEditHeroModal = (slide) => {
    setEditingHeroSlide(slide);
    setHeroSlideForm({
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      image_url: slide.image_url || '',
      cta_text: slide.cta_text || '',
      cta_link: slide.cta_link || '',
      order_index: slide.order_index !== undefined ? slide.order_index : 0,
      is_active: slide.is_active !== undefined ? slide.is_active : true,
    });
    setHeroModalOpen(true);
  };

  const handleSaveHeroSlide = async (e) => {
    e.preventDefault();
    if (!heroSlideForm.title.trim()) {
      alert('Judul banner slide wajib diisi');
      return;
    }
    if (!heroSlideForm.image_url.trim()) {
      alert('URL gambar banner slide wajib diisi');
      return;
    }

    setSavingHeroSlide(true);
    try {
      if (editingHeroSlide) {
        const res = await api.updateHeroSlide(editingHeroSlide.id, heroSlideForm);
        if (res.success) {
          showToast('Hero slide berhasil diperbarui.');
          setHeroModalOpen(false);
          const refreshed = await api.getAdminHeroSlides();
          if (refreshed.success) setHeroSlides(refreshed.data);
        }
      } else {
        const res = await api.createHeroSlide(heroSlideForm);
        if (res.success) {
          showToast('Hero slide baru berhasil ditambahkan.');
          setHeroModalOpen(false);
          const refreshed = await api.getAdminHeroSlides();
          if (refreshed.success) setHeroSlides(refreshed.data);
        }
      }
    } catch (err) {
      console.error('Error saving hero slide:', err);
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan hero slide');
    } finally {
      setSavingHeroSlide(false);
    }
  };

  const handleToggleHeroSlideActive = async (slide) => {
    try {
      const newStatus = !slide.is_active;
      setHeroSlides((prev) =>
        prev.map((s) => (s.id === slide.id ? { ...s, is_active: newStatus } : s))
      );
      const res = await api.updateHeroSlide(slide.id, { is_active: newStatus });
      if (res.success) {
        showToast(`Status slide '${slide.title}' diubah ke ${newStatus ? 'Aktif' : 'Nonaktif'}.`);
      } else {
        const refreshed = await api.getAdminHeroSlides();
        if (refreshed.success) setHeroSlides(refreshed.data);
      }
    } catch (err) {
      console.error('Error toggling hero slide active:', err);
      const refreshed = await api.getAdminHeroSlides();
      if (refreshed.success) setHeroSlides(refreshed.data);
      alert('Gagal mengubah status penayangan slide');
    }
  };

  const handleDeleteHeroSlide = async (id, title) => {
    if (!window.confirm(`Hapus hero slide '${title}'?`)) return;
    try {
      const res = await api.deleteHeroSlide(id);
      if (res.success) {
        showToast(`Hero slide '${title}' berhasil dihapus.`);
        const refreshed = await api.getAdminHeroSlides();
        if (refreshed.success) setHeroSlides(refreshed.data);
      }
    } catch (err) {
      console.error('Error deleting hero slide:', err);
      alert(err.response?.data?.message || err.message || 'Gagal menghapus hero slide');
    }
  };

  // 3C. Content Templates CMS Handlers (Kelola Template)
  const handleOpenAddTemplateModal = () => {
    setEditingTemplate(null);
    setTemplateForm({
      title: '',
      description: '',
      category: 'Promosi',
      format_ratio: '1:1',
      access_tier: 'free',
      thumbnail_url: '',
      canva_url: '',
      is_active: true,
    });
    setTemplateModalOpen(true);
  };

  const handleOpenEditTemplateModal = (template) => {
    setEditingTemplate(template);
    setTemplateForm({
      title: template.title || '',
      description: template.description || '',
      category: template.category || 'Promosi',
      format_ratio: template.format_ratio || '1:1',
      access_tier: template.access_tier || 'free',
      thumbnail_url: template.thumbnail_url || '',
      canva_url: template.canva_url || '',
      is_active: template.is_active !== false,
    });
    setTemplateModalOpen(true);
  };

  const handleToggleTemplateActive = async (template) => {
    try {
      const updatedStatus = !template.is_active;
      // Optimistic update
      setAdminTemplates((prev) =>
        prev.map((t) => (t.id === template.id ? { ...t, is_active: updatedStatus } : t))
      );
      const res = await api.updateTemplate(template.id, { is_active: updatedStatus });
      if (res.success) {
        showToast(`Template "${template.title}" ${updatedStatus ? 'berhasil diaktifkan' : 'dinonaktifkan'}.`);
      } else {
        const refreshed = await api.getAdminTemplates();
        if (refreshed.success) setAdminTemplates(refreshed.data);
      }
    } catch (err) {
      const refreshed = await api.getAdminTemplates();
      if (refreshed.success) setAdminTemplates(refreshed.data);
      alert(err.response?.data?.message || err.message || 'Gagal mengubah status template');
    }
  };

  const handleDeleteTemplate = async (templateId, templateTitle) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus template "${templateTitle}" secara permanen?`)) {
      return;
    }
    try {
      const res = await api.deleteTemplate(templateId);
      if (res.success) {
        setAdminTemplates((prev) => prev.filter((t) => t.id !== templateId));
        showToast(`Template "${templateTitle}" berhasil dihapus.`);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus template');
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!templateForm.title.trim()) {
      alert('Judul template wajib diisi!');
      return;
    }
    if (!templateForm.thumbnail_url.trim()) {
      alert('URL thumbnail wajib diisi!');
      return;
    }
    if (!templateForm.canva_url.trim()) {
      alert('URL template Canva wajib diisi!');
      return;
    }

    // Validasi Canva URL
    const canvaUrlLower = templateForm.canva_url.toLowerCase();
    if (!canvaUrlLower.includes('canva.com')) {
      alert('URL template harus berasal dari domain resmi Canva (canva.com).');
      return;
    }
    if (canvaUrlLower.includes('/edit')) {
      alert('Gunakan Template Link Canva (mode=preview), bukan link editor (/edit) agar desain master tidak rusak.');
      return;
    }
    if (!templateForm.canva_url.includes('mode=preview')) {
      alert('Gunakan Template Link Canva (mode=preview), bukan link editor (/edit) agar desain master tidak rusak.');
      return;
    }

    setSavingTemplate(true);
    try {
      if (editingTemplate) {
        const res = await api.updateTemplate(editingTemplate.id, templateForm);
        if (res.success) {
          setAdminTemplates((prev) =>
            prev.map((t) => (t.id === editingTemplate.id ? res.data : t))
          );
          setTemplateModalOpen(false);
          showToast(`Template "${res.data.title}" berhasil diperbarui!`);
        }
      } else {
        const res = await api.createTemplate(templateForm);
        if (res.success) {
          setAdminTemplates((prev) => [res.data, ...prev]);
          setTemplateModalOpen(false);
          showToast(`Template "${res.data.title}" berhasil ditambahkan!`);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan template');
    } finally {
      setSavingTemplate(false);
    }
  };

  // 4-6. Content Saves (Terms, Privacy, Partnerships, About)
  const handleSaveTerms = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateContent('terms', termsData.id, termsData);
      if (res.success) showToast('Konten Syarat & Ketentuan berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateContent('privacy', privacyData.id, privacyData);
      if (res.success) showToast('Konten Kebijakan & Privasi berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSavePartnership = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateContent('partnerships', partnershipData.id, partnershipData);
      if (res.success) showToast('Konten Kerja Sama & Integrasi Canva berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveAbout = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateContent('about', aboutData.id, aboutData);
      if (res.success) showToast('Konten Profil Perusahaan About berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  // 7. Blog CRUD
  const handleOpenArticleModal = (article = null) => {
    if (article) {
      setEditingArticle(article);
      setArticleForm({
        title: article.title,
        slug: article.slug,
        description: article.description,
        image_url: article.image_url || '',
        author: article.author || currentUser?.name || 'Jerry Hernis',
        category: article.category || 'Strategi Konten',
      });
    } else {
      setEditingArticle(null);
      setArticleForm({
        title: '',
        slug: '',
        description: '',
        image_url: '',
        author: currentUser?.name || 'Jerry Hernis',
        category: 'Strategi Konten',
      });
    }
    setArticleModalOpen(true);
  };

  const handleSaveArticle = async (e) => {
    e.preventDefault();
    try {
      const activeAdminName = currentUser?.name || articleForm.author || 'Jerry Hernis';
      const payload = { ...articleForm, author: activeAdminName };

      if (editingArticle) {
        const res = await api.updateContent('articles', editingArticle.id, payload);
        if (res.success) showToast(`Artikel blog berhasil diperbarui oleh ${activeAdminName}.`);
      } else {
        const res = await api.createContent('articles', payload);
        if (res.success) showToast(`Artikel blog baru berhasil diterbitkan oleh ${activeAdminName}.`);
      }
      setArticleModalOpen(false);
      const resArticles = await api.getContent('articles');
      if (resArticles.success) setArticles(resArticles.data);
      api.getArticleLogs().then(r => { if (r?.success && r.data) setArticleLogs(r.data); });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteArticle = async (id, title) => {
    if (!window.confirm(`Hapus artikel '${title}'?`)) return;
    try {
      const res = await api.deleteContent('articles', id);
      if (res.success) {
        showToast('Artikel berhasil dihapus.');
        const resArticles = await api.getContent('articles');
        if (resArticles.success) setArticles(resArticles.data);
        api.getArticleLogs().then(r => { if (r?.success && r.data) setArticleLogs(r.data); });
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // 9. Web Settings Saves
  const handleSaveGeneralSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateGeneralSettings(generalSettings);
      if (res.success) showToast('General Settings berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveEmailSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateEmailSettings(emailSettings);
      if (res.success) showToast('Konfigurasi SMTP dan Template Email berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmailAddress) {
      alert('Masukkan alamat email tujuan untuk uji coba.');
      return;
    }
    try {
      const res = await api.testEmail(testEmailAddress);
      if (res.simulated) {
        alert(res.message);
      } else if (res.success) {
        showToast(res.message);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message);
    }
  };

  const handleSavePaymentSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updatePaymentSettings(paymentSettings);
      if (res.success) showToast('Kredensial Payment Gateway & Transaksi berhasil disimpan!');
    } catch (err) {
      alert(err.message);
    }
  };

  // Menu items list
  const adminMenuItems = [
    { key: 'dashboard', label: 'Ringkasan Dashboard', icon: 'dashboard' },
    { key: 'users', label: 'Kelola Pengguna', icon: 'group' },
    { key: 'user_posts', label: 'Jadwal Konten Pengguna', icon: 'event_note' },
    { key: 'catalog', label: 'Katalog Paket Langganan', icon: 'loyalty' },
    { key: 'hero_slides', label: 'Kelola Hero Slide', icon: 'view_carousel' },
    { key: 'templates', label: 'Kelola Template', icon: 'auto_awesome_motion' },
    { key: 'legal', label: 'S&K & Kebijakan Privasi', icon: 'policy' },
    { key: 'partnerships', label: 'Kerja Sama (Canva)', icon: 'handshake' },
    { key: 'blog', label: 'Kelola Artikel Blog', icon: 'menu_book' },
    { key: 'about', label: 'Kelola Halaman About', icon: 'info' },
    { key: 'settings', label: 'Pengaturan Sistem Web', icon: 'settings' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex">
      {/* ======================================================== */}
      {/* SIDEBAR ADMIN PANEL - TEMA RESMI CONTENTHUB (WHITE & BLUE) */}
      {/* ======================================================== */}
      <aside className="fixed left-0 top-0 h-screen w-64 bg-white border-r border-slate-200 z-40 flex flex-col shadow-xs">
        {/* Admin Brand Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center text-white shadow-md shadow-primary/20 flex-shrink-0">
              <span className="material-symbols-outlined text-2xl">admin_panel_settings</span>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800 leading-tight">Admin Console</h2>
              <span className="text-[10px] uppercase font-bold tracking-wider text-primary">ContentHub HQ</span>
            </div>
          </div>
        </div>

        {/* Menu Navigasi Admin */}
        <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 px-3 py-1.5 block">
            Menu Manajemen
          </span>

          {adminMenuItems.map((menu) => {
            const isSelected = activeMenu === menu.key || (menu.key === 'legal' && (activeMenu === 'terms' || activeMenu === 'privacy'));
            return (
              <button
                key={menu.key}
                type="button"
                onClick={() => setActiveMenu(menu.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-xs text-left cursor-pointer transition-colors duration-100 outline-none focus:outline-none focus:ring-0 focus-visible:outline-none active:outline-none select-none border-0 ${
                  isSelected
                    ? 'bg-primary/10 text-primary font-bold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-primary'
                }`}
                style={{ outline: 'none', WebkitTapHighlightColor: 'transparent', boxShadow: 'none' }}
              >
                <span className={`material-symbols-outlined text-lg ${isSelected ? 'text-primary font-bold' : 'text-slate-400'}`}>
                  {menu.icon}
                </span>
                <span className="truncate">{menu.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer Admin Sidebar */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50 space-y-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-slate-200/80 shadow-xs">
            <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs flex-shrink-0">
              {currentUser?.name ? currentUser.name.charAt(0) : 'A'}
            </div>
            <div className="truncate flex-1">
              <p className="text-xs font-bold text-slate-800 truncate">{currentUser?.name || 'Administrator'}</p>
              <p className="text-[10px] text-slate-500 font-medium truncate">Super Admin</p>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="w-full py-2.5 px-3 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shadow-xs"
          >
            <span className="material-symbols-outlined text-base">dashboard</span>
            <span>Buka Workspace User</span>
          </Link>

          <button
            onClick={() => {
              logout();
            }}
            className="w-full py-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">logout</span>
            Keluar Sesi
          </button>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* MAIN CONTENT AREA */}
      {/* ======================================================== */}
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Top Bar Header */}
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  Panel Administrator
                </span>
                <span className="text-xs text-slate-400">• Status: Tersinkronisasi Otomatis</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
                {adminMenuItems.find((m) => m.key === activeMenu)?.label || 'Dashboard'}
              </h1>
            </div>

            <button
              onClick={loadAllAdminData}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 shadow-xs flex items-center gap-1.5 transition-all"
            >
              <span className="material-symbols-outlined text-sm">refresh</span>
              Segarkan Data Server
            </button>
          </header>

          {/* Feedback Toast */}
          {feedbackMsg && (
            <div className="p-4 bg-green-50 text-green-800 rounded-2xl text-xs font-bold border border-green-200 flex items-center gap-2 animate-in fade-in duration-200">
              <span className="material-symbols-outlined text-base text-green-600">check_circle</span>
              <span>{feedbackMsg}</span>
            </div>
          )}

          {/* ======================================================== */}
          {/* 1. MENU: DASHBOARD (RINGKASAN UTAMA & TABEL ORDERS) */}
          {/* ======================================================== */}
          {activeMenu === 'dashboard' && (
            <div className="space-y-8 animate-in fade-in duration-200">
              {/* 4 Kotak Teks Statistik Transaksi di Bagian Atas */}
              {stats && (
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Total Pendapatan (Paid)
                    </span>
                    <p className="text-2xl font-extrabold text-primary">
                      Rp {parseFloat(stats.total_revenue || 0).toLocaleString('id-ID')}
                    </p>
                    <span className="text-[10px] font-bold text-green-600 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">verified</span>
                      Terverifikasi Sistem
                    </span>
                  </div>

                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Total Transaksi Pesanan
                    </span>
                    <p className="text-2xl font-extrabold text-slate-800">{stats.total_orders}</p>
                    <span className="text-[10px] font-bold text-slate-400">
                      {stats.paid_orders} Paid • {stats.pending_orders} Pending
                    </span>
                  </div>

                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Pesanan Butuh Verifikasi
                    </span>
                    <p className="text-2xl font-extrabold text-amber-600">{stats.pending_orders}</p>
                    <span className="text-[10px] font-bold text-amber-700">Menunggu Tindakan Admin</span>
                  </div>

                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Total Pengguna Terdaftar
                    </span>
                    <p className="text-2xl font-extrabold text-secondary">{stats.total_users}</p>
                    <span className="text-[10px] font-bold text-slate-400">{stats.total_customers} Customer UMKM</span>
                  </div>
                </section>
              )}

              {/* Tabel Daftar Transaksi Pembelian Subscription (`orders`) */}
              {(() => {
                const orderStats = {
                  all: orders.length,
                  paid: orders.filter((o) => {
                    const st = (o.status || '').toLowerCase();
                    const trk = (o.tracking_status || '').toLowerCase();
                    return st === 'paid' || trk === 'lunas';
                  }).length,
                  pending: orders.filter((o) => {
                    const st = (o.status || '').toLowerCase();
                    const trk = (o.tracking_status || '').toLowerCase();
                    return (
                      st === 'pending' ||
                      st === 'unpaid' ||
                      trk === 'menunggu_verifikasi' ||
                      trk === 'menunggu_pembayaran' ||
                      trk === 'pending'
                    );
                  }).length,
                };

                const filteredOrders = orders.filter((ord) => {
                  const st = (ord.status || '').toLowerCase();
                  const trk = (ord.tracking_status || '').toLowerCase();
                  const isPaid = st === 'paid' || trk === 'lunas';
                  const isPending =
                    st === 'pending' ||
                    st === 'unpaid' ||
                    trk === 'menunggu_verifikasi' ||
                    trk === 'menunggu_pembayaran' ||
                    trk === 'pending';

                  if (orderStatusFilter === 'paid' && !isPaid) return false;
                  if (orderStatusFilter === 'pending' && !isPending) return false;

                  if (orderSearchQuery.trim()) {
                    const q = orderSearchQuery.toLowerCase().trim();
                    const matchName = (ord.customer_name || '').toLowerCase().includes(q);
                    const matchEmail = (ord.customer_email || '').toLowerCase().includes(q);
                    const matchOrderNo = (ord.order_number || '').toLowerCase().includes(q);
                    if (!matchName && !matchEmail && !matchOrderNo) return false;
                  }

                  return true;
                });

                return (
                  <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden p-6 space-y-5">
                    {/* Header Tabel Orders */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                          <span className="material-symbols-outlined text-primary">receipt_long</span>
                          Daftar Transaksi Pembelian Subscription (Tabel Orders)
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Terhubung langsung ke sistem pencatatan transaksi dengan timestamp presisi zona waktu WITA.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold bg-primary/10 text-primary px-3 py-1 rounded-full">
                          {filteredOrders.length} dari {orders.length} Transaksi Ditampilkan
                        </span>
                      </div>
                    </div>

                    {/* Bar Kontrol Multi-Filtering & Pencarian Real-Time */}
                    <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between pt-1">
                      {/* Tab Filter Status Cepat dengan Badge Counter */}
                      <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200/80 gap-1 overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => setOrderStatusFilter('all')}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                            orderStatusFilter === 'all'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                          }`}
                        >
                          <span>Semua</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              orderStatusFilter === 'all'
                                ? 'bg-primary/10 text-primary'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {orderStats.all}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOrderStatusFilter('paid')}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                            orderStatusFilter === 'paid'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-emerald-700 hover:bg-slate-200/50'
                          }`}
                        >
                          <span>Lunas</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              orderStatusFilter === 'paid'
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {orderStats.paid}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOrderStatusFilter('pending')}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                            orderStatusFilter === 'pending'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:text-amber-700 hover:bg-slate-200/50'
                          }`}
                        >
                          <span>Tunggu Bayar</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              orderStatusFilter === 'pending'
                                ? 'bg-white/20 text-white'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {orderStats.pending}
                          </span>
                        </button>
                      </div>

                      {/* Search Bar Real-Time */}
                      <div className="relative flex-1 max-w-md">
                        <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-lg pointer-events-none">
                          search
                        </span>
                        <input
                          type="text"
                          value={orderSearchQuery}
                          onChange={(e) => setOrderSearchQuery(e.target.value)}
                          placeholder="Cari nama pelanggan atau nomor order..."
                          className="w-full pl-10 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                        {orderSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setOrderSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5 rounded-full"
                            title="Hapus kata kunci pencarian"
                          >
                            <span className="material-symbols-outlined text-sm block">close</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-xs">
                      <table className="w-full text-left border-collapse text-xs min-w-[1120px]">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                            <th className="py-3.5 px-4 whitespace-nowrap">No. Order &amp; Waktu (WITA)</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Pelanggan</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Paket Langganan</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Total Tagihan</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Metode / Kanal</th>
                            <th className="py-3.5 px-4 whitespace-nowrap text-center">Bukti Transfer</th>
                            <th className="py-3.5 px-4 whitespace-nowrap text-center">Status Tracking</th>
                            <th className="py-3.5 px-4 whitespace-nowrap text-center">Struk Resmi</th>
                            <th className="py-3.5 px-4 whitespace-nowrap text-center">Aksi Verifikasi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {filteredOrders.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-12 text-center">
                                <div className="max-w-sm mx-auto space-y-3">
                                  <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                                    <span className="material-symbols-outlined text-2xl">search_off</span>
                                  </div>
                                  <p className="text-sm font-bold text-slate-800">
                                    Tidak ada transaksi yang cocok
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    Tidak ditemukan transaksi yang cocok dengan kriteria filter status atau kata kunci "{orderSearchQuery}".
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOrderSearchQuery('');
                                      setOrderStatusFilter('all');
                                    }}
                                    className="px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                                  >
                                    <span className="material-symbols-outlined text-sm">restart_alt</span>
                                    Reset Pencarian &amp; Filter
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ) : (
                            filteredOrders.map((ord) => {
                              const tracking = ord.tracking_status || (ord.status === 'Paid' ? 'lunas' : 'menunggu_pembayaran');
                              const isPaid = ord.status === 'Paid' || tracking === 'lunas';
                              const backendUrl = import.meta.env.VITE_API_URL 
                                ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '') 
                                : 'http://localhost:5000';
                              const proofUrl = ord.payment_proof_url ? `${backendUrl}${ord.payment_proof_url}` : null;

                              return (
                                <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors align-middle">
                                  {/* 1. No. Order & Waktu Lengkap WITA */}
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-mono text-xs font-bold text-slate-900 block">
                                      #{ord.order_number}
                                    </span>
                                    <span className="text-[10px] text-slate-500 font-semibold block mt-1 inline-flex items-center gap-1">
                                      <span className="material-symbols-outlined text-xs text-primary">schedule</span>
                                      {formatWitaDateTime(ord.created_at)}
                                    </span>
                                  </td>

                                  {/* 2. Pelanggan */}
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <p className="font-extrabold text-slate-900 text-xs">{ord.customer_name}</p>
                                    <p className="text-[11px] text-slate-400 font-mono">
                                      {ord.customer_email} <span className="text-[10px] text-slate-300">(#{ord.user_id})</span>
                                    </p>
                                  </td>

                                  {/* 3. Paket Langganan */}
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-extrabold text-slate-800 text-xs block">{ord.plan_name}</span>
                                    <span className="text-[10px] text-slate-400 font-semibold block">{ord.billing_cycle || 'Bulanan'}</span>
                                  </td>

                                  {/* 4. Total Tagihan */}
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-black text-slate-900 text-xs">
                                      Rp {parseFloat(ord.total_amount).toLocaleString('id-ID')}
                                    </span>
                                  </td>

                                  {/* 5. Kanal Pembayaran */}
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
                                      <span className="material-symbols-outlined text-sm text-primary">
                                        {ord.payment_method === 'qris_static' ? 'qr_code_scanner' : ord.payment_method === 'bank_transfer' ? 'account_balance' : 'account_balance_wallet'}
                                      </span>
                                      <span>{ord.payment_channel || ord.payment_method}</span>
                                    </div>
                                    <span className="text-[10px] text-slate-400 block mt-0.5 font-medium">
                                      {ord.payment_method === 'midtrans' ? 'Otomatis Gateway' : (ord.bank_provider ? `Bank ${ord.bank_provider}` : 'Verifikasi Manual')}
                                    </span>
                                  </td>

                                  {/* 6. Kolom Bukti Pembayaran */}
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                    {proofUrl ? (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewProofOrder(ord)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-extrabold text-[11px] transition-colors border border-blue-200 shadow-2xs cursor-pointer"
                                        title="Lihat Foto Struk Pembayaran"
                                      >
                                        <span className="material-symbols-outlined text-sm">visibility</span>
                                        <span>Lihat Bukti</span>
                                      </button>
                                    ) : ord.payment_method === 'midtrans' ? (
                                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                                        ⚡ Midtrans
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                                        Belum Upload
                                      </span>
                                    )}
                                  </td>

                                  {/* 7. Kolom Status Tracking */}
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                    <span
                                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                                        tracking === 'lunas'
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                          : tracking === 'menunggu_verifikasi'
                                          ? 'bg-blue-100 text-blue-800 border border-blue-300 animate-pulse'
                                          : tracking === 'ditolak'
                                          ? 'bg-red-100 text-red-800 border border-red-200'
                                          : 'bg-amber-100 text-amber-800 border border-amber-200'
                                      }`}
                                    >
                                      {tracking === 'lunas' && '✓ Lunas'}
                                      {tracking === 'menunggu_verifikasi' && '⏳ Verifikasi'}
                                      {tracking === 'menunggu_pembayaran' && 'Menunggu Bayar'}
                                      {tracking === 'ditolak' && '✕ Ditolak'}
                                    </span>
                                  </td>

                                  {/* 8. Kolom Struk Resmi (Invoice) */}
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewReceiptOrder(ord)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold transition-all shadow-2xs cursor-pointer ${
                                        isPaid
                                          ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                                      }`}
                                      title="Lihat & Cetak Struk Digital Resmi"
                                    >
                                      <span className="material-symbols-outlined text-sm">receipt_long</span>
                                      <span>{isPaid ? 'Struk Lunas' : 'Struk Tagihan'}</span>
                                    </button>
                                  </td>

                                  {/* 9. Kolom Aksi Verifikasi */}
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5 justify-center">
                                      {tracking !== 'lunas' && (
                                        <button
                                          type="button"
                                          onClick={() => handleVerifyOrder(ord.id, 'approve')}
                                          disabled={verifyingOrderId === ord.id}
                                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black transition-all shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                          title="Setujui dan Aktifkan Paket Langganan User"
                                        >
                                          <span className="material-symbols-outlined text-xs">check_circle</span>
                                          <span>Terima (Set Lunas)</span>
                                        </button>
                                      )}
                                      {tracking !== 'ditolak' && tracking !== 'lunas' && (
                                        <button
                                          type="button"
                                          onClick={() => handleVerifyOrder(ord.id, 'reject')}
                                          disabled={verifyingOrderId === ord.id}
                                          className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-[10px] font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                          title="Tolak Bukti Pembayaran"
                                        >
                                          <span className="material-symbols-outlined text-xs">cancel</span>
                                          <span>Tolak</span>
                                        </button>
                                      )}
                                      {tracking === 'lunas' && (
                                        <span className="text-[11px] font-black text-emerald-700 flex items-center gap-1">
                                          <span className="material-symbols-outlined text-sm text-emerald-600">verified</span>
                                          <span>Aktif</span>
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })()}
            </div>
          )}

          {/* ======================================================== */}
          {/* 2. MENU: KELOLA PENGGUNA (USERS MANAGEMENT) */}
          {/* ======================================================== */}
          {activeMenu === 'users' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Manajemen Akun Pengguna Terdaftar (`users`)</h2>
                  <p className="text-xs text-slate-500">
                    Pantau seluruh pengguna, ubah hak akses (Role), sunting profil usaha, atau hapus akun pengguna.
                  </p>
                </div>
                <button
                  onClick={() => handleOpenUserModal()}
                  className="px-4 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">person_add</span>
                  + Tambah Pengguna Baru
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4 font-bold">ID</th>
                      <th className="py-3 px-4 font-bold">Nama & Email</th>
                      <th className="py-3 px-4 font-bold">Role</th>
                      <th className="py-3 px-4 font-bold">Nama Usaha / Industri</th>
                      <th className="py-3 px-4 font-bold">Telepon</th>
                      <th className="py-3 px-4 font-bold text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersList.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-400">#{u.id}</td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-800">{u.name}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              u.role === 'admin'
                                ? 'bg-red-100 text-red-700'
                                : u.role === 'editor'
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-700">{u.business_name || '-'}</p>
                          <p className="text-[10px] text-slate-400">{u.industry || '-'}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-500">{u.phone || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleOpenUserModal(u)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteUser(u.id, u.name)}
                              className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[10px] font-bold"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 3. MENU: MONITORING JADWAL KONTEN PENGGUNA */}
          {/* ======================================================== */}
          {activeMenu === 'user_posts' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Header Box */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest bg-purple-50 text-purple-700 px-2.5 py-0.5 rounded-md border border-purple-200">
                      Live System Sync
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">• Monitoring Seluruh UMKM</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">Monitoring Jadwal Konten Pengguna</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Admin dapat memantau seluruh jadwal posting, naskah copywriting, dan draf visual yang diinput oleh mitra UMKM.
                  </p>
                </div>

                <button
                  onClick={async () => {
                    const res = await api.getPosts();
                    if (res.success) {
                      setAllUserPosts(res.data);
                      showToast('Data jadwal konten pengguna berhasil diperbarui!');
                    }
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <span className="material-symbols-outlined text-sm">refresh</span>
                  <span>Refresh Jadwal</span>
                </button>
              </div>

              {/* 4 Kotak Statistik Konten Pengguna */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex justify-between items-center text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Total Konten Pengguna</span>
                    <span className="material-symbols-outlined text-lg text-primary">view_agenda</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900">{allUserPosts.length}</p>
                  <p className="text-[10px] text-slate-400 mt-1">Tersimpan di tabel content_posts</p>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex justify-between items-center text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Terjadwal di Kalender</span>
                    <span className="material-symbols-outlined text-lg text-emerald-600">calendar_month</span>
                  </div>
                  <p className="text-2xl font-extrabold text-emerald-600">
                    {allUserPosts.filter((p) => p.stage === 'scheduled').length}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">Siap tayang sesuai jadwal</p>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex justify-between items-center text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Desain Canva</span>
                    <span className="material-symbols-outlined text-lg text-purple-600">palette</span>
                  </div>
                  <p className="text-2xl font-extrabold text-purple-600">
                    {allUserPosts.filter((p) => p.stage === 'design').length}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">Sedang dalam proses grafis</p>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex justify-between items-center text-slate-400 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider">Ide Konten (Backlog)</span>
                    <span className="material-symbols-outlined text-lg text-blue-600">lightbulb</span>
                  </div>
                  <p className="text-2xl font-extrabold text-blue-600">
                    {allUserPosts.filter((p) => p.stage === 'backlog' || p.stage === 'ready').length}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">Draf gagasan & review naskah</p>
                </div>
              </div>

              {/* Tabel Jadwal Konten Pengguna */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
                {/* Search & Filter Bar */}
                <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
                  <div className="relative w-full sm:w-80">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">
                      search
                    </span>
                    <input
                      type="text"
                      value={postSearchQuery}
                      onChange={(e) => setPostSearchQuery(e.target.value)}
                      placeholder="Cari user, bisnis, judul, atau platform..."
                      className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-primary focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <span className="text-xs font-bold text-slate-400">Filter Tahapan:</span>
                    <select
                      value={postStageFilter}
                      onChange={(e) => setPostStageFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      <option value="ALL">Semua Tahapan</option>
                      <option value="scheduled">Terjadwal di Kalender</option>
                      <option value="design">Desain Canva</option>
                      <option value="ready">Siap Publish</option>
                      <option value="backlog">Ide Konten (Backlog)</option>
                    </select>
                  </div>
                </div>

                {/* Table Data */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-extrabold uppercase tracking-wider">
                        <th className="py-3 px-3">Pengguna & UMKM</th>
                        <th className="py-3 px-3">Konten & Visual</th>
                        <th className="py-3 px-3">Platform</th>
                        <th className="py-3 px-3">Jadwal Tayang (WIB)</th>
                        <th className="py-3 px-3">Tahapan Planner</th>
                        <th className="py-3 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {allUserPosts
                        .filter((p) => {
                          const matchesQuery =
                            !postSearchQuery ||
                            (p.judul && p.judul.toLowerCase().includes(postSearchQuery.toLowerCase())) ||
                            (p.user_name && p.user_name.toLowerCase().includes(postSearchQuery.toLowerCase())) ||
                            (p.user_business_name && p.user_business_name.toLowerCase().includes(postSearchQuery.toLowerCase())) ||
                            (p.platform && p.platform.toLowerCase().includes(postSearchQuery.toLowerCase()));

                          const matchesStage = postStageFilter === 'ALL' || p.stage === postStageFilter;

                          return matchesQuery && matchesStage;
                        })
                        .map((post) => {
                          const stageBadgeColor =
                            post.stage === 'scheduled'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : post.stage === 'design'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : post.stage === 'ready'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200';

                          const stageLabel =
                            post.stage === 'scheduled'
                              ? 'Terjadwal'
                              : post.stage === 'design'
                              ? 'Desain Canva'
                              : post.stage === 'ready'
                              ? 'Siap Publish'
                              : 'Ide Konten';

                          return (
                            <tr key={post.id} className="hover:bg-slate-50/80 transition-colors">
                              {/* Kolom 1: User & Business */}
                              <td className="py-3.5 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 uppercase flex-shrink-0">
                                    {post.user_name ? post.user_name.charAt(0) : 'U'}
                                  </div>
                                  <div>
                                    <p className="font-extrabold text-slate-900 leading-tight">
                                      {post.user_name || 'Pengguna ContentHub'}
                                    </p>
                                    <p className="text-[10px] text-slate-500">
                                      {post.user_business_name || 'UMKM Mitra'} • {post.user_email}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Kolom 2: Konten & Visual */}
                              <td className="py-3.5 px-3 max-w-xs">
                                <div className="flex items-center gap-2.5">
                                  {post.thumbnail_url ? (
                                    <img
                                      src={post.thumbnail_url}
                                      alt=""
                                      className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-slate-200"
                                      onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200';
                                      }}
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 flex-shrink-0">
                                      <span className="material-symbols-outlined text-lg">image</span>
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-800 truncate" title={post.judul}>
                                      {post.judul}
                                    </p>
                                    {post.caption && (
                                      <p className="text-[10px] text-slate-400 truncate max-w-[200px]" title={post.caption}>
                                        {post.caption}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Kolom 3: Platform */}
                              <td className="py-3.5 px-3">
                                <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md text-[11px]">
                                  {post.platform || 'Instagram'}
                                </span>
                              </td>

                              {/* Kolom 4: Jadwal Tayang */}
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <p className="font-bold text-slate-800">
                                  {new Date(post.scheduled_at).toLocaleDateString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {new Date(post.scheduled_at).toLocaleTimeString('id-ID', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}{' '}
                                  WIB
                                </p>
                              </td>

                              {/* Kolom 5: Tahapan Planner */}
                              <td className="py-3.5 px-3">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${stageBadgeColor}`}>
                                  {stageLabel}
                                </span>
                              </td>

                              {/* Kolom 6: Aksi */}
                              <td className="py-3.5 px-3 text-right">
                                <button
                                  onClick={() => setSelectedPostDetail(post)}
                                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg transition-colors inline-flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-xs">visibility</span>
                                  <span>Detail</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal Detail Postingan untuk Admin */}
              {selectedPostDetail && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
                    <div className="flex justify-between items-start pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-primary/10 text-primary">
                          {selectedPostDetail.platform} • {selectedPostDetail.category || 'Konten UMKM'}
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900 mt-1.5">
                          {selectedPostDetail.judul}
                        </h3>
                      </div>
                      <button
                        onClick={() => setSelectedPostDetail(null)}
                        className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
                      >
                        <span className="material-symbols-outlined text-base">close</span>
                      </button>
                    </div>

                    {/* Gambar Thumbnail Besar */}
                    {selectedPostDetail.thumbnail_url && (
                      <div className="h-48 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                        <img
                          src={selectedPostDetail.thumbnail_url}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    {/* Informasi Pengguna Pembuat */}
                    <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1">
                      <p>
                        <strong>Pembuat:</strong> {selectedPostDetail.user_name} ({selectedPostDetail.user_email})
                      </p>
                      <p>
                        <strong>Nama Usaha UMKM:</strong> {selectedPostDetail.user_business_name || 'Mitra UMKM'}
                      </p>
                      <p>
                        <strong>Jadwal Tayang:</strong>{' '}
                        {new Date(selectedPostDetail.scheduled_at).toLocaleString('id-ID', {
                          dateStyle: 'full',
                          timeStyle: 'short',
                        })}{' '}
                        WIB
                      </p>
                      <p>
                        <strong>Tahapan Planner:</strong> <span className="font-bold uppercase text-primary">{selectedPostDetail.stage}</span>
                      </p>
                    </div>

                    {/* Caption Lengkap */}
                    {selectedPostDetail.caption && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase text-slate-400">Naskah Caption / Catatan:</label>
                        <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed max-h-36 overflow-y-auto">
                          {selectedPostDetail.caption}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => setSelectedPostDetail(null)}
                        className="px-5 py-2.5 bg-slate-800 text-white text-xs font-bold rounded-xl hover:bg-slate-900"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* 4. MENU: KELOLA KATALOG SUBSCRIPTION */}
          {/* ======================================================== */}
          {activeMenu === 'catalog' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-6 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Pengaturan Katalog Paket Langganan</h2>
                  <p className="text-xs text-slate-500">
                    Atur harga, perbarui deskripsi tier paket (Trial Free, Starter, Pro), ubah daftar fitur, dan tentukan status aktif.
                  </p>
                </div>
                <button
                  onClick={() => handleOpenPlanModal()}
                  className="px-4 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">add</span>
                  + Tambah Tier Paket Baru
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {plans.map((p) => {
                  const feats = Array.isArray(p.features) ? p.features : JSON.parse(p.features || '[]');
                  return (
                    <div
                      key={p.id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                        p.is_hero ? 'border-primary bg-primary/5 shadow-sm' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                            {p.sku}
                          </span>
                          <span
                            className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                              p.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {p.is_active ? 'Aktif' : 'Non-Aktif'}
                          </span>
                        </div>

                        <h3 className="font-extrabold text-base text-slate-800">{p.name}</h3>
                        <p className="text-lg font-extrabold text-primary mt-1">
                          Rp {parseFloat(p.price).toLocaleString('id-ID')}
                          <span className="text-[10px] font-semibold text-slate-400">/{p.billing_cycle}</span>
                        </p>
                        <p className="text-xs text-slate-500 mt-2 line-clamp-2">{p.description}</p>

                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-1">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">Fitur ({feats.length}):</span>
                          <ul className="text-[11px] text-slate-600 space-y-1">
                            {feats.slice(0, 3).map((f, i) => (
                              <li key={i} className="truncate">• {f}</li>
                            ))}
                            {feats.length > 3 && <li className="text-primary font-bold">+{feats.length - 3} fitur lainnya</li>}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                        <button
                          onClick={() => handleOpenPlanModal(p)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
                        >
                          Sunting Paket
                        </button>
                        <button
                          onClick={() => handleDeletePlan(p.id, p.name)}
                          className="text-red-600 hover:text-red-800 text-xs font-bold p-1"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 3B. MENU: KELOLA HERO SLIDE (CMS CAROUSEL DINAMIS) */}
          {/* ======================================================== */}
          {activeMenu === 'hero_slides' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-6 animate-in fade-in duration-200">
              {/* Header Kelola Hero Slide */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-2xl">view_carousel</span>
                    Kelola Hero Slide (Landing Page Carousel)
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Atur konten banner carousel utama pada Landing Page Home secara dinamis, urutan tayang, link tombol aksi (CTA), dan status penayangan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddHeroModal}
                  className="px-4 py-2.5 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                >
                  <span className="material-symbols-outlined text-sm">add</span>
                  + Tambah Slide Baru
                </button>
              </div>

              {/* Ringkasan Statistik Slide */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-xl">collections</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">Total Slide</p>
                    <p className="text-lg font-extrabold text-slate-800">{heroSlides.length} Slide</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-xl">visibility</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">Slide Aktif (Tayang)</p>
                    <p className="text-lg font-extrabold text-emerald-700">
                      {heroSlides.filter((s) => s.is_active).length} Aktif
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-600 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined text-xl">visibility_off</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-500">Slide Disembunyikan</p>
                    <p className="text-lg font-extrabold text-slate-600">
                      {heroSlides.filter((s) => !s.is_active).length} Nonaktif
                    </p>
                  </div>
                </div>
              </div>

              {/* Tabel Daftar Slide */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-xs">
                <table className="w-full text-left border-collapse text-xs min-w-[900px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                      <th className="py-3.5 px-4 whitespace-nowrap text-center w-16">Urutan</th>
                      <th className="py-3.5 px-4 whitespace-nowrap w-28 text-center">Thumbnail</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Judul &amp; Subjudul</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Tombol Aksi (CTA)</th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-center">Status Tayang</th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-center w-28">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {heroSlides.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <span className="material-symbols-outlined text-4xl block mb-2 text-slate-300">view_carousel</span>
                          Belum ada slide banner yang terdaftar. Klik tombol "+ Tambah Slide Baru" untuk membuat banner pertama.
                        </td>
                      </tr>
                    ) : (
                      heroSlides.map((slide) => (
                        <tr key={slide.id} className="hover:bg-slate-50/80 transition-colors align-middle">
                          {/* 1. Urutan Tampil */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 font-mono font-black text-xs inline-flex items-center justify-center border border-slate-200">
                              #{slide.order_index}
                            </span>
                          </td>

                          {/* 2. Pratinjau Gambar (Thumbnail) */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="w-24 h-14 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 mx-auto shadow-2xs relative group/thumb">
                              <img
                                src={slide.image_url}
                                alt={slide.title}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.onerror = null;
                                  e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80';
                                }}
                              />
                            </div>
                          </td>

                          {/* 3. Judul & Subjudul */}
                          <td className="py-3.5 px-4">
                            <p className="font-extrabold text-slate-900 text-xs">{slide.title}</p>
                            {slide.subtitle && (
                              <p className="text-[11px] text-slate-500 line-clamp-2 max-w-md mt-0.5 leading-relaxed">
                                {slide.subtitle}
                              </p>
                            )}
                          </td>

                          {/* 4. Tombol Aksi (CTA) */}
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary font-bold text-[11px] border border-primary/20">
                                <span className="material-symbols-outlined text-xs">touch_app</span>
                                {slide.cta_text || 'Tanpa Teks CTA'}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono block truncate max-w-[160px]">
                                {slide.cta_link || '-'}
                              </span>
                            </div>
                          </td>

                          {/* 5. Switch Toggle Langsung is_active */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="inline-flex flex-col items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleToggleHeroSlideActive(slide)}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  slide.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                                }`}
                                title={slide.is_active ? 'Klik untuk nonaktifkan' : 'Klik untuk tayangkan'}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                    slide.is_active ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                              <span
                                className={`text-[10px] font-extrabold ${
                                  slide.is_active ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                {slide.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                          </td>

                          {/* 6. Aksi (Edit & Hapus) */}
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1 justify-center">
                              <button
                                type="button"
                                onClick={() => handleOpenEditHeroModal(slide)}
                                className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                title="Sunting Slide"
                              >
                                <span className="material-symbols-outlined text-lg">edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteHeroSlide(slide.id, slide.title)}
                                className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title="Hapus Slide"
                              >
                                <span className="material-symbols-outlined text-lg">delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 3C. CMS KELOLA TEMPLATE CANVA (ADMIN PANEL) */}
          {/* ======================================================== */}
          {activeMenu === 'templates' && (() => {
            const filteredAdminTemplates = adminTemplates.filter((item) => {
              const q = templateSearchQuery.trim().toLowerCase();
              const matchesSearch =
                q === '' ||
                (item.title && item.title.toLowerCase().includes(q)) ||
                (item.category && item.category.toLowerCase().includes(q)) ||
                (item.description && item.description.toLowerCase().includes(q));

              const matchesCategory =
                templateCategoryFilter === 'all' || item.category === templateCategoryFilter;

              const matchesFormat =
                templateFormatFilter === 'all' ||
                item.format_ratio === templateFormatFilter ||
                (item.format_ratio && item.format_ratio.includes(templateFormatFilter));

              const matchesTier =
                templateTierFilter === 'all' ||
                (item.access_tier || 'free').toLowerCase() === templateTierFilter.toLowerCase();

              return matchesSearch && matchesCategory && matchesFormat && matchesTier;
            });

            const totalCount = adminTemplates.length;
            const freeCount = adminTemplates.filter((t) => (t.access_tier || 'free').toLowerCase() === 'free').length;
            const premiumCount = adminTemplates.filter((t) => (t.access_tier || '').toLowerCase() === 'premium').length;

            return (
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-6 animate-in fade-in duration-200">
                {/* Header Kelola Template */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-2xl">auto_awesome_motion</span>
                      Kelola Template (Canva Library)
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Kelola pustaka template desain Canva untuk pengguna workspace, atur kategori konten, format rasio, tier akses paket, dan tautan preview Canva.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddTemplateModal}
                    className="px-4 py-2.5 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    + Tambah Template Canva
                  </button>
                </div>

                {/* Ringkasan Statistik Template */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-xl">auto_awesome_motion</span>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500">Total Template</p>
                      <p className="text-lg font-extrabold text-slate-800">{totalCount} Desain</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-xl">lock_open</span>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500">Template Free / Basic</p>
                      <p className="text-lg font-extrabold text-emerald-700">{freeCount} Desain</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                      <span className="material-symbols-outlined text-xl">workspace_premium</span>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500">Template Premium</p>
                      <p className="text-lg font-extrabold text-amber-700">{premiumCount} Desain</p>
                    </div>
                  </div>
                </div>

                {/* Filter & Pencarian Admin */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <div className="relative flex-1">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">
                      search
                    </span>
                    <input
                      type="text"
                      placeholder="Cari judul, kategori, atau deskripsi template..."
                      value={templateSearchQuery}
                      onChange={(e) => setTemplateSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select
                      value={templateCategoryFilter}
                      onChange={(e) => setTemplateCategoryFilter(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      <option value="all">Semua Kategori</option>
                      <option value="Promosi">Promosi</option>
                      <option value="Edukasi">Edukasi</option>
                      <option value="Engagement">Engagement</option>
                    </select>

                    <select
                      value={templateFormatFilter}
                      onChange={(e) => setTemplateFormatFilter(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      <option value="all">Semua Format</option>
                      <option value="1:1">Format 1:1 (Square)</option>
                      <option value="4:5">Format 4:5 (Portrait Feed)</option>
                      <option value="9:16">Format 9:16 (Story/Reels)</option>
                    </select>

                    <select
                      value={templateTierFilter}
                      onChange={(e) => setTemplateTierFilter(e.target.value)}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      <option value="all">Semua Akses Tier</option>
                      <option value="free">Free / Basic</option>
                      <option value="premium">Premium (Pro & Plus)</option>
                    </select>
                  </div>
                </div>

                {/* Tabel Daftar Template */}
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-xs">
                  <table className="w-full text-left border-collapse text-xs min-w-[950px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                        <th className="py-3.5 px-4 whitespace-nowrap text-center w-28">Thumbnail</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">Detail Template</th>
                        <th className="py-3.5 px-4 whitespace-nowrap text-center w-32">Kategori</th>
                        <th className="py-3.5 px-4 whitespace-nowrap text-center w-32">Akses Tier</th>
                        <th className="py-3.5 px-4 whitespace-nowrap text-center w-28">Status Aktif</th>
                        <th className="py-3.5 px-4 whitespace-nowrap text-center w-36">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredAdminTemplates.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400">
                            <span className="material-symbols-outlined text-4xl block mb-2 text-slate-300">auto_awesome_motion</span>
                            {adminTemplates.length === 0
                              ? 'Belum ada template Canva yang terdaftar. Klik tombol "+ Tambah Template Canva" untuk membuat template pertama.'
                              : 'Tidak ada template yang cocok dengan kriteria pencarian dan filter.'}
                          </td>
                        </tr>
                      ) : (
                        filteredAdminTemplates.map((template) => {
                          const isPremium = (template.access_tier || '').toLowerCase() === 'premium';
                          const cat = template.category || 'Promosi';
                          let catBadgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
                          if (cat === 'Edukasi') catBadgeStyle = 'bg-blue-50 text-blue-700 border-blue-200';
                          if (cat === 'Engagement') catBadgeStyle = 'bg-purple-50 text-purple-700 border-purple-200';

                          return (
                            <tr key={template.id} className="hover:bg-slate-50/80 transition-colors align-middle">
                              {/* 1. Thumbnail */}
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <div className="w-20 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 mx-auto shadow-2xs relative">
                                  <img
                                    src={template.thumbnail_url}
                                    alt={template.title}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80';
                                    }}
                                  />
                                </div>
                              </td>

                              {/* 2. Detail Template */}
                              <td className="py-3.5 px-4">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <p className="font-extrabold text-slate-900 text-xs">{template.title}</p>
                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-mono font-bold text-[10px]">
                                      {template.format_ratio || '1:1'}
                                    </span>
                                  </div>
                                  {template.description && (
                                    <p className="text-[11px] text-slate-500 line-clamp-2 max-w-lg leading-relaxed">
                                      {template.description}
                                    </p>
                                  )}
                                </div>
                              </td>

                              {/* 3. Kategori */}
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold text-[11px] border ${catBadgeStyle}`}>
                                  {cat}
                                </span>
                              </td>

                              {/* 4. Akses Tier */}
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                {isPremium ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-extrabold text-[11px] border border-amber-200 shadow-2xs">
                                    <span className="material-symbols-outlined text-xs text-amber-500">workspace_premium</span>
                                    Premium
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px] border border-emerald-200">
                                    <span className="material-symbols-outlined text-xs text-emerald-500">check_circle</span>
                                    Free
                                  </span>
                                )}
                              </td>

                              {/* 5. Status Aktif Toggle */}
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <div className="inline-flex flex-col items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTemplateActive(template)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                      template.is_active ? 'bg-emerald-500' : 'bg-slate-300'
                                    }`}
                                    title={template.is_active ? 'Klik untuk nonaktifkan' : 'Klik untuk aktifkan'}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                        template.is_active ? 'translate-x-5' : 'translate-x-0'
                                      }`}
                                    />
                                  </button>
                                  <span
                                    className={`text-[10px] font-extrabold ${
                                      template.is_active ? 'text-emerald-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {template.is_active ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                </div>
                              </td>

                              {/* 6. Aksi */}
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <div className="inline-flex items-center gap-1 justify-center">
                                  {template.canva_url && (
                                    <a
                                      href={template.canva_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 text-primary hover:text-primary-dark hover:bg-primary/10 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                                      title="Buka Canva (Preview)"
                                    >
                                      <span className="material-symbols-outlined text-lg">open_in_new</span>
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditTemplateModal(template)}
                                    className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                                    title="Sunting Template"
                                  >
                                    <span className="material-symbols-outlined text-lg">edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTemplate(template.id, template.title)}
                                    className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                                    title="Hapus Template"
                                  >
                                    <span className="material-symbols-outlined text-lg">delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* ======================================================== */}
          {/* 4 & 5. MENU TERPADU: KELOLA S&K & KEBIJAKAN PRIVASI */}
          {/* ======================================================== */}
          {(activeMenu === 'legal' || activeMenu === 'terms' || activeMenu === 'privacy') && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* Header Kamar Dokumen Legal */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 shadow-xs">
                    <span className="material-symbols-outlined text-2xl">policy</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-primary/10 text-primary">
                        Dokumen Legal Terpadu
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {legalSubTab === 'terms' ? 'Tabel: terms_conditions' : 'Tabel: privacy_policies'}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 leading-tight mt-1">
                      Kelola S&K & Kebijakan Privasi
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Atur seluruh regulasi hukum layanan dan perlindungan privasi data UMKM dalam satu ruang kontrol.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                  <a
                    href={legalSubTab === 'terms' ? '/terms' : '/privacy'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all shadow-xs"
                    title="Buka halaman publik yang dilihat pengunjung"
                  >
                    <span>Preview Halaman {legalSubTab === 'terms' ? 'S&K' : 'Privasi'}</span>
                    <span className="material-symbols-outlined text-sm">open_in_new</span>
                  </a>
                </div>
              </div>

              {/* Segmented Sub-Tab Switcher di Dalam Kamar */}
              <div className="flex items-center gap-2 bg-slate-200/60 p-1.5 rounded-2xl max-w-lg">
                <button
                  type="button"
                  onClick={() => setLegalSubTab('terms')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    legalSubTab === 'terms'
                      ? 'bg-white text-primary shadow-sm font-extrabold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">gavel</span>
                  <span>1. Syarat & Ketentuan</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLegalSubTab('privacy')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    legalSubTab === 'privacy'
                      ? 'bg-white text-primary shadow-sm font-extrabold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">security</span>
                  <span>2. Kebijakan & Privasi</span>
                </button>
              </div>

              {/* KONTEN TAB 1: FORM SYARAT & KETENTUAN */}
              {legalSubTab === 'terms' && termsData && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 space-y-6 animate-in fade-in duration-200">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                        <h3 className="text-base font-extrabold text-slate-900">Form Naskah Syarat & Ketentuan (Terms of Service)</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">Perbarui pasal-pasal ketentuan layanan yang tayang di halaman publik /terms.</p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveTerms} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Judul Dokumen</label>
                        <input
                          type="text"
                          required
                          value={termsData.title || ''}
                          onChange={(e) => setTermsData({ ...termsData, title: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-primary font-bold"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Slug URL</label>
                        <input
                          type="text"
                          required
                          value={termsData.slug || ''}
                          onChange={(e) => setTermsData({ ...termsData, slug: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-bold uppercase text-slate-600">Isi Naskah Syarat & Ketentuan</label>
                        <span className="text-[11px] text-slate-400 font-medium">Mendukung paragraf terstruktur</span>
                      </div>
                      <textarea
                        rows="14"
                        required
                        value={termsData.description || ''}
                        onChange={(e) => setTermsData({ ...termsData, description: e.target.value })}
                        className="w-full p-4 rounded-xl border border-slate-200 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-primary"
                        placeholder="Masukkan poin-poin aturan layanan..."
                      ></textarea>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Penulis / Author</label>
                        <input
                          type="text"
                          value={termsData.author || ''}
                          onChange={(e) => setTermsData({ ...termsData, author: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Kategori</label>
                        <input
                          type="text"
                          value={termsData.category || ''}
                          onChange={(e) => setTermsData({ ...termsData, category: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">URL Gambar Banner</label>
                        <input
                          type="url"
                          value={termsData.image_url || ''}
                          onChange={(e) => setTermsData({ ...termsData, image_url: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.01]"
                      >
                        <span className="material-symbols-outlined text-sm">save</span>
                        <span>Simpan Perubahan S&K</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* KONTEN TAB 2: FORM KEBIJAKAN & PRIVASI */}
              {legalSubTab === 'privacy' && privacyData && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 space-y-6 animate-in fade-in duration-200">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                        <h3 className="text-base font-extrabold text-slate-900">Form Naskah Kebijakan Privasi (Privacy Policy)</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">Perbarui dokumen perlindungan data dan privasi pengguna yang tayang di /privacy.</p>
                    </div>
                  </div>

                  <form onSubmit={handleSavePrivacy} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Judul Dokumen</label>
                        <input
                          type="text"
                          required
                          value={privacyData.title || ''}
                          onChange={(e) => setPrivacyData({ ...privacyData, title: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-primary font-bold"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Slug URL</label>
                        <input
                          type="text"
                          required
                          value={privacyData.slug || ''}
                          onChange={(e) => setPrivacyData({ ...privacyData, slug: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-bold uppercase text-slate-600">Isi Naskah Kebijakan Privasi</label>
                        <span className="text-[11px] text-slate-400 font-medium">Mendukung regulasi standar GDPR & UU PDP</span>
                      </div>
                      <textarea
                        rows="14"
                        required
                        value={privacyData.description || ''}
                        onChange={(e) => setPrivacyData({ ...privacyData, description: e.target.value })}
                        className="w-full p-4 rounded-xl border border-slate-200 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-primary"
                        placeholder="Masukkan kebijakan perlindungan data..."
                      ></textarea>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Otoritas / Author</label>
                        <input
                          type="text"
                          value={privacyData.author || ''}
                          onChange={(e) => setPrivacyData({ ...privacyData, author: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">Kategori</label>
                        <input
                          type="text"
                          value={privacyData.category || ''}
                          onChange={(e) => setPrivacyData({ ...privacyData, category: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold uppercase text-slate-600">URL Gambar Banner</label>
                        <input
                          type="url"
                          value={privacyData.image_url || ''}
                          onChange={(e) => setPrivacyData({ ...privacyData, image_url: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-2 cursor-pointer transition-all hover:scale-[1.01]"
                      >
                        <span className="material-symbols-outlined text-sm">save</span>
                        <span>Simpan Perubahan Kebijakan & Privasi</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ======================================================== */}
          {/* 6. MENU: KELOLA KERJA SAMA (INTEGRASI CANVA) */}
          {/* ======================================================== */}
          {activeMenu === 'partnerships' && partnershipData && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5 animate-in fade-in duration-200">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Kelola Kerja Sama & Integrasi Canva (Tabel partnerships)</h2>
                  <p className="text-xs text-slate-500">
                    Sajikan informasi komprehensif mengenai integrasi fitur desain Canva, sinkronisasi kalender, dan aset visual UMKM.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSavePartnership} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Judul Kemitraan</label>
                    <input
                      type="text"
                      required
                      value={partnershipData.title || ''}
                      onChange={(e) => setPartnershipData({ ...partnershipData, title: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-cyan-600 font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Slug URL</label>
                    <input
                      type="text"
                      required
                      value={partnershipData.slug || ''}
                      onChange={(e) => setPartnershipData({ ...partnershipData, slug: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-600">
                    Isi Penjelasan Komprehensif (Integrasi Canva, Alur Desain, Otomasi Kalender)
                  </label>
                  <textarea
                    rows="14"
                    required
                    value={partnershipData.description || ''}
                    onChange={(e) => setPartnershipData({ ...partnershipData, description: e.target.value })}
                    className="w-full p-4 rounded-xl border border-slate-200 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-cyan-600"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Penanggung Jawab / Author</label>
                    <input
                      type="text"
                      value={partnershipData.author || ''}
                      onChange={(e) => setPartnershipData({ ...partnershipData, author: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Kategori</label>
                    <input
                      type="text"
                      value={partnershipData.category || ''}
                      onChange={(e) => setPartnershipData({ ...partnershipData, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">URL Gambar Banner Canva</label>
                    <input
                      type="url"
                      value={partnershipData.image_url || ''}
                      onChange={(e) => setPartnershipData({ ...partnershipData, image_url: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md hover:bg-cyan-800 flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm">save</span>
                    Simpan Konten Kerja Sama
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ======================================================== */}
          {/* 7. MENU: KELOLA BLOG (CRUD ARTIKEL) */}
          {/* ======================================================== */}
          {activeMenu === 'blog' && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-6 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Kelola Artikel Blog (Tabel articles)</h2>
                  <p className="text-xs text-slate-500">
                    Tambah artikel baru, upload gambar pendukung, kelola kategori, dan atur naskah edukasi UMKM.
                  </p>
                </div>
                <button
                  onClick={() => handleOpenArticleModal()}
                  className="px-4 py-2.5 bg-purple-700 text-white rounded-xl text-xs font-bold shadow-md hover:bg-purple-800 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">post_add</span>
                  + Tulis Artikel Baru
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {articles.map((art) => (
                  <div key={art.id} className="border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div>
                      <div className="h-40 bg-slate-100 overflow-hidden relative">
                        {art.image_url ? (
                          <img src={art.image_url} alt={art.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <span className="material-symbols-outlined text-4xl">image</span>
                          </div>
                        )}
                        <span className="absolute top-2 left-2 bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {art.category}
                        </span>
                      </div>
                      <div className="p-4 space-y-2">
                        <h4 className="font-extrabold text-sm text-slate-800 line-clamp-2">{art.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-3">{art.description}</p>
                      </div>
                    </div>

                    <div className="p-4 pt-0 border-t border-slate-100 flex items-center justify-between text-xs mt-3">
                      <div className="flex flex-col">
                        <span className="text-[11px] font-bold text-slate-700">✍️ {art.author || 'Jerry Hernis'}</span>
                        <span className="text-[10px] text-slate-400">
                          {art.updated_at ? new Date(art.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'} WIB
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenArticleModal(art)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-[10px] font-bold text-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteArticle(art.id, art.title)}
                          className="text-red-600 hover:underline text-[10px] font-bold"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* AUDIT TRAIL / LOG RIWAYAT PERUBAHAN ARTIKEL OLEH ADMIN */}
              <div className="mt-8 pt-6 border-t border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-xl">history_edu</span>
                      Riwayat Aktivitas & Audit Log Artikel (Catatan Semua Admin)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Seluruh pembaruan, penambahan, dan penghapusan artikel oleh Admin (Jerry Hernis, Fauzul Rozaq, Firman syah, Zico) otomatis tersimpan di sistem.
                    </p>
                  </div>
                  <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-full w-fit">
                    {articleLogs.length} Aktivitas Terekam
                  </span>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="py-3 px-4">Waktu (WIB)</th>
                        <th className="py-3 px-4">Nama Admin</th>
                        <th className="py-3 px-4">Aksi</th>
                        <th className="py-3 px-4">Judul Artikel</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {articleLogs.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="py-6 text-center text-slate-400">Belum ada riwayat aktivitas artikel.</td>
                        </tr>
                      ) : (
                        articleLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                              {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'} WIB
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                                <span className="w-6 h-6 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-extrabold">
                                  {log.admin_name ? log.admin_name.charAt(0).toUpperCase() : 'A'}
                                </span>
                                {log.admin_name || 'Admin'}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                log.action === 'CREATE' ? 'bg-emerald-100 text-emerald-800' :
                                log.action === 'UPDATE' ? 'bg-blue-100 text-blue-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {log.action === 'CREATE' ? 'Tambah Baru' : log.action === 'UPDATE' ? 'Perbarui' : 'Hapus'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-700 font-medium max-w-xs truncate">
                              {log.article_title || `Artikel #${log.article_id}`}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* 8. MENU: KELOLA ABOUT (PROFIL PERUSAHAAN) */}
          {/* ======================================================== */}
          {activeMenu === 'about' && aboutData && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5 animate-in fade-in duration-200">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">Kelola Informasi Perusahaan (Tabel about_content)</h2>
                  <p className="text-xs text-slate-500">
                    Sunting naskah Visi, Misi, Masalah yang Dipecahkan (Consistency Gap), dan profil tim pengembang.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveAbout} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Headline Halaman About</label>
                    <input
                      type="text"
                      required
                      value={aboutData.title || ''}
                      onChange={(e) => setAboutData({ ...aboutData, title: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-primary font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Slug</label>
                    <input
                      type="text"
                      required
                      value={aboutData.slug || ''}
                      onChange={(e) => setAboutData({ ...aboutData, slug: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase text-slate-600">
                    Uraian Profil Perusahaan, Visi, Misi & Solusi
                  </label>
                  <textarea
                    rows="12"
                    required
                    value={aboutData.description || ''}
                    onChange={(e) => setAboutData({ ...aboutData, description: e.target.value })}
                    className="w-full p-4 rounded-xl border border-slate-200 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-primary"
                  ></textarea>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">URL Gambar Showcase Kantor</label>
                    <input
                      type="url"
                      value={aboutData.image_url || ''}
                      onChange={(e) => setAboutData({ ...aboutData, image_url: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold uppercase text-slate-600">Author</label>
                    <input
                      type="text"
                      value={aboutData.author || ''}
                      onChange={(e) => setAboutData({ ...aboutData, author: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm">save</span>
                    Simpan Profil About
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ======================================================== */}
          {/* 9. MENU: PENGATURAN WEB (WEB SETTINGS - 3 BAGIAN UTAMA) */}
          {/* ======================================================== */}
          {activeMenu === 'settings' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {/* 3 Sub-Tabs Navigation */}
              <div className="flex gap-2 p-1.5 bg-slate-200/80 rounded-2xl w-fit">
                <button
                  onClick={() => setSettingsTab('general')}
                  className={`px-5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 ${
                    settingsTab === 'general' ? 'bg-white shadow-xs text-primary' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">public</span>
                  General Settings
                </button>

                <button
                  onClick={() => setSettingsTab('email')}
                  className={`px-5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 ${
                    settingsTab === 'email' ? 'bg-white shadow-xs text-primary' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">mail</span>
                  Email System (SMTP)
                </button>

                <button
                  onClick={() => setSettingsTab('payment')}
                  className={`px-5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 ${
                    settingsTab === 'payment' ? 'bg-white shadow-xs text-primary' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">account_balance_wallet</span>
                  Payment Gateway
                </button>
              </div>

              {/* TAB 1: GENERAL SETTINGS */}
              {settingsTab === 'general' && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5">
                  <div className="pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-base text-slate-800">Pengaturan Umum & Branding Website</h3>
                    <p className="text-xs text-slate-500">Konfigurasi Tagline, Logo, Favicon, dan Kontak Resmi ContentHub.</p>
                  </div>

                  <form onSubmit={handleSaveGeneralSettings} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-slate-600">Tagline Website</label>
                      <input
                        type="text"
                        value={generalSettings.tagline}
                        onChange={(e) => setGeneralSettings({ ...generalSettings, tagline: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-primary font-bold"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-slate-600">Deskripsi Web (SEO)</label>
                      <textarea
                        rows="2"
                        value={generalSettings.description}
                        onChange={(e) => setGeneralSettings({ ...generalSettings, description: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-primary"
                      ></textarea>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">URL Logo Web</label>
                        <input
                          type="url"
                          value={generalSettings.logo_url}
                          onChange={(e) => setGeneralSettings({ ...generalSettings, logo_url: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">URL Favicon</label>
                        <input
                          type="url"
                          value={generalSettings.favicon_url}
                          onChange={(e) => setGeneralSettings({ ...generalSettings, favicon_url: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">Email Dukungan Resmi</label>
                        <input
                          type="email"
                          value={generalSettings.support_email}
                          onChange={(e) => setGeneralSettings({ ...generalSettings, support_email: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">WhatsApp / Call Center</label>
                        <input
                          type="text"
                          value={generalSettings.support_phone}
                          onChange={(e) => setGeneralSettings({ ...generalSettings, support_phone: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase text-slate-600">Alamat Kantor Resmi</label>
                      <input
                        type="text"
                        value={generalSettings.address}
                        onChange={(e) => setGeneralSettings({ ...generalSettings, address: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>

                    <div className="pt-3 flex justify-end">
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-sm">save</span>
                        Simpan Pengaturan Umum
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 2: EMAIL SYSTEM (SMTP CREDENTIALS & TEMPLATE EDITOR) */}
              {settingsTab === 'email' && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-6">
                  <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                      <h3 className="font-extrabold text-base text-slate-800">Konfigurasi SMTP & Email Template Editor</h3>
                      <p className="text-xs text-slate-500">
                        Atur kredensial pengiriman email via server SMTP dan sesuaikan kata-kata default template email.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveEmailSettings} className="space-y-6">
                    {/* Bagian 1: Kredensial SMTP */}
                    <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 block">
                        1. Kredensial Server SMTP
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-500">SMTP Host</label>
                          <input
                            type="text"
                            value={emailSettings.smtp_host}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_host: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                            placeholder="smtp.gmail.com"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-500">SMTP Port</label>
                          <input
                            type="number"
                            value={emailSettings.smtp_port}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_port: parseInt(e.target.value, 10) })}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                            placeholder="587"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-500">Email Pengirim (From)</label>
                          <input
                            type="email"
                            value={emailSettings.smtp_from}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_from: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                            placeholder="no-reply@contenthub.id"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-500">SMTP Username</label>
                          <input
                            type="text"
                            value={emailSettings.smtp_user}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_user: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                            placeholder="email.anda@gmail.com"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold uppercase text-slate-500">App Password / Auth Key</label>
                          <input
                            type="password"
                            value={emailSettings.smtp_pass}
                            onChange={(e) => setEmailSettings({ ...emailSettings, smtp_pass: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                            placeholder="App Password 16 karakter"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Bagian 2: Email Template Editor */}
                    <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-5">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 block">
                        2. Email Template Editor (Sesuaikan Kata-kata Default)
                      </span>

                      {/* Template 1: Welcome Email */}
                      <div className="space-y-2 bg-white p-4 rounded-xl border border-slate-200">
                        <span className="text-xs font-extrabold text-primary">A. Welcome Email (Saat User Baru Daftar)</span>
                        <input
                          type="text"
                          value={emailSettings.templates?.welcome?.subject || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                welcome: { ...emailSettings.templates.welcome, subject: e.target.value },
                              },
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                          placeholder="Subjek Welcome Email"
                        />
                        <textarea
                          rows="3"
                          value={emailSettings.templates?.welcome?.body || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                welcome: { ...emailSettings.templates.welcome, body: e.target.value },
                              },
                            })
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-200 text-xs leading-relaxed font-mono"
                        ></textarea>
                      </div>

                      {/* Template 2: Invoice Email */}
                      <div className="space-y-2 bg-white p-4 rounded-xl border border-slate-200">
                        <span className="text-xs font-extrabold text-green-700">B. Invoice Email (Bukti Transaksi Pesanan)</span>
                        <input
                          type="text"
                          value={emailSettings.templates?.invoice?.subject || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                invoice: { ...emailSettings.templates.invoice, subject: e.target.value },
                              },
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                          placeholder="Subjek Invoice Email"
                        />
                        <textarea
                          rows="3"
                          value={emailSettings.templates?.invoice?.body || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                invoice: { ...emailSettings.templates.invoice, body: e.target.value },
                              },
                            })
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-200 text-xs leading-relaxed font-mono"
                        ></textarea>
                      </div>

                      {/* Template 3: Reset Password Email */}
                      <div className="space-y-2 bg-white p-4 rounded-xl border border-slate-200">
                        <span className="text-xs font-extrabold text-amber-700">C. Reset Password & Keamanan Email</span>
                        <input
                          type="text"
                          value={emailSettings.templates?.reset_password?.subject || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                reset_password: { ...emailSettings.templates.reset_password, subject: e.target.value },
                              },
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                          placeholder="Subjek Reset Password Email"
                        />
                        <textarea
                          rows="3"
                          value={emailSettings.templates?.reset_password?.body || ''}
                          onChange={(e) =>
                            setEmailSettings({
                              ...emailSettings,
                              templates: {
                                ...emailSettings.templates,
                                reset_password: { ...emailSettings.templates.reset_password, body: e.target.value },
                              },
                            })
                          }
                          className="w-full p-2.5 rounded-lg border border-slate-200 text-xs leading-relaxed font-mono"
                        ></textarea>
                      </div>
                    </div>

                    {/* Uji Coba Pengiriman Email */}
                    <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="space-y-0.5 text-xs text-purple-900 w-full sm:w-auto">
                        <p className="font-extrabold">Uji Coba Pengiriman Email SMTP:</p>
                        <p className="text-[11px] text-purple-700">Kirim email pengujian langsung ke alamat email Anda.</p>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="email"
                          value={testEmailAddress}
                          onChange={(e) => setTestEmailAddress(e.target.value)}
                          placeholder="masukkan email test..."
                          className="px-3 py-2 bg-white rounded-xl border border-purple-200 text-xs flex-1 sm:w-56"
                        />
                        <button
                          type="button"
                          onClick={handleTestEmail}
                          className="px-4 py-2 bg-purple-700 text-white rounded-xl text-xs font-bold hover:bg-purple-800 transition-colors whitespace-nowrap"
                        >
                          Kirim Tes
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-primary text-white rounded-xl text-xs font-bold shadow-md hover:bg-primary/90 flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-sm">save</span>
                        Simpan Konfigurasi SMTP & Template
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: PAYMENT GATEWAY & TRANSAKSI */}
              {settingsTab === 'payment' && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5">
                  <div className="pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-base text-slate-800">
                      Pengaturan Mode Pembayaran & Kredensial Payment Gateway
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pilih antara mode Sandbox (Pengujian) vs Production (Live) dan atur Server Key / Client Key Midtrans, Xendit, atau Tripay.
                    </p>
                  </div>

                  <form onSubmit={handleSavePaymentSettings} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">Mode Pembayaran Gateway</label>
                        <select
                          value={paymentSettings.mode}
                          onChange={(e) => setPaymentSettings({ ...paymentSettings, mode: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                        >
                          <option value="sandbox">Sandbox / Testing (Pengujian Transaksi)</option>
                          <option value="production">Production / Live (Transaksi Uang Asli)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold uppercase text-slate-600">Provider Payment Gateway</label>
                        <select
                          value={paymentSettings.provider}
                          onChange={(e) => setPaymentSettings({ ...paymentSettings, provider: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold"
                        >
                          <option value="Midtrans">Midtrans (Snap & Core API)</option>
                          <option value="Xendit">Xendit Invoice</option>
                          <option value="Tripay">Tripay Payment Gateway</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-3 p-5 bg-slate-50 rounded-2xl border border-slate-200">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 block">
                        Kredensial API ({paymentSettings.provider})
                      </span>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase text-slate-500">Server Key (Secret Key)</label>
                        <input
                          type="password"
                          value={paymentSettings.server_key}
                          onChange={(e) => setPaymentSettings({ ...paymentSettings, server_key: e.target.value })}
                          className="w-full px-4 py-2.5 bg-white rounded-xl border border-slate-200 text-xs font-mono"
                          placeholder="SB-Mid-server-..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase text-slate-500">Client Key (Public Key)</label>
                        <input
                          type="text"
                          value={paymentSettings.client_key}
                          onChange={(e) => setPaymentSettings({ ...paymentSettings, client_key: e.target.value })}
                          className="w-full px-4 py-2.5 bg-white rounded-xl border border-slate-200 text-xs font-mono"
                          placeholder="SB-Mid-client-..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold uppercase text-slate-500">Merchant ID</label>
                        <input
                          type="text"
                          value={paymentSettings.merchant_id}
                          onChange={(e) => setPaymentSettings({ ...paymentSettings, merchant_id: e.target.value })}
                          className="w-full px-4 py-2.5 bg-white rounded-xl border border-slate-200 text-xs font-mono"
                          placeholder="M10928374"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-green-700 text-white rounded-xl text-xs font-bold shadow-md hover:bg-green-800 flex items-center gap-1.5"
                      >
                        <span className="material-symbols-outlined text-sm">save</span>
                        Simpan Kredensial Payment Gateway
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ======================================================== */}
      {/* MODAL USER FORM (TAMBAH / EDIT) */}
      {/* ======================================================== */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-base text-slate-800">
                {editingUser ? `Edit Data User #${editingUser.id}` : 'Tambah Akun Pengguna Baru'}
              </h3>
              <button
                onClick={() => setUserModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">
                  Kata Sandi {editingUser && '(Kosongkan jika tidak diubah)'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary"
                  placeholder={editingUser ? '••••••••' : 'Password baru'}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Role Akun</label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  >
                    <option value="customer">Customer (Pelaku UMKM)</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-600 block mb-1">Nomor Telepon</label>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Nama Usaha UMKM</label>
                  <input
                    type="text"
                    value={userForm.business_name}
                    onChange={(e) => setUserForm({ ...userForm, business_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-600 block mb-1">Kategori Industri</label>
                  <input
                    type="text"
                    value={userForm.industry}
                    onChange={(e) => setUserForm({ ...userForm, industry: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary text-white rounded-xl font-bold shadow-md hover:bg-primary/90"
                >
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL SUBSCRIPTION PLAN (TAMBAH / EDIT) */}
      {/* ======================================================== */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-base text-slate-800">
                {editingPlan ? `Edit Paket #${editingPlan.sku}` : 'Tambah Tier Paket Subscription'}
              </h3>
              <button
                onClick={() => setPlanModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">SKU Paket (Unik)</label>
                  <input
                    type="text"
                    required
                    value={planForm.sku}
                    onChange={(e) => setPlanForm({ ...planForm, sku: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold"
                    placeholder="CH-PRO-M"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Nama Paket</label>
                  <input
                    type="text"
                    required
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    placeholder="ContentHub Pro"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    required
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    placeholder="98000"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Siklus Penagihan</label>
                  <select
                    value={planForm.billing_cycle}
                    onChange={(e) => setPlanForm({ ...planForm, billing_cycle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  >
                    <option value="Free">Free (Tanpa Biaya)</option>
                    <option value="Bulanan">Bulanan</option>
                    <option value="Tahunan">Tahunan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Deskripsi Paket</label>
                <textarea
                  rows="2"
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                ></textarea>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Fitur (1 baris per fitur):</label>
                <textarea
                  rows="4"
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 font-mono text-[11px]"
                  placeholder="Kalender Drag & Drop&#10;50+ Template Canva&#10;Customer Support WA"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Badge (Opsional)</label>
                  <input
                    type="text"
                    value={planForm.badge}
                    onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    placeholder="Paling Sesuai untuk UMKM"
                  />
                </div>

                <div className="flex items-center gap-4 pt-3">
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.is_hero}
                      onChange={(e) => setPlanForm({ ...planForm, is_hero: e.target.checked })}
                      className="rounded"
                    />
                    <span>Hero Product</span>
                  </label>

                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.is_active}
                      onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
                      className="rounded"
                    />
                    <span>Aktif</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary text-white rounded-xl font-bold shadow-md hover:bg-primary/90"
                >
                  Simpan Paket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL ARTIKEL BLOG (TAMBAH / EDIT) */}
      {/* ======================================================== */}
      {articleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-base text-slate-800">
                {editingArticle ? 'Edit Artikel Blog' : 'Tulis Artikel Blog Baru'}
              </h3>
              <button
                onClick={() => setArticleModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveArticle} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Judul Artikel</label>
                <input
                  type="text"
                  required
                  value={articleForm.title}
                  onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Kategori</label>
                  <input
                    type="text"
                    value={articleForm.category}
                    onChange={(e) => setArticleForm({ ...articleForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Penulis</label>
                  <input
                    type="text"
                    value={articleForm.author}
                    onChange={(e) => setArticleForm({ ...articleForm, author: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">URL Gambar Thumbnail</label>
                <input
                  type="url"
                  value={articleForm.image_url}
                  onChange={(e) => setArticleForm({ ...articleForm, image_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  placeholder="https://images.unsplash.com/..."
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Isi Konten Artikel</label>
                <textarea
                  rows="6"
                  required
                  value={articleForm.description}
                  onChange={(e) => setArticleForm({ ...articleForm, description: e.target.value })}
                  className="w-full p-2.5 rounded-xl border border-slate-200 leading-relaxed font-mono"
                ></textarea>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setArticleModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-700 text-white rounded-xl font-bold shadow-md hover:bg-purple-800"
                >
                  Terbitkan Artikel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Transfer untuk Admin */}
      {previewProofOrder && (
        <div 
          onClick={() => setPreviewProofOrder(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-extrabold text-primary uppercase tracking-wider block">Verifikasi Bukti Transfer</span>
                <h3 className="text-base font-extrabold text-slate-900">
                  Pesanan #{previewProofOrder.order_number}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProofOrder(null)}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Info Pesanan Ringkas */}
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs">
              <div>
                <span className="text-slate-400 text-[10px] font-bold block uppercase">Pelanggan:</span>
                <span className="font-extrabold text-slate-900 block">{previewProofOrder.customer_name}</span>
                <span className="text-[11px] text-slate-500">{previewProofOrder.customer_email}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 text-[10px] font-bold block uppercase">Paket &amp; Total:</span>
                <span className="font-extrabold text-primary block">{previewProofOrder.plan_name}</span>
                <span className="font-black text-slate-900">Rp {parseFloat(previewProofOrder.total_amount).toLocaleString('id-ID')}</span>
              </div>
            </div>

            {/* Gambar Bukti */}
            <div className="flex-1 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-900 flex items-center justify-center min-h-[220px]">
              <img
                src={`${import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '') : 'http://localhost:5000'}${previewProofOrder.payment_proof_url}`}
                alt="Bukti Transfer Pelanggan"
                className="max-h-[50vh] w-auto object-contain mx-auto rounded-xl"
              />
            </div>

            {/* Tombol Aksi Verifikasi di dalam Modal */}
            <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleVerifyOrder(previewProofOrder.id, 'reject')}
                disabled={verifyingOrderId === previewProofOrder.id}
                className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-extrabold text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-sm">cancel</span>
                Tolak Bukti
              </button>

              <button
                type="button"
                onClick={() => handleVerifyOrder(previewProofOrder.id, 'approve')}
                disabled={verifyingOrderId === previewProofOrder.id}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-sm">verified</span>
                Terima &amp; Aktifkan Paket Pelanggan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL HERO SLIDE (TAMBAH / EDIT DENGAN LIVE IMAGE PREVIEW) */}
      {/* ======================================================== */}
      {heroModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-xl">view_carousel</span>
                <h3 className="font-extrabold text-base text-slate-800">
                  {editingHeroSlide ? 'Edit Hero Slide' : 'Tambah Hero Slide Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHeroModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveHeroSlide} className="space-y-4 text-xs">
              {/* Judul Utama Banner */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 block">
                  Judul Utama Banner <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Buat Konten Konsisten Tanpa Stres"
                  value={heroSlideForm.title}
                  onChange={(e) => setHeroSlideForm({ ...heroSlideForm, title: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {/* Subjudul / Deskripsi */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 block">
                  Subjudul / Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  placeholder="Ubah cara Anda mengelola media sosial dengan kalender interaktif dan template Canva siap pakai..."
                  value={heroSlideForm.subtitle}
                  onChange={(e) => setHeroSlideForm({ ...heroSlideForm, subtitle: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {/* URL Gambar Banner & Live Preview */}
              <div className="space-y-2">
                <label className="font-extrabold text-slate-700 block">
                  URL Gambar Banner / Ilustrasi <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://images.unsplash.com/photo-..."
                  value={heroSlideForm.image_url}
                  onChange={(e) => setHeroSlideForm({ ...heroSlideForm, image_url: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />

                {/* Box Live Preview Gambar */}
                <div className="mt-2 p-2.5 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs text-primary">image</span>
                    Pratinjau Langsung Gambar (Live Preview)
                  </span>
                  {heroSlideForm.image_url ? (
                    <div className="relative w-full h-36 rounded-xl overflow-hidden bg-slate-200 border border-slate-200 shadow-2xs">
                      <img
                        src={heroSlideForm.image_url}
                        alt="Live Preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80';
                        }}
                      />
                    </div>
                  ) : (
                    <div className="w-full h-24 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-1">
                      <span className="material-symbols-outlined text-2xl text-slate-300">hide_image</span>
                      <span className="text-[10px]">Masukkan URL gambar di atas untuk melihat preview langsung</span>
                    </div>
                  )}
                </div>
              </div>

              {/* CTA Text & Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 block">Teks Tombol CTA</label>
                  <input
                    type="text"
                    placeholder="Contoh: Mulai Sekarang"
                    value={heroSlideForm.cta_text}
                    onChange={(e) => setHeroSlideForm({ ...heroSlideForm, cta_text: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 block">Tautan Tujuan CTA</label>
                  <input
                    type="text"
                    placeholder="Contoh: #pricing atau /register"
                    value={heroSlideForm.cta_link}
                    onChange={(e) => setHeroSlideForm({ ...heroSlideForm, cta_link: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              {/* Urutan & Status Tayang */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 block">Urutan Tampil (Order Index)</label>
                  <input
                    type="number"
                    min="0"
                    value={heroSlideForm.order_index}
                    onChange={(e) => setHeroSlideForm({ ...heroSlideForm, order_index: parseInt(e.target.value, 10) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                <div className="pt-5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={heroSlideForm.is_active}
                      onChange={(e) => setHeroSlideForm({ ...heroSlideForm, is_active: e.target.checked })}
                      className="w-4 h-4 rounded text-primary focus:ring-primary"
                    />
                    <span className="font-bold text-slate-700">Tayangkan di Landing Page (Aktif)</span>
                  </label>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setHeroModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingHeroSlide}
                  className="px-5 py-2 bg-primary text-white rounded-xl font-bold shadow-md hover:bg-primary/90 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingHeroSlide && <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>}
                  <span>{editingHeroSlide ? 'Simpan Perubahan' : 'Tambah Slide'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL TEMPLATE CANVA (TAMBAH / EDIT DENGAN LIVE PREVIEWS) */}
      {/* ======================================================== */}
      {templateModalOpen && (() => {
        const isCanvaEditorLink = templateForm.canva_url.toLowerCase().includes('/edit');

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-xl">auto_awesome_motion</span>
                  <h3 className="font-extrabold text-base text-slate-800">
                    {editingTemplate ? 'Edit Template Canva' : 'Tambah Template Canva Baru'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>

              <form onSubmit={handleSaveTemplate} className="space-y-4 text-xs">
                {/* Judul Template */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 block">
                    Judul Template <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Promo Flash Sale UMKM"
                    value={templateForm.title}
                    onChange={(e) => setTemplateForm({ ...templateForm, title: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                {/* Deskripsi Singkat */}
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 block">
                    Deskripsi Singkat Kegunaan Template
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Contoh: Desain promosi kilat dengan diskon menarik untuk feed Instagram..."
                    value={templateForm.description}
                    onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>

                {/* Kategori & Format Rasio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 block">
                      Kategori Konten <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={templateForm.category}
                      onChange={(e) => setTemplateForm({ ...templateForm, category: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      <option value="Promosi">Promosi</option>
                      <option value="Edukasi">Edukasi</option>
                      <option value="Engagement">Engagement</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 block">
                      Format Rasio Desain <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={templateForm.format_ratio}
                      onChange={(e) => setTemplateForm({ ...templateForm, format_ratio: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                    >
                      <option value="1:1">1:1 (Square Feed)</option>
                      <option value="4:5">4:5 (Portrait Feed Instagram)</option>
                      <option value="9:16">9:16 (Story / Reels / TikTok)</option>
                    </select>
                  </div>
                </div>

                {/* Hak Akses Paket (Tier) */}
                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 block">
                    Hak Akses Paket (Access Tier) <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label
                      className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                        templateForm.access_tier === 'free'
                          ? 'bg-emerald-50/60 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="access_tier"
                        value="free"
                        checked={templateForm.access_tier === 'free'}
                        onChange={() => setTemplateForm({ ...templateForm, access_tier: 'free' })}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <p className="font-bold text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-emerald-600">lock_open</span>
                          Free (Gratis)
                        </p>
                        <p className="text-[10px] text-slate-500">Bisa dibuka semua pengguna</p>
                      </div>
                    </label>

                    <label
                      className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                        templateForm.access_tier === 'premium'
                          ? 'bg-amber-50/60 border-amber-300 text-amber-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name="access_tier"
                        value="premium"
                        checked={templateForm.access_tier === 'premium'}
                        onChange={() => setTemplateForm({ ...templateForm, access_tier: 'premium' })}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                      <div>
                        <p className="font-bold text-xs flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-amber-600">workspace_premium</span>
                          Premium
                        </p>
                        <p className="text-[10px] text-slate-500">Khusus pelanggan Pro & Plus</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* URL Thumbnail & Live Image Preview */}
                <div className="space-y-2">
                  <label className="font-extrabold text-slate-700 block">
                    URL Thumbnail Gambar Desain <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://images.unsplash.com/photo-... atau URL gambar desain"
                    value={templateForm.thumbnail_url}
                    onChange={(e) => setTemplateForm({ ...templateForm, thumbnail_url: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />

                  {/* Box Live Preview Gambar */}
                  <div className="p-2.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-1.5 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs text-primary">image</span>
                      Pratinjau Langsung Thumbnail Desain
                    </span>
                    {templateForm.thumbnail_url ? (
                      <div className="relative w-32 h-32 rounded-xl overflow-hidden bg-slate-200 border border-slate-200 shadow-2xs mx-auto">
                        <img
                          src={templateForm.thumbnail_url}
                          alt="Live Preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80';
                          }}
                        />
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 mx-auto">
                        <span className="material-symbols-outlined text-2xl">add_photo_alternate</span>
                        <span className="text-[9px] mt-1 font-bold">Masukkan URL</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* URL Template Canva & Real-time Validation Warning */}
                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 block">
                    URL Template Link Canva (Wajib mode=preview) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://www.canva.com/design/.../view?mode=preview"
                    value={templateForm.canva_url}
                    onChange={(e) => setTemplateForm({ ...templateForm, canva_url: e.target.value })}
                    className={`w-full p-2.5 bg-slate-50 border rounded-xl font-mono text-[11px] text-slate-800 focus:outline-none focus:ring-2 ${
                      isCanvaEditorLink
                        ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                        : 'border-slate-200 focus:ring-primary/20 focus:border-primary'
                    }`}
                  />
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs text-primary">info</span>
                    Gunakan Template Link resmi Canva (akhiri dengan ?mode=preview). Jangan gunakan link editor biasa.
                  </p>

                  {/* Real-time warning jika pengguna menempel link /edit */}
                  {isCanvaEditorLink && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold flex items-center gap-2 animate-in fade-in duration-200">
                      <span className="material-symbols-outlined text-base text-red-600 flex-shrink-0">warning</span>
                      <span>Gunakan Template Link Canva (mode=preview), bukan link editor (/edit) agar desain master tidak rusak.</span>
                    </div>
                  )}
                </div>

                {/* Switch Status Penayangan (is_active) */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <p className="font-bold text-xs text-slate-800">Status Penayangan Template</p>
                    <p className="text-[10px] text-slate-500">Tampilkan template ini ke seluruh pengguna di Workspace Template Library</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={templateForm.is_active}
                      onChange={(e) => setTemplateForm({ ...templateForm, is_active: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTemplateModalOpen(false)}
                    className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingTemplate || isCanvaEditorLink}
                    className="px-5 py-2 bg-primary text-white rounded-xl font-bold shadow-md hover:bg-primary/90 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {savingTemplate && <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>}
                    <span>{editingTemplate ? 'Simpan Perubahan' : 'Tambah Template'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Modal Struk Digital Resmi untuk Admin */}
      {previewReceiptOrder && (
        <InvoiceReceiptModal
          isOpen={Boolean(previewReceiptOrder)}
          onClose={() => setPreviewReceiptOrder(null)}
          order={previewReceiptOrder}
        />
      )}
    </div>
  );
}
