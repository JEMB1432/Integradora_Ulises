import React, { useEffect, useState } from 'react';
import type { Review } from '../types';
import {
  AdminCountry, AdminOrder, AdminProduct, FulfillmentStatus, OrderApiError, adminLogin, adminLogout, adminSession,
  loadAdminCountries, loadAdminOrders, loadAdminProducts,
  loadPendingReviews, moderateReview, updateAdminOrder, updateReturnNotes,
} from '../data/orderApi';
import { AdminInventory } from './AdminInventory';
import { AdminRates } from './AdminRates';
import { AdminPaymentIncidents } from './AdminPaymentIncidents';

interface AdminPanelProps {
  onClose: () => void;
}

const STATUS_LABELS: Record<FulfillmentStatus, string> = {
  PREPARING: 'En preparación', SHIPPED: 'Enviado', DELIVERED: 'Entregado',
};

const money = (value?: number | null) => value == null ? 'Sin datos'
  : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value) + ' MXN';

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
  const [session, setSession] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authPending, setAuthPending] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [panelError, setPanelError] = useState('');
  const [activeTab, setActiveTab] = useState<'resumen' | 'pedidos' | 'inventario' | 'resenas' | 'tarifas' | 'conciliacion'>('resumen');

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [countries, setCountries] = useState<AdminCountry[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [stockRevision, setStockRevision] = useState(0);
  const [operationMessage, setOperationMessage] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [page, setPage] = useState(0);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [editingOrder, setEditingOrder] = useState<AdminOrder | null>(null);
  const [newCourier, setNewCourier] = useState('');
  const [newTracking, setNewTracking] = useState('');
  const [newStatus, setNewStatus] = useState<FulfillmentStatus>('PREPARING');
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  function reportError(error: unknown, setError: (message: string) => void) {
    if (error instanceof OrderApiError && (error.status === 401 || error.status === 403)) {
      setSession(null);
      setOrders([]);
      setReviews([]);
      setProducts([]);
      setCountries([]);
      setEditingOrder(null);
      setAuthError('Inicia sesión para continuar.');
    } else {
      setError(error instanceof Error ? error.message : 'No se pudo completar la operación.');
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    adminSession(controller.signal).then(({ email }) => {
      if (!controller.signal.aborted) setSession(email);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && (!(error instanceof OrderApiError) || error.status !== 401)) {
        setAuthError('No pudimos comprobar la sesión.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setCheckingSession(false);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setLoadingOrders(true);
    setOrders([]);
    setPanelError('');
    loadAdminOrders(page, customerFilter, controller.signal).then((result) => {
      if (!controller.signal.aborted) setOrders(result);
    }).catch((error) => {
      if (!controller.signal.aborted) reportError(error, setPanelError);
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingOrders(false);
    });
    return () => controller.abort();
  }, [session, page, customerFilter]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    loadPendingReviews(controller.signal).then((items) => {
      if (!controller.signal.aborted) setReviews(items);
    }).catch((error) => {
      if (!controller.signal.aborted) reportError(error, setPanelError);
    });
    loadAdminCountries(controller.signal).then((items) => {
      if (!controller.signal.aborted) setCountries(items);
    }).catch((error) => {
      if (!controller.signal.aborted) reportError(error, setPanelError);
    });
    return () => controller.abort();
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    loadAdminProducts(controller.signal).then(result => {
      if (!controller.signal.aborted) setProducts(result);
    }).catch(error => {
      if (!controller.signal.aborted) reportError(error, setPanelError);
    });
    return () => controller.abort();
  }, [session, stockRevision]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthPending(true);
    try {
      await adminLogin(adminEmail.trim(), adminPassword);
      setSession((await adminSession()).email);
    } catch (error) {
      setAuthError(error instanceof OrderApiError && error.status === 401
        ? 'El correo o la contraseña son incorrectos.'
        : error instanceof Error ? error.message : 'No pudimos iniciar sesión.');
    } finally {
      setAdminPassword('');
      setAuthPending(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminLogout();
      setSession(null);
      setOrders([]);
      setReviews([]);
      setEditingOrder(null);
      onClose();
    } catch (error) {
      reportError(error, setPanelError);
    }
  };

  const handleUpdateOrder = async () => {
    if (!editingOrder) return;
    setSaving(true);
    setEditError('');
    try {
      const updated = await updateAdminOrder(editingOrder.orderNumber, newStatus, newCourier.trim(), newTracking.trim());
      setOrders(previous => previous.map(order => order.orderNumber === updated.orderNumber ? updated : order));
      setEditingOrder(null);
    } catch (error) {
      reportError(error, setEditError);
    } finally {
      setSaving(false);
    }
  };

  const handleModerate = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await moderateReview(id, status);
      setReviews(previous => previous.filter(review => review.id !== id));
    } catch (error) {
      reportError(error, setPanelError);
    }
  };
  // Metrics
  const totalSalesMxn = orders.reduce((sum, o) => (o.paymentVerified ? sum + o.totalMxn : sum), 0);
  const pendingOrders = orders.filter((o) => o.status === 'Pagado' || o.status === 'En preparación').length;
  const pendingReviews = reviews.filter((r) => r.status === 'pending').length;
  const lowStockProducts = products.filter(entry => entry.product.active).flatMap(({ product, variants }) =>
    variants.filter(variant => variant.stock <= 3).map(variant => ({ name: product.name, size: variant.size, stock: variant.stock }))
  );

  if (!session) {
    return (
      <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-md flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-surface-container-lowest rounded-2xl p-6 shadow-2xl border border-white/80">
          <div className="text-center mb-4">
            <span className="material-symbols-outlined text-4xl text-primary mb-1">admin_panel_settings</span>
            <h2 className="font-headline-sm text-lg font-bold text-on-surface">Panel de Administración</h2>
            <p className="font-body-sm text-xs text-on-surface-variant">{checkingSession ? 'Comprobando sesión…' : 'Acceso operativo AURA LATAM'}</p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-3">
            {authError && (
              <div role="alert" className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs">
                {authError}
              </div>
            )}
            <div>
              <label className="font-label-sm text-xs block mb-1" htmlFor="admin-email">Correo</label>
              <input id="admin-email" type="email" value={adminEmail} autoComplete="username"
                onChange={event => setAdminEmail(event.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-xs border border-outline-variant/30"
                required />
            </div>
            <div>
              <label className="font-label-sm text-xs block mb-1" htmlFor="admin-password">Contraseña</label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                id="admin-password" autoComplete="current-password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low text-xs border border-outline-variant/30 focus:outline-none"
                required
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2 rounded-full bg-surface-container text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit" disabled={checkingSession || authPending}
                className="flex-1 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                {authPending ? 'Ingresando…' : 'Entrar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-inverse-surface/40 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-3xl bg-surface-container-lowest rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-white/80">
        {/* Header */}
        <div className="p-4 bg-surface-container-low border-b border-outline-variant/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-on-primary text-sm">
              <span className="material-symbols-outlined text-[16px]">shield_person</span>
            </span>
            <div>
              <h2 className="font-headline-sm text-base font-bold text-on-surface">Operaciones AURA LATAM</h2>
              <span className="text-[10px] text-on-surface-variant font-mono">{session}</span>
            </div>
          </div>
          <button type="button" onClick={handleLogout} className="ml-auto mr-3 text-xs font-semibold text-primary">
            Cerrar sesión
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Tab Rail */}
        <div className="flex border-b border-outline-variant/20 px-4 gap-2 overflow-x-auto no-scrollbar bg-surface-container-lowest">
          {([
            { id: 'resumen', label: 'Resumen' },
            { id: 'pedidos', label: `Pedidos (${orders.length})` },
            { id: 'inventario', label: 'Inventario & Stock' },
            { id: 'resenas', label: `Reseñas (${reviews.length})` },
            { id: 'tarifas', label: 'Tarifas & Margen' },
            { id: 'conciliacion', label: 'Conciliación' },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setOperationMessage('');
                setPanelError('');
                setActiveTab(t.id);
              }}
              className={`py-2.5 px-3 font-label-md text-xs font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === t.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-4 text-xs">
          {panelError && <p role="alert" className="text-error">{panelError}</p>}
          {operationMessage && <p role="status" className="text-primary">{operationMessage}</p>}
          {/* TAB: Resumen */}
          {activeTab === 'resumen' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                  <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Total acreditado en esta página</span>
                  <p className="font-headline-md text-lg font-bold text-on-surface mt-1">
                    ${totalSalesMxn.toLocaleString('es-MX')} MXN
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                  <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Por Despachar</span>
                  <p className="font-headline-md text-lg font-bold text-secondary mt-1">{pendingOrders} pedidos</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                  <span className="text-[10px] text-on-surface-variant uppercase font-semibold">Reseñas Pendientes</span>
                  <p className="font-headline-md text-lg font-bold text-tertiary mt-1">{pendingReviews}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20">
                  <span className="text-[10px] text-on-surface-variant uppercase font-semibold">SKUs con stock ≤ 3</span>
                  <p className="font-headline-md text-lg font-bold text-error mt-1">{lowStockProducts.length}</p>
                </div>
              </div>

              {/* Low stock alerts list */}
              {lowStockProducts.length > 0 && (
                <div className="p-3 rounded-xl bg-error-container/20 border border-error-container text-xs">
                  <span className="font-bold text-error block mb-1">Avisos de Inventario Crítico:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-on-surface-variant">
                    {lowStockProducts.map((lsp, idx) => (
                      <li key={idx}>
                        <strong className="text-on-surface">{lsp.name}</strong> - Talla {lsp.size}: Solo{' '}
                        <span className="text-error font-bold">{lsp.stock} unidades</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recent Orders Overview */}
              <div>
                <h3 className="font-headline-sm text-sm font-semibold text-on-surface mb-2">Últimos Pedidos</h3>
                <div className="flex flex-col divide-y divide-outline-variant/20 border border-outline-variant/30 rounded-xl overflow-hidden">
                  {orders.slice(0, 4).map((ord) => (
                    <div key={ord.orderNumber} className="p-3 bg-surface-container-lowest flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-primary">{ord.orderNumber}</span>
                        <p className="text-[11px] text-on-surface-variant">
                          {ord.customerName || ord.customerEmail} ({ord.customerEmail}) · {ord.shippingAddress?.country ?? ord.destinationCountry}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-on-surface">
                          ${ord.totalMxn.toLocaleString('es-MX')} MXN
                        </span>
                        <span className="block text-[10px] text-emerald-700 font-semibold">{ord.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Pedidos (CA-19 & CA-26) */}
          {activeTab === 'pedidos' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-headline-sm text-sm font-semibold text-on-surface">
                  Listado y Gestión de Pedidos
                </span>
              </div>

              <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                setPage(0);
                setCustomerFilter(customerQuery.trim().toLowerCase());
              }}>
                <div className="flex-1 min-w-40">
                  <label htmlFor="customer-search" className="block mb-1">Correo del cliente</label>
                  <input id="customer-search" type="email" value={customerQuery}
                    onChange={event => setCustomerQuery(event.target.value)}
                    className="w-full p-2 rounded-lg bg-surface-container-low border border-outline-variant/30" />
                </div>
                <button type="submit" className="p-2 rounded-lg bg-primary text-on-primary">Buscar</button>
                {customerFilter && (
                  <button type="button" className="p-2 underline" onClick={() => {
                    setCustomerQuery('');
                    setCustomerFilter('');
                    setPage(0);
                  }}>Ver todos</button>
                )}
              </form>
              {loadingOrders && <p role="status">Cargando pedidos…</p>}
              {!loadingOrders && orders.length === 0 && !panelError && <p>No encontramos pedidos.</p>}
              <div className="flex flex-col gap-2.5">
                {orders.map((ord) => {
                  return (
                    <div
                      key={ord.orderNumber}
                      className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-primary">{ord.orderNumber}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-container font-semibold">
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleString('es-MX') : ''}
                          </span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-bold text-[10px]">
                          {ord.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-on-surface-variant bg-surface-container-lowest p-2 rounded-lg">
                        <div>
                          <span className="text-[10px] block font-semibold text-on-surface">Cliente:</span>
                          {ord.customerName || ord.customerEmail}
                        </div>
                        <div>
                          <span className="text-[10px] block font-semibold text-on-surface">Destino:</span>
                          {ord.shippingAddress?.country ?? ord.destinationCountry}
                        </div>
                        <div><strong className="block">Total</strong>{money(ord.totalMxn)}</div>
                        <div><strong className="block">Envío cobrado</strong>{money(ord.shippingMxn)}</div>
                        <div><strong className="block">Comisión estimada</strong>{money(ord.costs?.gatewayFeeMxn)}</div>
                        <div><strong className="block">Conversión</strong>{money(ord.costs?.conversionCostMxn)}</div>
                        <div><strong className="block">Costo de envío</strong>{money(ord.costs?.shippingCostMxn)}</div>
                        <div><strong className="block">Costo de mercancía</strong>{money(ord.costs?.merchandiseCostMxn)}</div>
                        <div><strong className="block">Margen neto estimado</strong>{money(ord.costs?.netMarginMxn)}</div>
                        <div><strong className="block">Tipo de cambio guardado</strong>
                          {ord.exchangeRateUsed == null ? 'Sin datos'
                            : `${ord.exchangeRateUsed} ${ord.currencyUsed} por MXN · margen ${((ord.exchangeRateMargin ?? 0) * 100).toLocaleString('es-MX')} %`}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-on-surface-variant">
                          Courier: <strong>{ord.courier || 'Pendiente'}</strong> · Guía:{' '}
                          <strong className="font-mono">{ord.trackingNumber || 'S/N'}</strong>
                        </span>

                        {ord.allowedStatuses.length > 0 && <button
                          onClick={() => {
                            setEditingOrder(ord);
                            setNewStatus(ord.allowedStatuses[0]);
                            setEditError('');
                            setNewCourier(ord.courier ?? '');
                            setNewTracking(ord.trackingNumber ?? '');
                          }}
                          className="px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-[11px] font-semibold cursor-pointer"
                        >
                          Actualizar Estado
                        </button>}
                      </div>
                      {ord.shippingAddress && <details>
                        <summary className="cursor-pointer font-semibold">Datos de entrega</summary>
                        <p>{[ord.shippingAddress.street, ord.shippingAddress.city, ord.shippingAddress.region,
                          ord.shippingAddress.postalCode, ord.shippingAddress.country].filter(Boolean).join(', ')}</p>
                        {ord.shippingAddress.phone && <p>Teléfono de entrega {ord.shippingAddress.phone}</p>}
                      </details>}
                      {['Enviado', 'Entregado'].includes(ord.status) && <details>
                        <summary className="cursor-pointer font-semibold">Notas internas de devolución</summary>
                        <form className="grid gap-2" onSubmit={async event => {
                          event.preventDefault();
                          const notes = String(new FormData(event.currentTarget).get('notes')).trim();
                          if (!notes) return;
                          setSaving(true);
                          try {
                            const updated = await updateReturnNotes(ord.orderNumber, notes);
                            setOrders(previous => previous.map(order => order.orderNumber === updated.orderNumber ? updated : order));
                            setOperationMessage('Notas guardadas.');
                          } catch (error) {
                            setPanelError(error instanceof Error ? error.message : 'No se guardaron las notas.');
                          } finally {
                            setSaving(false);
                          }
                        }}>
                          <textarea aria-label="Notas internas" name="notes" maxLength={1000} required
                            defaultValue={ord.returnNotes} className="rounded-lg bg-surface-container-lowest p-2" />
                          <button className="justify-self-start font-semibold text-primary" disabled={saving}>Guardar notas</button>
                        </form>
                      </details>}
                    </div>
                  );
                })}
              </div>
              {(page > 0 || orders.length === 50) && (
                <div className="flex justify-between items-center">
                  <button type="button" disabled={page === 0 || loadingOrders}
                    onClick={() => setPage(value => value - 1)}>Anterior</button>
                  <span>Página {page + 1}</span>
                  <button type="button" disabled={orders.length < 50 || loadingOrders}
                    onClick={() => setPage(value => value + 1)}>Siguiente</button>
                </div>
              )}

              {/* Order Status Modal */}
              {editingOrder && (
                <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="w-full max-w-md bg-surface-container-lowest rounded-xl p-5 shadow-2xl border border-white/80">
                    <h3 className="font-headline-sm text-sm font-bold text-on-surface mb-3">
                      Modificar Pedido {editingOrder.orderNumber}
                    </h3>

                    <div className="flex flex-col gap-3 text-xs">
                      {editError && <p role="alert" className="text-error">{editError}</p>}
                      <div>
                        <label className="font-label-sm block mb-1">Estado del Pedido</label>
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as FulfillmentStatus)}
                          className="w-full p-2 rounded-lg bg-surface-container-low border border-outline-variant/30"
                        >
                          {editingOrder.allowedStatuses.map(status => (
                            <option key={status} value={status}>{STATUS_LABELS[status]}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-label-sm block mb-1">Empresa Paquetería / Courier</label>
                        <input
                          value={newCourier}
                          onChange={(e) => setNewCourier(e.target.value)}
                          className="w-full p-2 rounded-lg bg-surface-container-low border border-outline-variant/30"
                          placeholder="Ej. DHL Express Satelital"
                        />
                      </div>

                      <div>
                        <label className="font-label-sm block mb-1">Número de Guía</label>
                        <input
                          value={newTracking}
                          onChange={(e) => setNewTracking(e.target.value)}
                          className="w-full p-2 rounded-lg bg-surface-container-low border border-outline-variant/30 font-mono"
                          placeholder="Número emitido por la paquetería"
                        />
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingOrder(null)}
                          className="flex-1 py-2 rounded-full bg-surface-container font-semibold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleUpdateOrder} disabled={saving}
                          className="flex-1 py-2 rounded-full bg-primary text-on-primary font-semibold cursor-pointer"
                        >
                          Guardar Cambios
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'inventario' && <AdminInventory products={products}
            onReload={() => {
              setPanelError('');
              setStockRevision(value => value + 1);
            }}
            onSaved={entry => {
              setProducts(previous => [...previous.filter(item => item.product.id !== entry.product.id), entry]
                .sort((left, right) => left.product.name.localeCompare(right.product.name)));
              setPanelError('');
              setOperationMessage('Inventario actualizado.');
            }}
            onError={error => {
              setOperationMessage('');
              reportError(error, setPanelError);
            }} />}
          {/* TAB: Reseñas (CA-22 Moderación) */}
          {activeTab === 'resenas' && (
            <div className="flex flex-col gap-3">
              <span className="font-headline-sm text-sm font-semibold text-on-surface">
                Moderación de Reseñas de Clientes (CA-22)
              </span>

              <div className="flex flex-col gap-2.5">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <strong className="text-on-surface">{rev.author}</strong>
                        <span className="text-[10px] text-on-surface-variant">({rev.date})</span>
                        {rev.verifiedOrder && (
                          <span className="px-1.5 py-0.2 bg-primary-fixed text-on-primary-fixed rounded text-[9px] font-bold">
                            Verificado
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          rev.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rev.status === 'rejected'
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {rev.status === 'approved' ? 'Aprobada' : rev.status === 'rejected' ? 'Rechazada' : 'Pendiente'}
                      </span>
                    </div>

                    <p className="text-on-surface leading-tight italic">"{rev.text}"</p>
                    <span className="text-[10px] text-on-surface-variant">{rev.variantInfo}</span>

                    <div className="flex items-center gap-2 pt-1 border-t border-outline-variant/20">
                      <button
                        onClick={() => handleModerate(rev.id, 'approved')}
                        className="px-3 py-1 rounded-full bg-emerald-700 text-white font-label-sm text-[10px] font-semibold cursor-pointer"
                      >
                        Aprobar para Publicar
                      </button>
                      <button
                        onClick={() => handleModerate(rev.id, 'rejected')}
                        className="px-3 py-1 rounded-full bg-surface-container text-error font-label-sm text-[10px] font-semibold cursor-pointer"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'conciliacion' && <AdminPaymentIncidents />}
          {activeTab === 'tarifas' && <AdminRates countries={countries}
            onSaved={country => {
              setCountries(previous => previous.map(item => item.code === country.code ? country : item));
              setPanelError('');
              setOperationMessage('Tarifas actualizadas.');
            }}
            onError={error => {
              setOperationMessage('');
              reportError(error, setPanelError);
            }} />}
        </div>
      </div>
    </div>
  );
};
