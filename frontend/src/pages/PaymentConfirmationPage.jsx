import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import InvoiceReceiptModal from '../components/InvoiceReceiptModal';

export default function PaymentConfirmationPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const { currentUser, refreshSubscription } = useAuth();
  const initialOrder = location.state?.orderData || null;
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(Boolean(orderNumber && !initialOrder));
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    try {
      refreshSubscription();
    } catch (e) {}
  }, []);

  useEffect(() => {
    if (orderNumber) {
      if (!initialOrder) setLoading(true);
      api.getOrderById(orderNumber)
        .then(res => {
          if (res.success && res.data) {
            setOrder(res.data);
            try {
              refreshSubscription();
            } catch (e) {}
          }
        })
        .catch(err => {
          console.warn('Could not fetch confirmed order details:', err);
        })
        .finally(() => setLoading(false));
    } else if (currentUser?.id && !initialOrder) {
      setLoading(true);
      api.getOrders(currentUser.id)
        .then(res => {
          if (res.success && Array.isArray(res.data)) {
            const latestPaid = res.data.find((o) => o.status === 'Paid') || res.data[0];
            if (latestPaid) setOrder(latestPaid);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [orderNumber, currentUser?.id]);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col justify-between">
      {/* Header Pembayaran Eksklusif & Fokus (Tanpa Navbar Landing Page) */}
      <header className="sticky top-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-xl border-b border-slate-200 z-30 shadow-xs">
        <div className="max-w-2xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-primary flex items-center justify-center text-white shadow-sm">
              <span className="material-symbols-outlined text-lg">layers</span>
            </div>
            <span className="text-base font-black tracking-tight text-primary">ContentHub</span>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
            <span className="material-symbols-outlined text-xs text-emerald-600">verified</span>
            Transaksi Berhasil
          </div>
        </div>
      </header>

      <main className="py-10 pb-16 px-6 flex items-center justify-center flex-1">
        <div className="w-full max-w-xl animate-in fade-in zoom-in duration-500 space-y-8 text-center">
          {/* Success Ring Indicator */}
          <div>
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-surface-container-lowest shadow-md mb-6 relative border border-outline-variant/15">
              <div className="absolute inset-0 rounded-full border-4 border-green-500/20 animate-pulse"></div>
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: '"FILL" 1' }}>
                  check_circle
                </span>
              </div>
            </div>

            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-on-surface mb-2">
              Pembayaran Berhasil!
            </h1>
            <p className="text-sm text-on-surface-variant max-w-sm mx-auto">
              Terima kasih telah mempercayai ContentHub. Akun bisnis Anda telah berhasil diperbarui ke paket langganan.
            </p>
          </div>

          {/* Order Summary Card */}
          {loading ? (
            <div className="bg-surface-container-lowest rounded-3xl shadow-lg border border-outline-variant/15 p-12 text-center space-y-3">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs font-bold text-slate-500">Memuat rincian konfirmasi pembayaran...</p>
            </div>
          ) : !order ? (
            <div className="bg-surface-container-lowest rounded-3xl shadow-lg border border-outline-variant/15 p-8 text-center space-y-4">
              <p className="text-sm font-bold text-slate-700">Rincian transaksi belum dipilih atau tidak ditemukan.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  to="/transactions"
                  className="px-5 py-2.5 bg-gradient-primary text-white font-bold rounded-xl text-xs shadow-md"
                >
                  Lihat Riwayat Transaksi
                </Link>
                <Link
                  to="/dashboard"
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs"
                >
                  Ke Dashboard
                </Link>
              </div>
            </div>
          ) : (
          <div className="bg-surface-container-lowest rounded-3xl shadow-lg border border-outline-variant/15 overflow-hidden text-left">
            <div className="bg-surface-container-low px-8 py-4 flex justify-between items-center border-b border-outline-variant/15">
              <span className="text-xs font-bold font-mono uppercase text-outline">
                Order ID: {order.order_number || orderNumber}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-green-700 bg-green-100 px-3 py-0.5 rounded-full">
                {order.status === 'Paid' ? 'Lunas (Paid)' : order.status || 'Diproses'}
              </span>
            </div>

            <div className="p-8 space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-on-surface">
                    {order.plan_name || 'Paket Langganan ContentHub'}
                  </h2>
                  <p className="text-xs text-on-surface-variant">Siklus: {order.billing_cycle || '-'}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold text-primary">
                    Rp {parseFloat(order.total_amount || 0).toLocaleString('id-ID')}
                  </p>
                  <p className="text-[10px] text-green-600 font-bold">Terverifikasi Otomatis</p>
                </div>
              </div>

              {/* Bento Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/15">
                  <span className="text-[10px] font-bold uppercase text-outline block mb-1">Status Lisensi</span>
                  <p className="text-xs font-bold text-on-surface">Aktif Penuh</p>
                  <p className="text-[10px] text-on-surface-variant">Akses Kalender &amp; Canva Terbuka</p>
                </div>

                <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/15">
                  <span className="text-[10px] font-bold uppercase text-outline block mb-1">Metode Pembayaran</span>
                  <p className="text-xs font-bold text-on-surface">
                    {order.payment_channel || order.payment_method || 'Midtrans Payment Gateway'}
                  </p>
                  <p className="text-[10px] text-on-surface-variant">Transaksi Sah &amp; Resmi</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReceipt(true)}
                  className="w-full py-3.5 bg-white border border-slate-200 hover:bg-slate-50 font-bold rounded-2xl text-xs text-slate-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <span className="material-symbols-outlined text-sm">receipt_long</span>
                  <span>Cetak / Unduh Struk Resmi (Lunas)</span>
                </button>

                <Link
                  to="/dashboard"
                  className="w-full py-4 bg-gradient-primary text-white font-bold rounded-2xl text-sm shadow-lg shadow-primary/25 hover:scale-[1.01] active:scale-95 transition-all text-center flex items-center justify-center gap-2"
                >
                  <span>Masuk ke Dashboard Utama</span>
                  <span className="material-symbols-outlined text-base">dashboard</span>
                </Link>

                <Link
                  to="/calendar"
                  className="w-full py-3.5 bg-surface-container-high hover:bg-surface-dim font-bold rounded-2xl text-xs text-on-surface transition-colors text-center block"
                >
                  Mulai Rencanakan Konten di Kalender &rarr;
                </Link>
              </div>
            </div>
          </div>
          )}
        </div>
      </main>

      {/* Modal Struk Lunas */}
      {showReceipt && order && (
        <InvoiceReceiptModal
          isOpen={showReceipt}
          onClose={() => setShowReceipt(false)}
          order={order}
        />
      )}
    </div>
  );
}
