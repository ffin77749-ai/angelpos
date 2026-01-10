import React, { useState, useEffect, useMemo, useRef } from 'react';
// Local QR generation
import QRCode from 'qrcode';
import { 
  LayoutGrid, List, ShoppingCart, Settings, 
  Search, Trash2, Plus, Minus, Printer, 
  Upload, Download, CreditCard, Banknote, X, Scan, Camera,
  Users, BarChart3, LogOut, UserCircle, FileSpreadsheet, Store,
  ArrowRightLeft, Clock, Calendar, HelpCircle, Package, Image as ImageIcon,
  Monitor, Cloud, Wifi, Lock, ChevronRight, MapPin, Phone, Mail, ShieldAlert, AlertTriangle,
  Moon, Sun, PaintBucket, LayoutTemplate, Receipt as ReceiptIcon, Pencil, Tag, 
  ChefHat, Utensils, Armchair, Database, RotateCcw, Save, UploadCloud, RefreshCw, Wallet, TrendingUp, AlertCircle, QrCode, Check
} from 'lucide-react';
import { db, Product, CartItem, Sale, AppSettings, User, Member } from '../lib/db';
import * as XLSX from 'xlsx';
import { Html5Qrcode } from 'html5-qrcode';
import { DISABLE_LAN } from './config/features';
// README guide placeholder - will be replaced at runtime
const readmeGuide = '# Angel POS System - README Guide\n\nFor full documentation, see README_UPDATED.md';

const BUILD_MODE: 'retail' | 'restaurant' = (import.meta.env.VITE_BUILD_MODE === 'restaurant' ? 'restaurant' : 'retail');
const APP_TITLE = BUILD_MODE === 'retail' ? 'Angel POS Retail' : 'Angel POS Restaurant (Beta)';

// Module-level fallback toast variables to satisfy places that expect them
// (these are intentionally simple fallbacks — app-level in-component toasts are used elsewhere)
let toastMsg: string = '';
let showToast: boolean = false;

// --- Theme Definitions ---
const THEMES = {
  default: { name: 'Classic Blue', color: '#3b82f6' },
  coop: { name: 'Cooperative Green', color: '#059669' },
  bakery: { name: 'Bakery Warm', color: '#d97706' },
  pharmacy: { name: 'Pharmacy Teal', color: '#0d9488' },
  retail: { name: 'Retail Red', color: '#dc2626' },
  restaurant: { name: 'Bistro Black', color: '#1f2937' },
  hardware: { name: 'Hardware Gray', color: '#4b5563' },
  milktea: { name: 'Boba Pastel', color: '#f472b6' },
  corporate: { name: 'Corporate Navy', color: '#1e3a8a' },
  tech: { name: 'Tech Cyan', color: '#06b6d4' },
  cafe: { name: 'Coffee Brown', color: '#78350f' },
};

// --- Helper Functions ---

const applyTheme = (themeKey: string, isDark: boolean) => {
  // @ts-ignore
  const t = THEMES[themeKey] || THEMES.default;
  document.documentElement.style.setProperty('--theme-color', t.color);
  
  if (isDark) {
      document.body.classList.add('dark-mode');
  } else {
      document.body.classList.remove('dark-mode');
  }
};

const handleDownloadSource = () => {
    const docs = `# Angel POS System (APS) - Documentation & Setup Guide\n\nUse Admin PIN 1234 to access settings and user management.\n`;
    const blob = new Blob([docs], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'APS_FULL_DOCUMENTATION.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

const handleDownloadReadmeGuide = () => {
    try {
        const blob = new Blob([readmeGuide], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'APS_README_GUIDE.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } catch (err) {
        alert('Unable to download guide.');
        console.error(err);
    }
};

const handleDownloadUserGuide = () => {
    const content = `# Angel POS System – User Guide (v1.3.0)\n\n
Welcome to Angel POS! This guide covers the latest additions and core usage.\n\n
What's New in v1.3.0:\n- Restaurant Mode: Merge Tables and Split Bills functionality.\n- Currency selector in Settings → General, affects all displayed amounts.\n- Reports filters (End of Day, Weekly, Monthly, and by Customer) with period revenue, sales count, and average sale.\n\n
Getting Started:\n1) Click Settings (top nav) to configure Store Name, Address, Logo, Theme.\n2) Add Products in Inventory and manage Members in Members.\n3) Use POS view to add items, choose Customer, and select payment method.\n\n
Reports:\n- Go to Reports. Use Period and Customer filters to analyze revenue and sales.\n- Period cards show Revenue, Sales Count, and Average Sale.\n\n
Restaurant Mode:\n- Switch in Settings → System Mode.\n- Use Table Name and Guest Count in the cart.\n- Send to Kitchen creates a pending order; Pay when ready.\n- **Merge Tables**: In "Tables / Orders" view, click "Merge Tables". Select the tables to combine and choose a target table.\n- **Split Bills**: Hover over a table card and click "Split Bill". Move items to a new bill and confirm.\n\n
Backup & Restore:\n- Settings → Data Management: Download Backup (JSON) and Restore.\n- Factory Reset clears all local data.\n\n
Support:\n- If you need help, contact your administrator or refer to README for advanced topics.\n\n
Thank you for using Angel POS!`;
    try {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Angel_POS_User_Guide_v1.3.0.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } catch (err) {
        alert('Unable to download user guide.');
        console.error(err);
    }
};

// Safe focus helper: attempts to focus a ref when available
const safeFocus = (ref: any) => {
    try {
        if (!ref) return;
        if (ref.current && typeof ref.current.focus === 'function') ref.current.focus();
        else if (typeof ref.focus === 'function') (ref as any).focus();
    } catch (e) { /* noop */ }
};

// --- Components ---

const Modal = ({ isOpen, onClose, title, children }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 transition-opacity">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto border border-gray-100">
        <div className="flex justify-between items-center p-5 border-b sticky top-0 bg-white z-10">
          <h3 className="font-bold text-xl text-gray-800">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X size={20}/></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

// Simple Toast component (non-blocking)
const Toast = ({ message, show }: { message: string, show: boolean }) => {
    if (!show || !message) return null;
    return (
        <div className="fixed bottom-6 right-6 z-50">
            <div className="bg-black/80 text-white px-4 py-2 rounded-xl shadow-lg">{message}</div>
        </div>
    );
};

// Blocking LAN Failure Modal (Cashier-facing)
const BlockingLanModal = ({ isOpen, reason, onReselectUser, onResetLan }: { isOpen: boolean, reason: string | null, onReselectUser: () => void, onResetLan: () => void }) => {
    if (!isOpen) return null;
    const mapReason = (r: string | null) => {
        if (!r) return 'Network issue';
        const low = r.toLowerCase();
        if (low.includes('host unreachable') || low.includes('host unreachable') || low.includes('host validation')) return 'Host not reachable on the network.';
        if (low.includes('user not found') || low.includes('not recognized') || low.includes('user not authorized')) return 'Selected user is not recognized by the host.';
        if (low.includes('role_missing') || low.includes('role missing')) return 'Selected user does not have the required role on the host.';
        return r;
    };

    const message = mapReason(reason);

    return (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 border">
                <div className="flex items-start gap-4">
                    <div className="bg-red-100 text-red-700 p-3 rounded-full mt-1"><AlertTriangle size={28}/></div>
                    <div className="flex-1">
                        <h3 className="text-xl font-bold text-gray-900">Connection Required</h3>
                        <p className="mt-2 text-gray-700">{message}</p>
                        <div className="mt-4 text-sm text-gray-600">This device cannot continue until you take action.</div>
                        <div className="mt-6 flex gap-3">
                            <button onClick={onReselectUser} className="px-4 py-3 bg-blue-600 text-white rounded-xl font-bold">Re-select user</button>
                            <button onClick={onResetLan} className="px-4 py-3 bg-gray-100 text-gray-800 rounded-xl font-bold">Reset LAN / Rediscover Host</button>
                        </div>
                        <div className="mt-4 text-xs text-gray-500">This dialog will not dismiss until you pick an action.</div>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Provide a small global DOM-based toast helper so any part of the app (including
// components defined earlier) can trigger a non-blocking toast via `window.showPosToast(msg)`.
if (typeof window !== 'undefined' && !(window as any).showPosToast) {
    (window as any).showPosToast = function(msg, ms = 2500) {
        try {
            const id = 'pos-toast-root';
            let root = document.getElementById(id);
            if (!root) { root = document.createElement('div'); root.id = id; document.body.appendChild(root); }
            const el = document.createElement('div');
            el.style.cssText = 'position:fixed;right:18px;bottom:18px;background:rgba(0,0,0,0.8);color:white;padding:10px 14px;border-radius:10px;z-index:99999;font-family:Inter,Segoe UI,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.2);';
            el.textContent = msg || 'Done';
            root.appendChild(el);
            setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 300ms'; setTimeout(()=>el.remove(), 350); }, ms);
        } catch (e) { /* ignore */ }
    };
}

    // Global copy helper: try navigator.clipboard, then Electron preload, then prompt fallback
    if (typeof window !== 'undefined' && !(window as any).copyPosLink) {
        (window as any).copyPosLink = async function(text: string) {
            try {
                if (navigator && (navigator as any).clipboard && typeof (navigator as any).clipboard.writeText === 'function') {
                    // Some browsers disallow clipboard write when document is not focused.
                    // Check focus/visibility before attempting and gracefully handle failures.
                    const canAttempt = (typeof document !== 'undefined') && (document.hasFocus ? document.hasFocus() : document.visibilityState === 'visible');
                    if (canAttempt) {
                        try {
                            await (navigator as any).clipboard.writeText(text);
                            (window as any).showPosToast?.('Link copied');
                            return { ok: true, via: 'navigator' };
                        } catch (err) {
                            console.warn('navigator.clipboard.writeText failed despite focus check', err);
                        }
                    } else {
                        console.warn('Document not focused; skipping navigator.clipboard.writeText to avoid NotAllowedError');
                    }
                }
            } catch (err) {
                console.warn('navigator.clipboard check failed', err);
            }
            try {
                if ((window as any).electronAPI && typeof (window as any).electronAPI.writeClipboard === 'function') {
                    const res = await (window as any).electronAPI.writeClipboard(text);
                    if (res && res.ok) {
                        (window as any).showPosToast?.('Link copied');
                        return { ok: true, via: 'electron' };
                    }
                    console.warn('electron writeClipboard responded', res);
                }
            } catch (err) {
                console.error('electron writeClipboard error', err);
            }
            try {
                // final fallback
                window.prompt('Copy this link', text);
                return { ok: true, via: 'prompt' };
            } catch (err) {
                console.error('prompt fallback failed', err);
            }
            return { ok: false };
        };
    }

const ScannerModal = ({ isOpen, onClose, onScan, title="Scan Barcode" }: { isOpen: boolean, onClose: () => void, onScan: (code: string) => void, title?: string }) => {
    const scannerRef = useRef<any>(null);
    const handledRef = useRef<boolean>(false);

    useEffect(() => {
        if (isOpen) {
            handledRef.current = false;
            const startScanner = () => {
                const html5QrCode = new Html5Qrcode("reader");
                scannerRef.current = html5QrCode;
                html5QrCode.start(
                    { facingMode: "environment" }, 
                    { fps: 10, qrbox: { width: 250, height: 250 } },
                    (decodedText: string) => {
                        if (handledRef.current) return;
                        handledRef.current = true;
                        // stop camera first, await stop, then close modal and invoke handler
                        try {
                            html5QrCode.stop().then(() => {
                                try { onClose(); } catch (err) {}
                                try { onScan(decodedText); } catch (err) { console.error(err); }
                            }).catch((stopErr: any) => {
                                console.error('Error stopping scanner:', stopErr);
                                try { onClose(); } catch (err) {}
                                try { onScan(decodedText); } catch (err) { console.error(err); }
                            });
                        } catch (err) {
                            console.error('Scanner callback error:', err);
                            try { onClose(); } catch (e) {}
                            try { onScan(decodedText); } catch (e) { console.error(e); }
                        }
                    },
                    (errorMessage: any) => {
                        // ignore scan errors
                    }
                ).catch((err: any) => console.error("Scanner Error:", err));
            };

            const timer = setTimeout(startScanner, 300);
            return () => clearTimeout(timer);
        }

        return () => {
            handledRef.current = true;
            if(scannerRef.current) {
                scannerRef.current.stop().catch((err: any) => console.error(err));
            }
        }
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title}>
            <div id="reader" className="w-full h-64 bg-gray-100 rounded-xl overflow-hidden shadow-inner"></div>
            <p className="text-center text-sm text-gray-500 mt-4">Align barcode within the frame</p>
        </Modal>
    );
}

const ClientsMonitorModal = ({ isOpen, onClose, settings }: any) => {
    const [clients, setClients] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const fetchClients = async () => {
        try {
            setLoading(true);
            const hostAddr = settings.network?.hostAddress || window.location.hostname || '';
            const hostPort = settings.network?.hostPort || 3001;
            // Use new /api/clients/active endpoint
            // If a full clientHost URL is configured (clients use `clientHost` for host URL), prefer that
            const clientHost = settings.network?.clientHost || '';
            const hostUrl = clientHost ? clientHost.replace(/\/$/, '') : (hostAddr ? `http://${hostAddr}:${hostPort}` : '');
            if (!hostUrl) return setClients([]);
            const tenantId = settings.sessionId || settings.storeName || 'default';
            const res = await fetch(`${hostUrl}/api/clients/active?tenantId=${encodeURIComponent(tenantId)}`);
            if (!res.ok) return setClients([]);
            const body = await res.json();
            setClients(body.clients || []);
        } catch (e) {
            console.warn('Clients fetch failed', e);
            setClients([]);
        } finally { setLoading(false); }
    };

    useEffect(() => {
        if (!isOpen) return;
        fetchClients();
        const t = setInterval(fetchClients, 5000);
        return () => clearInterval(t);
    }, [isOpen]);

    const timeAgo = (ts: number) => {
        const s = Math.floor((Date.now() - ts) / 1000);
        if (s < 60) return `${s}s ago`;
        const m = Math.floor(s/60);
        if (m < 60) return `${m}m ago`;
        const h = Math.floor(m/60);
        return `${h}h ago`;
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={"Active Clients Monitor"}>
            <div className="space-y-3">
                <div className="text-sm text-gray-600">This read-only view shows clients that recently contacted the Host. Useful before switching to Standalone.</div>
                <div className="mt-3">
                    {loading && <div className="text-xs text-gray-400">Loading…</div>}
                    {!loading && clients.length === 0 && <div className="text-center text-gray-400 py-6">No active clients reported.</div>}
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                        {clients.map((c: any) => (
                            <div key={`${c.clientId || c.ip}-${c.lastSeen}`} className="p-3 bg-white border rounded-lg flex justify-between items-center">
                                <div>
                                    <div className="font-bold">{(c.clientId || c.ip || 'unknown').toString().slice(0,8)}</div>
                                    <div className="text-xs text-gray-500">{c.role || 'client'} • {c.ip || 'N/A'}</div>
                                </div>
                                <div className="text-xs text-gray-500">{timeAgo(new Date(c.lastSeen || Date.now()).getTime())}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </Modal>
    );
};

const SplitBillModal = ({ isOpen, onClose, sale, onSplit }: { isOpen: boolean, onClose: () => void, sale: Sale | null, onSplit: (items: {id: number, qty: number}[]) => void }) => {
    const [sourceItems, setSourceItems] = useState<CartItem[]>([]);
    const [targetItems, setTargetItems] = useState<{id: number, qty: number, name: string, price: number}[]>([]);
    const [moveQty, setMoveQty] = useState<Record<number, number>>({});

    useEffect(() => {
        if (sale && isOpen) {
            setSourceItems([...sale.items]);
            setTargetItems([]);
            setMoveQty({});
        }
    }, [sale, isOpen]);

    const handleMoveToTarget = (item: CartItem) => {
        const qtyToMove = moveQty[item.id] || 1;
        if (qtyToMove > item.qty) return;

        // Remove from Source
        const newSource = sourceItems.map(i => i.id === item.id ? { ...i, qty: i.qty - qtyToMove } : i).filter(i => i.qty > 0);
        setSourceItems(newSource);

        // Add to Target
        const existingTarget = targetItems.find(i => i.id === item.id);
        if (existingTarget) {
            setTargetItems(targetItems.map(i => i.id === item.id ? { ...i, qty: existingTarget.qty + qtyToMove } : i));
        } else {
            setTargetItems([...targetItems, { id: item.id, qty: qtyToMove, name: item.name, price: item.price }]);
        }
        
        setMoveQty({ ...moveQty, [item.id]: 1 });
    };

    const handleMoveToSource = (item: {id: number, qty: number, name: string, price: number}) => {
         const qtyToMove = moveQty[item.id] || 1;
         if (qtyToMove > item.qty) return;

         // Remove from Target
         const newTarget = targetItems.map(i => i.id === item.id ? { ...i, qty: i.qty - qtyToMove } : i).filter(i => i.qty > 0);
         setTargetItems(newTarget);

         // Add to Source
         const existingSource = sourceItems.find(i => i.id === item.id);
         if (existingSource) {
             setSourceItems(sourceItems.map(i => i.id === item.id ? { ...i, qty: existingSource.qty + qtyToMove } : i));
         } else {
             const originalItem = sale?.items.find(i => i.id === item.id);
             if (originalItem) {
                 setSourceItems([...sourceItems, { ...originalItem, qty: qtyToMove }]);
             }
         }
         
         setMoveQty({ ...moveQty, [item.id]: 1 });
    };

    if (!isOpen || !sale) return null;

    const targetTotal = targetItems.reduce((sum, i) => sum + (i.price * i.qty), 0);
    const sourceTotal = sourceItems.reduce((sum, i) => sum + (i.price * i.qty), 0);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Split Bill">
            <div className="flex flex-col h-[600px]">
                <div className="flex-1 grid grid-cols-2 gap-4 overflow-hidden">
                    {/* Source Bill */}
                    <div className="border rounded-xl p-4 flex flex-col bg-gray-50">
                        <h4 className="font-bold text-lg mb-2 text-gray-700">Current Bill</h4>
                        <div className="text-sm text-gray-500 mb-4">Table: {sale.tableName || 'N/A'}</div>
                        <div className="flex-1 overflow-y-auto space-y-2">
                            {sourceItems.map(item => (
                                <div key={item.id} className="bg-white p-3 rounded-lg shadow-sm border flex justify-between items-center">
                                    <div>
                                        <div className="font-bold">{item.name}</div>
                                        <div className="text-xs text-gray-500">Qty: {item.qty}</div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input 
                                            type="number" 
                                            min="1" 
                                            max={item.qty} 
                                            className="w-12 p-1 text-center border rounded text-sm"
                                            value={moveQty[item.id] || 1}
                                            onChange={(e) => setMoveQty({...moveQty, [item.id]: parseInt(e.target.value) || 1})}
                                        />
                                        <button onClick={() => handleMoveToTarget(item)} className="p-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200">
                                            <ChevronRight size={16}/>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-4 pt-4 border-t font-bold text-right text-lg">
                            Remaining: {sourceTotal.toFixed(2)}
                        </div>
                    </div>

                    {/* Target Bill */}
                    <div className="border rounded-xl p-4 flex flex-col bg-blue-50">
                        <h4 className="font-bold text-lg mb-2 text-blue-800">New Split Bill</h4>
                        <div className="text-sm text-blue-600 mb-4">New Order</div>
                        <div className="flex-1 overflow-y-auto space-y-2">
                             {targetItems.length === 0 && <div className="text-center text-gray-400 mt-10">Select items to move</div>}
                             {targetItems.map(item => (
                                <div key={item.id} className="bg-white p-3 rounded-lg shadow-sm border flex justify-between items-center">
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => handleMoveToSource(item)} className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 rotate-180">
                                            <ChevronRight size={16}/>
                                        </button>
                                        <div>
                                            <div className="font-bold">{item.name}</div>
                                            <div className="text-xs text-gray-500">Qty: {item.qty}</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-4 pt-4 border-t font-bold text-right text-lg text-blue-800">
                            Total: {targetTotal.toFixed(2)}
                        </div>
                    </div>
                </div>
                
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={onClose} className="px-6 py-3 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                    <button 
                        onClick={() => onSplit(targetItems)}
                        disabled={targetItems.length === 0}
                        className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <ArrowRightLeft size={20}/> Confirm Split
                    </button>
                </div>
            </div>
        </Modal>
    );
};

const MergeBillModal = ({ isOpen, onClose, pendingSales, onMerge }: { isOpen: boolean, onClose: () => void, pendingSales: Sale[], onMerge: (targetId: number, sourceIds: number[]) => void }) => {
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [targetId, setTargetId] = useState<number | null>(null);

    useEffect(() => {
        if(isOpen) {
            setSelectedIds([]);
            setTargetId(null);
        }
    }, [isOpen]);

    const toggleSelection = (id: number) => {
        if (selectedIds.includes(id)) {
            const newIds = selectedIds.filter(i => i !== id);
            setSelectedIds(newIds);
            if (targetId === id) setTargetId(null);
        } else {
            setSelectedIds([...selectedIds, id]);
        }
    };

    if (!isOpen) return null;

    const selectedSales = pendingSales.filter(s => selectedIds.includes(s.id));

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Merge Tables">
            <div className="flex flex-col h-[500px]">
                <div className="mb-4 text-sm text-gray-500">
                    Select tables to merge together. One table will be the "Target" (Primary) and others will be combined into it.
                </div>
                
                <div className="flex-1 overflow-y-auto border rounded-xl p-2 bg-gray-50">
                    {pendingSales.map(sale => (
                        <div key={`sale-${sale.id}`} 
                            onClick={() => toggleSelection(sale.id)}
                            className={`p-3 mb-2 rounded-lg border cursor-pointer flex justify-between items-center transition-colors ${selectedIds.includes(sale.id) ? 'bg-blue-50 border-blue-500' : 'bg-white border-gray-200 hover:border-blue-300'}`}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`w-5 h-5 rounded border flex items-center justify-center ${selectedIds.includes(sale.id) ? 'bg-blue-600 border-blue-600' : 'border-gray-400'}`}>
                                    {selectedIds.includes(sale.id) && <Check size={12} className="text-white"/>}
                                </div>
                                <div>
                                    <div className="font-bold">{sale.tableName || 'No Table'}</div>
                                    <div className="text-xs text-gray-500">#{sale.receiptNo} • {sale.items.length} items</div>
                                    {(sale as any).queued && <div className="text-xs text-red-600 font-bold">QUEUED - not yet sent to host</div>}
                                    {(sale as any).queuedFinalize && <div className="text-xs text-orange-600 font-bold">FINALIZATION PENDING</div>}
                                </div>
                            </div>
                            <div className="font-bold">
                                {sale.total.toFixed(2)}
                            </div>
                        </div>
                    ))}
                    {pendingSales.length === 0 && <div className="text-center p-10 text-gray-400">No active tables to merge</div>}
                </div>

                <div className="mt-4 p-4 border rounded-xl bg-white shadow-sm">
                    <label className="block text-sm font-bold text-gray-700 mb-2">Target Table (Primary)</label>
                    <select 
                        className="w-full p-2 border rounded-lg"
                        value={targetId || ''}
                        onChange={(e) => setTargetId(Number(e.target.value))}
                        disabled={selectedIds.length < 2}
                    >
                        <option value="">{selectedIds.length < 2 ? 'Select at least 2 tables' : 'Select Target Table'}</option>
                        {selectedSales.map(s => (
                            <option key={`sale-${s.id}`} value={s.id}>{s.tableName} (#{s.receiptNo})</option>
                        ))}
                    </select>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={onClose} className="px-6 py-3 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                    <button 
                        onClick={() => targetId && onMerge(targetId, selectedIds.filter(id => id !== targetId))}
                        disabled={!targetId || selectedIds.length < 2}
                        className="px-6 py-3 rounded-xl font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <ArrowRightLeft size={20}/> Merge Tables
                    </button>
                </div>
            </div>
        </Modal>
    );
};

const Receipt = ({ sale, settings, type = 'bill' }: { sale: Sale | null, settings: AppSettings, type?: 'bill' | 'kitchen' }) => {
  if (!sale) return null;
  const opts = settings.receiptOptions;

  // KITCHEN TICKET LAYOUT
  if (type === 'kitchen') {
      return (
        <div id="receipt-print-area" className="bg-white text-black font-mono p-4 hidden print:block">
            <div className="text-center border-b-2 border-black pb-2 mb-2">
                <h2 className="text-2xl font-bold uppercase">KITCHEN TICKET</h2>
                <div className="text-xl font-bold my-2">
                    {sale.tableName ? `TABLE: ${sale.tableName}` : 'TAKE OUT'}
                </div>
                <div className="flex justify-between text-sm font-bold">
                    <span>#{sale.receiptNo}</span>
                    <span>{new Date(sale.date).toLocaleTimeString()}</span>
                </div>
                {sale.guestCount && <div className="text-left text-sm">Guests: {sale.guestCount}</div>}
            </div>

            <div className="space-y-2 mb-4">
                {sale.items.map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="flex gap-2 items-start">
                        <span className="font-bold text-xl w-8 text-center">{item.qty}</span>
                        <div className="flex-1">
                            <span className="font-bold text-lg block leading-tight">{item.name}</span>
                            {/* Future: Add modifiers/notes here */}
                        </div>
                    </div>
                ))}
            </div>
             
            <div className="border-t-2 border-black pt-2 mt-4">
                <p className="text-center font-bold">SERVER: {sale.cashierName}</p>
                {sale.kitchenNotes && <p className="text-sm mt-2 font-bold uppercase border p-1">{sale.kitchenNotes}</p>}
            </div>
        </div>
      );
  }
  
  // CUSTOMER BILL LAYOUT
  return (
    <div id="receipt-print-area" className="bg-white text-black text-sm p-4 hidden print:block">
      <div className="text-center mb-4">
        {opts.showLogo && settings.storeLogo && <img src={settings.storeLogo} className="h-12 mx-auto mb-2 object-contain" alt="Logo"/>}
        <h1 className="font-bold text-xl uppercase">{settings.storeName}</h1>
        {opts.showAddress && <p className="text-xs text-gray-600">{settings.storeAddress}</p>}
        <div className="mt-2 border-t border-b border-dashed border-gray-300 py-1">
            <p className="text-xs">Receipt: {sale.receiptNo}</p>
            <p className="text-xs">{new Date(sale.date).toLocaleString()}</p>
            <p className="text-xs">Cashier: {sale.cashierName}</p>
            {sale.tableName && <p className="text-xs font-bold">Table: {sale.tableName}</p>}
            {sale.memberName && <p className="text-xs">Member: {sale.memberName}</p>}
            {sale.status === 'void' && <p className="text-xs font-bold text-red-500 uppercase">*** VOIDED ***</p>}
        </div>
      </div>
      
      <table className="w-full text-left mb-4 text-xs">
        <thead>
          <tr className="uppercase border-b border-black">
            <th className="py-1">Item</th>
            <th className="text-right py-1">Qty</th>
            <th className="text-right py-1">Total</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, idx) => {
            // Recalculate price to match logic used in cart
            let usedPrice = item.price;
            if (sale.memberId) {
                 if (item.tier3Qty && item.qty >= item.tier3Qty && item.tier3Price) usedPrice = item.tier3Price;
                 else if (item.tier2Qty && item.qty >= item.tier2Qty && item.tier2Price) usedPrice = item.tier2Price;
                 else if (item.tier1Qty && item.qty >= item.tier1Qty && item.tier1Price) usedPrice = item.tier1Price;
            }
            
            return (
                <tr key={`${item.id}-${idx}`}>
                <td className="py-1 pr-2">
                    <div className="font-medium">{item.name}</div>
                    {usedPrice !== item.price && <div className="text-[10px] italic">Bulk Price Applied</div>}
                </td>
                <td className="text-right py-1 align-top">
                    x{item.qty} <br/>
                    <span className="text-[10px] text-gray-500">@{usedPrice.toFixed(2)}</span>
                </td>
                <td className="text-right py-1 align-top">
                    {settings.currency}{(usedPrice * item.qty).toFixed(2)}
                </td>
                </tr>
            );
          })}
        </tbody>
      </table>
      
      <div className="border-t border-black mb-2"></div>
      
      <div className="flex justify-between text-xs mb-1">
          <span>Subtotal</span>
          <span>{settings.currency}{sale.subtotal.toFixed(2)}</span>
      </div>
      {sale.tax > 0 && (
           <div className="flex justify-between text-xs mb-1">
              <span>Tax / VAT</span>
              <span>{settings.currency}{sale.tax.toFixed(2)}</span>
          </div>
      )}
      {sale.serviceCharge > 0 && (
           <div className="flex justify-between text-xs mb-1">
              <span>Service Charge</span>
              <span>{settings.currency}{sale.serviceCharge.toFixed(2)}</span>
          </div>
      )}
      {sale.discount > 0 && (
          <div className="flex justify-between text-xs mb-1 font-bold">
            <span>Discount {sale.discountReason ? `(${sale.discountReason})` : ''}</span>
            <span>-{settings.currency}{sale.discount.toFixed(2)}</span>
          </div>
      )}

      <div className="flex justify-between font-bold text-lg mt-2 border-t border-dashed border-gray-300 pt-2">
        <span>TOTAL</span>
        <span>{settings.currency}{sale.total.toFixed(2)}</span>
      </div>

      <div className="flex justify-between text-xs mt-1">
          <span>Payment: {sale.paymentMethod}</span>
          <span>Tender: {settings.currency}{sale.amountTendered.toFixed(2)}</span>
      </div>
      
      {sale.paymentReference && (
          <div className="flex justify-between text-xs mt-1">
              <span>Ref #:</span>
              <span className="font-mono">{sale.paymentReference}</span>
          </div>
      )}

      {sale.change > 0 && (
         <div className="flex justify-between text-xs mt-1 font-bold">
            <span>Change</span>
            <span>{settings.currency}{sale.change.toFixed(2)}</span>
        </div>
      )}
      
      {opts.showFooter && (
          <div className="mt-8 text-center text-xs text-gray-500">
            <p>{opts.footerText}</p>
            <div className="mt-2 h-8 bg-black w-2/3 mx-auto"></div>
          </div>
      )}
    </div>
  );
};

const LoginScreen = ({ onLogin, settings, setSettings, setNetworkMode }: { onLogin: (u: User) => void, settings: AppSettings, setSettings: (s: AppSettings) => void, setNetworkMode?: (m: 'standalone'|'host'|'client') => void }) => {
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const users = useMemo(() => db.getUsers(), []);
    const [showNetworkModal, setShowNetworkModal] = useState(false);
    const pinRef = useRef<HTMLInputElement | null>(null);

    const handleLogin = () => {
        const user = db.login(pin);
        if (user) {
            onLogin(user);
        } else {
            setError('Invalid PIN.');
            setPin('');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-6 relative overflow-hidden">
            <div className={`absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(var(--theme-color)_1px,transparent_1px)] [background-size:16px_16px] ${settings.bgPattern !== 'none' ? `pattern-${settings.bgPattern}` : ''}`}></div>
            
            <div className="bg-white/90 backdrop-blur-xl p-8 md:p-12 rounded-3xl shadow-2xl w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-12 border border-white">
                <div className="flex flex-col justify-center items-center md:items-start text-center md:text-left">
                     <div className="mb-6">
                        {settings.storeLogo ? (
                            <img src={settings.storeLogo} className="h-24 object-contain rounded-xl" alt="Store Logo"/>
                        ) : (
                             <div className="w-20 h-20 bg-primary rounded-2xl flex items-center justify-center text-white shadow-xl shadow-primary/30">
                                <Store size={40}/>
                            </div>
                        )}
                     </div>
                     <h1 className="text-4xl font-bold text-gray-900 mb-2">{settings.storeName}</h1>
                     <p className="text-gray-500 text-lg">Point of Sale System</p>
                     
                     <div className="mt-12 hidden md:flex gap-4">
                            {users.map(u => (
                                <div key={`user-${u.id}`} className="flex flex-col items-center">
                                 {u.image ? (
                                     <img src={u.image} className="w-10 h-10 rounded-full border-2 border-white shadow-md object-cover"/>
                                 ) : (
                                     <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center border-2 border-white shadow-md text-gray-500 font-bold">{u.name.charAt(0)}</div>
                                 )}
                                 <span className="text-xs mt-1 text-gray-400">{u.name.split(' ')[0]}</span>
                             </div>
                         ))}
                     </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100 relative">
                    <button title="Configure Connection" onClick={() => setShowNetworkModal(true)} className="absolute top-4 right-4 p-2 rounded hover:bg-gray-100">
                        <Settings size={18} className="text-gray-500"/>
                    </button>
                    <h2 className="text-xl font-bold text-gray-800 mb-6 text-center">Enter Security PIN</h2>
                    <input 
                        type="password" 
                        value={pin}
                        ref={pinRef}
                        onChange={(e) => setPin(e.target.value)}
                        className="w-full text-center text-4xl tracking-widest py-4 mb-6 border-b-2 border-gray-200 focus:border-primary focus:outline-none bg-transparent transition-colors placeholder-gray-200"
                        placeholder="••••"
                        maxLength={4}
                    />
                    {error && <p className="text-red-500 text-center mb-4 text-sm bg-red-50 p-2 rounded-lg">{error}</p>}
                    
                    <div className="grid grid-cols-3 gap-3 mb-4">
                        {[1,2,3,4,5,6,7,8,9].map(n => (
                            <button key={n} onClick={() => setPin(p => p + n)} className="p-4 bg-gray-50 rounded-xl font-bold text-xl hover:bg-gray-100 hover:shadow-md transition-all active:scale-95 text-gray-700">{n}</button>
                        ))}
                        <button onClick={() => setPin('')} className="p-4 bg-red-50 text-red-500 rounded-xl font-bold hover:bg-red-100 transition-all active:scale-95">C</button>
                        <button onClick={() => setPin(p => p + 0)} className="p-4 bg-gray-50 rounded-xl font-bold text-xl hover:bg-gray-100 hover:shadow-md transition-all active:scale-95 text-gray-700">0</button>
                        <button onClick={handleLogin} className="p-4 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark shadow-lg shadow-primary/30 transition-all active:scale-95">→</button>
                    </div>
                </div>
                {/* Network Setup Modal accessible from Login screen */}
                <Modal isOpen={showNetworkModal} onClose={() => { setShowNetworkModal(false); safeFocus(pinRef); }} title="Network / LAN Settings">
                    <div className="p-4">
                        <div className="text-sm text-gray-600 mb-3">Configure Client connection to Host before logging in.</div>
                        <div className="space-y-4">
                            <div>
                                <label className="label">Mode</label>
                                <div className="flex gap-2">
                                    {['standalone','host','client'].map(m => (
                                        <button key={m} onClick={() => { setSettings({ ...settings, networkMode: m as any }); db.saveSettings({ ...settings, networkMode: m as any }); }} className={`px-3 py-1 rounded-lg text-xs font-bold border ${settings.networkMode === m ? 'bg-primary text-white border-primary' : 'bg-white text-gray-500 border-gray-200'}`}>
                                            {m.toUpperCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <LanSection settings={settings} setSettings={(s:any) => { setSettings(s); try { db.saveSettings(s); } catch (e) {} }} setNetworkMode={setNetworkMode} />
                            <div className="flex justify-end gap-2 mt-2">
                                <button onClick={() => { setShowNetworkModal(false); safeFocus(pinRef); }} className="px-4 py-2 rounded border">Done</button>
                            </div>
                        </div>
                    </div>
                </Modal>
            </div>
        </div>
    );
}

const NavBtn = ({icon, label, active, onClick, badge}: any) => (
    <button onClick={onClick} className={`w-full p-3 lg:px-4 rounded-xl flex items-center justify-center lg:justify-start gap-3 transition-all duration-200 mb-1 ${active ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'}`}>
        <span className={`${active ? 'text-white' : 'text-gray-400'}`}>{icon}</span>
        <span className={`hidden lg:block font-medium text-sm ${active ? 'text-white' : ''}`}>{label}</span>
        {badge ? (
            <span className="ml-auto hidden lg:inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white text-xs font-bold">{badge}</span>
        ) : null}
    </button>
);

const HelpView = ({ usersList }: { usersList: User[] }) => (
      <div className="p-8 max-w-4xl mx-auto w-full overflow-y-auto">
          <h1 className="text-3xl font-bold mb-2 text-gray-800">Help Center</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2 mb-4 text-primary">
                      <Users size={24}/>
                      <h2 className="text-lg font-bold text-gray-800">User PINs</h2>
                  </div>
                  <div className="space-y-3 text-sm">
                      {usersList.map(u => (
                          <div key={`user-${u.id}`} className="flex justify-between items-center p-2 bg-gray-50 rounded-lg">
                                <div className="flex items-center gap-2">
                                    {u.image ? <img src={u.image} className="w-6 h-6 rounded-full object-cover"/> : <UserCircle size={16}/>}
                                    <span className="font-medium">{u.name} <span className="text-xs text-gray-400 uppercase">({u.role})</span></span>
                                </div>
                                <span className="font-mono font-bold bg-white px-2 py-1 rounded border">{u.pin}</span>
                           </div>
                      ))}
                  </div>
              </div>
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-center text-center">
                  <FileSpreadsheet size={48} className="mx-auto mb-4 text-orange-500"/>
                  <h2 className="text-lg font-bold text-gray-800 mb-2">Need Manual?</h2>
                      <div className="flex flex-col gap-3 mt-4">
                      <button onClick={handleDownloadSource} className="btn-primary flex items-center justify-center gap-2 w-full">
                          <Download size={18}/> Download Docs
                      </button>
                      <button onClick={handleDownloadReadmeGuide} className="border border-gray-200 px-4 py-3 rounded-lg w-full hover:bg-gray-50 flex items-center justify-center gap-2">
                          <FileSpreadsheet size={16}/> Download Guide (README)
                      </button>
                      <button onClick={() => window.open('/README_UPDATED.md', '_blank')} className="bg-white border border-gray-200 px-4 py-3 rounded-lg w-full hover:bg-gray-50 flex items-center justify-center gap-2">
                          <FileSpreadsheet size={16}/> Open Guide in Browser
                      </button>
                  </div>
                  <div className="mt-6 text-xs text-gray-500">Made by <span className="font-bold text-gray-700">darkeyndyel</span></div>
              </div>
          </div>
      </div>
);

const LanSection = ({ settings, setSettings, setNetworkMode }: { settings: AppSettings, setSettings: (s: AppSettings) => void, setNetworkMode?: (m: 'standalone'|'host'|'client') => void }) => {
    const [serverRunning, setServerRunning] = useState(false);
    const [serverPortInput, setServerPortInput] = useState<number>(settings.network?.hostPort || 3001);
    const [hostAddressInput, setHostAddressInput] = useState<string>(settings.network?.hostAddress || window.location.hostname || '');
    const [clientHostInput, setClientHostInput] = useState<string>(settings.network?.clientHost || '');
    const [clientTestStatus, setClientTestStatus] = useState<string>('');
    const [discovering, setDiscovering] = useState(false);
    const [discoveredHosts, setDiscoveredHosts] = useState<any[]>([]);
    const [showDiscoveryModal, setShowDiscoveryModal] = useState(false);

    useEffect(() => {
        // initialize local inputs from settings
        setServerPortInput(settings.network?.hostPort || 3001);
        setClientHostInput(settings.network?.clientHost || '');

        // If running as a client and no clientHost is configured, try to detect host IP via Electron API
        try {
            const api = (window as any).electronAPI;
            if (settings.networkMode === 'client' && !(settings.network && settings.network.clientHost)) {
                if (api && api.lanInfo) {
                    (async () => {
                        try {
                            const info = await api.lanInfo();
                            const detected = info?.primaryIp || info?.ips?.[0] || window.location.hostname || '';
                            const autoHost = detected ? `http://${detected}:${serverPortInput || 3001}` : '';
                            if (autoHost) {
                                setClientHostInput(autoHost);
                                const s = { ...settings, network: { ...(settings.network || {}), clientHost: autoHost } };
                                setSettings(s as any);
                                try { db.saveSettings(s as any); } catch (e) { }
                            }
                        } catch (e) {
                            // ignore detection errors
                        }
                    })();
                }
            }
        } catch (e) {
            // ignore
        }

        // If running in Electron and in host mode, ask main for LAN info (primary IP)
        const api = (window as any).electronAPI;
        if (settings.networkMode === 'host' && api && api.lanInfo) {
            (async () => {
                try {
                    // start backend and LAN static server when in host mode
                    if (api.backendStart) await api.backendStart();
                    await api.lanStart(settings.network?.hostPort || 3001);
                    const info = await api.lanInfo();
                    // prefer explicit saved hostAddress, otherwise use detected primary IP
                    const detected = info?.primaryIp || info?.ips?.[0] || window.location.hostname || '';
                    setHostAddressInput(settings.network?.hostAddress || detected);
                } catch (e) {
                    // fall back to stored or hostname
                    setHostAddressInput(settings.network?.hostAddress || window.location.hostname || '');
                }
            })();
        } else {
            setHostAddressInput(settings.network?.hostAddress || window.location.hostname || '');
        }
    }, [settings.networkMode, settings.network?.hostPort, settings.network?.hostAddress, settings.network?.clientHost]);

    // If this is the first run (user hasn't chosen a network mode), default to HOST mode
    useEffect(() => {
        try {
            const noted = localStorage.getItem('pos_network_mode_set');
            if (!noted) {
                // mark we've applied a default so we don't slam user preferences repeatedly
                localStorage.setItem('pos_network_mode_set', '1');
                // if user hasn't explicitly set a mode, prefer 'host' for easier LAN setup
                if (!settings.networkMode || settings.networkMode !== 'host') {
                    (async () => {
                        let initialHost = settings.network?.hostAddress || window.location.hostname || '';
                        const api = (window as any).electronAPI;
                        if (api && api.lanInfo) {
                            try {
                                const info = await api.lanInfo();
                                initialHost = info?.primaryIp || info?.ips?.[0] || initialHost;
                            } catch (e) {
                                // ignore
                            }
                        }
                        const s = { ...settings, networkMode: 'host', network: { ...(settings.network || {}), hostAddress: initialHost, hostPort: settings.network?.hostPort || 3001 } };
                        setSettings(s as any);
                        db.saveSettings(s as any);
                    })();
                }
            }
        } catch (e) {
            console.warn('Default network mode check failed', e);
        }
    }, []);

    // Discovery-once: run UDP discovery only when no persisted host exists
    useEffect(() => {
        (async () => {
            try {
                if (settings.networkMode !== 'client') return;
                const currentHost = settings.network?.clientHost || settings.network?.hostAddress;
                if (currentHost) return; // already configured, do not run discovery

                // If running inside Electron, attempt UDP discovery once
                const api = (window as any).electronAPI;
                if (!api || typeof api.discoverHosts !== 'function') return;

                const replies = await api.discoverHosts({ timeout: 2000 });
                if (Array.isArray(replies) && replies.length > 0) {
                    const r = replies[0];
                    const addr = (r && r._from && r._from.address) || r && r.address || null;
                    const port = (r && r._from && r._from.port) || r && r.port || (settings.network?.hostPort || 3001);
                    if (addr) {
                        const hostUrl = `http://${addr}:${port}`;
                        const newSettings = { ...settings, network: { ...(settings.network || {}), clientHost: hostUrl, hostAddress: addr, hostPort: port } };
                        setSettings(newSettings);
                        db.saveSettings(newSettings);
                    }
                }
            } catch (e) {
                // ignore discovery errors; UI may provide manual rediscover
            }
        })();
    }, [settings.networkMode]);

    // Expose a manual reset function to allow Rediscover Host from UI/actions
    (window as any).resetLanDiscovery = () => {
        try {
            const s = db.getSettings();
            const ns = { ...s, network: { ...(s.network || {}), clientHost: '', hostAddress: '', hostPort: 0 } };
            db.saveSettings(ns);
            setSettings(ns);
            setClientRegistered(false);
            setRegistrationError(null);
        } catch (e) {
            console.warn('resetLanDiscovery failed', e);
        }
    };

    // Toast state for non-blocking notifications (copy URL etc.)
    const [toastMsg, setToastMsg] = useState<string>('');
    const [showToast, setShowToast] = useState(false);
    const showTemporaryToast = (msg: string, ms = 2500) => {
        try { setToastMsg(msg); setShowToast(true); } catch (e) {}
        setTimeout(() => { setShowToast(false); setToastMsg(''); }, ms);
    };

    const startHost = async () => {
        const api = (window as any).electronAPI;
        if (!api || !api.lanStart) { alert('LAN server not available in browser mode'); return; }
        // Start backend API when starting host from Electron
        if (api.backendStart) await api.backendStart();
        const res = await api.lanStart(serverPortInput);
        setServerRunning(!!res?.running);
        const s = { ...settings, network: { ...(settings.network || {}), hostPort: serverPortInput } };
        setSettings(s);
        db.saveSettings(s);
    };

    const stopHost = async () => {
        const api = (window as any).electronAPI;
        if (!api || !api.lanStop) return;
        // stop backend API as well when stopping host
        if (api.backendStop) await api.backendStop();
        const res = await api.lanStop();
        setServerRunning(!res || !!res.running);
    };

    const hostUrl = hostAddressInput ? `http://${hostAddressInput}:${serverPortInput}` : '';
    const [showQr, setShowQr] = useState(false);

    const QrModal = ({ isOpen, url, onClose }: any) => {
        const [qrData, setQrData] = useState<string | null>(null);
        useEffect(() => {
            let mounted = true;
            (async () => {
                try {
                    if (!isOpen) return;
                    if (!url) { setQrData(null); return; }
                    // prefer local QR generation
                    try {
                        const dataUrl = await QRCode.toDataURL(url, { width: 520, margin: 1 });
                        if (mounted) setQrData(dataUrl);
                    } catch (err) {
                        // fallback to remote generator if local fails
                        const encoded = encodeURIComponent(url || '');
                        const fallback = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encoded}`;
                        if (mounted) setQrData(fallback);
                    }
                } catch (e) { if (mounted) setQrData(null); }
            })();
            return () => { mounted = false; };
        }, [isOpen, url]);

        if (!isOpen) return null;
        return (
            <Modal isOpen={isOpen} onClose={onClose} title="Host QR Code">
                <div className="flex flex-col items-center gap-4">
                    {qrData ? (
                        <img src={qrData} alt="QR" className="w-64 h-64 bg-white p-2 rounded-lg"/>
                    ) : (
                        <div className="w-64 h-64 flex items-center justify-center bg-gray-100 rounded-lg">Unable to generate QR</div>
                    )}
                    <div className="flex gap-2">
                        <button onClick={() => { try { navigator.clipboard.writeText(url || ''); (window as any).showPosToast('Host URL copied'); } catch { (window as any).showPosToast('Copy failed'); } }} className="btn-primary">Copy link</button>
                        <a href={url} target="_blank" rel="noreferrer" className="px-4 py-2 bg-white border rounded">Open</a>
                    </div>
                </div>
            </Modal>
        );
    };

    return (
        <div className="space-y-6">
            {settings.networkMode === 'host' && (
                <>
                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                        <div className="flex items-center gap-2 mb-2">
                            <Wifi size={16} className="text-primary"/>
                            <span className="font-bold">Host URL</span>
                        </div>
                            <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <input className="input flex-1" value={hostUrl} readOnly />
                                <button onClick={() => { try { navigator.clipboard.writeText(hostUrl); (window as any).showPosToast('Host URL copied'); } catch { try { (window as any).electronAPI?.writeClipboard?.(hostUrl); (window as any).showPosToast('Host URL copied'); } catch { (window as any).showPosToast('Copy failed'); } } } } className="px-2 py-1 text-xs bg-gray-100 rounded border">Copy URL</button>
                                <button onClick={() => setShowQr(true)} className="px-2 py-1 text-xs bg-white border rounded">Show QR</button>
                            </div>
                            <p className="text-xs text-gray-500">Provide this URL to client PCs (no automatic discovery is performed).</p>
                            <div className="mt-2 text-xs text-gray-600 bg-gray-50 p-3 rounded">
                                <strong>Database Sharing:</strong> When this PC is Host, it runs the API and owns the authoritative database. Tellers (browser or Electron clients) must connect to this URL to read/write data — the Host processes all writes so there is a single source of truth. Clients should not rely on local-only persistence for authoritative data.
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-white rounded-xl border">
                            <label className="label">Host Address (editable)</label>
                            <div className="flex gap-2">
                                <input className="input flex-1" value={hostAddressInput} onChange={e => setHostAddressInput(e.target.value)} placeholder="e.g. 192.168.1.10 or my-host.local" />
                                <button onClick={async () => {
                                    const api = (window as any).electronAPI;
                                    if (api && api.lanInfo) {
                                        try {
                                            const info = await api.lanInfo();
                                            const detected = info?.primaryIp || info?.ips?.[0] || window.location.hostname || '';
                                            if (detected) {
                                                setHostAddressInput(detected);
                                                setClientTestStatus('Detected IP copied');
                                            } else {
                                                setClientTestStatus('No IP detected');
                                            }
                                        } catch (e) { setClientTestStatus('Detect failed'); }
                                    } else {
                                        // fallback: use hostname
                                        const detected = window.location.hostname || '';
                                        if (detected) { setHostAddressInput(detected); setClientTestStatus('Hostname used'); } else { setClientTestStatus('No detector'); }
                                    }
                                }} className="px-3 py-2 bg-white border rounded">Detect</button>
                            </div>
                            <label className="label mt-3">Host Port</label>
                            <input type="number" className="input" value={serverPortInput} onChange={e => setServerPortInput(parseInt(e.target.value) || 3001)}/>
                            <div className="flex gap-2 mt-3">
                                <button onClick={startHost} className="btn-primary flex-1">{serverRunning ? 'Restart Host' : 'Start Host'}</button>
                                <button onClick={stopHost} className="px-3 py-2 bg-red-50 text-red-600 rounded-lg border">Stop</button>
                            </div>
                        </div>
                        <div className="p-4 bg-white rounded-xl border">
                            <div className="text-xs text-gray-500">Enter your machine's reachable IP or hostname above. Other PCs must use that address.</div>
                            <div className="text-xs text-gray-500 mt-2">No automatic host discovery is performed; use the Host URL textbox.</div>
                        </div>
                    </div>

                    <button onClick={() => { db.saveSettings({ ...settings, network: { ...(settings.network || {}), hostPort: serverPortInput, hostAddress: hostAddressInput } }); alert('Saved'); }} className="btn-primary w-full">Save Network Settings</button>
                </>
            )}
            {settings.networkMode === 'client' && (
                <>
                    <div className="p-4 bg-white rounded-xl border">
                        <label className="label">Host URL</label>
                        <div className="flex gap-2">
                                <input className="input flex-1" placeholder="http://HOST_IP:PORT" value={clientHostInput} onChange={e => setClientHostInput(e.target.value)}/>
                                <div className="flex flex-col gap-2">
                                    <div className="flex gap-2">
                                        <button onClick={async () => {
                                            // Paste from clipboard into input (helps when copying from another machine/browser)
                                            try {
                                                const txt = await navigator.clipboard.readText();
                                                if (txt) {
                                                    setClientHostInput(txt.trim());
                                                    setClientTestStatus('Pasted from clipboard');
                                                } else {
                                                    setClientTestStatus('Clipboard empty');
                                                }
                                            } catch (err) {
                                                setClientTestStatus('Clipboard not available');
                                            }
                                        }} className="px-2 py-1 bg-white border rounded text-xs">Paste</button>
                                                        <button onClick={async () => {
                                                            try {
                                                                if (typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus()) {
                                                                    setClientTestStatus('Copy failed: document not focused');
                                                                    return;
                                                                }
                                                                if (navigator && (navigator as any).clipboard && typeof (navigator as any).clipboard.writeText === 'function') {
                                                                    await (navigator as any).clipboard.writeText(clientHostInput || '');
                                                                    setClientTestStatus('Copied');
                                                                } else {
                                                                    setClientTestStatus('Copy not supported');
                                                                }
                                                            } catch (err) {
                                                                setClientTestStatus('Copy failed');
                                                            }
                                                        }} className="px-2 py-1 bg-white border rounded text-xs">Copy</button>
                                        <button onClick={() => { setClientHostInput('http://localhost:3001'); setClientTestStatus('Set to localhost'); }} className="px-2 py-1 bg-white border rounded text-xs">Use localhost</button>
                                        <button
                                            onClick={async () => {
                                                const api = (window as any).electronAPI;
                                                if (!api || !api.discoverHosts) {
                                                    (window as any).showPosToast?.('LAN discovery only works in Electron desktop');
                                                    return;
                                                }
                                                try {
                                                    setDiscovering(true);
                                                    setDiscoveredHosts([]);
                                                    (window as any).showPosToast?.('Searching for Hosts...');
                                                    const hosts = await api.discoverHosts({ timeout: 2000 });
                                                    setDiscovering(false);
                                                    if (!hosts || hosts.length === 0) {
                                                        (window as any).showPosToast?.('No Hosts detected — please enter Host URL manually.');
                                                        return;
                                                    }
                                                    if (hosts.length === 1) {
                                                        const h = hosts[0];
                                                        setClientHostInput(h.hostUrl || (h.ips && h.ips[0] ? `http://${h.ips[0]}:3001` : ''));
                                                        (window as any).showPosToast?.(`Host detected and selected: ${h.hostUrl || h.ips?.[0]}`);
                                                    } else {
                                                        setDiscoveredHosts(hosts);
                                                        setShowDiscoveryModal(true);
                                                    }
                                                } catch (err) {
                                                    console.error('Discovery failed', err);
                                                    setDiscovering(false);
                                                    (window as any).showPosToast?.('Discovery failed — see console');
                                                }
                                            }}
                                            className="px-2 py-1 bg-white border rounded text-xs"
                                            disabled={discovering}
                                            title={(!(window as any).electronAPI || !(window as any).electronAPI.discoverHosts) ? 'LAN discovery only works in Electron desktop' : 'Auto Discover Hosts on LAN'}
                                        >
                                            {discovering ? 'Searching…' : 'Auto Discover'}
                                        </button>
                                    </div>
                                    <button onClick={async () => {
                                        const url = clientHostInput ? clientHostInput.replace(/\/$/, '') : '';
                                        if (!url) { setClientTestStatus('Empty URL'); return; }
                                        setClientTestStatus('Testing...');
                                        try {
                                            const controller = new AbortController();
                                            const id = setTimeout(() => controller.abort(), 4000);
                                            const res = await fetch(url + '/api/health', { signal: controller.signal });
                                            clearTimeout(id);
                                            if (res.ok) {
                                                const body = await res.json();
                                                if (body?.code === 'SERVER_STANDALONE' || body?.networkMode === 'standalone' || body?.isAuthoritative === false) {
                                                    setClientTestStatus('Standalone (server rejecting writes)');
                                                } else {
                                                    setClientTestStatus('OK');
                                                }
                                            } else if (res.status === 423) {
                                                const body = await res.json().catch(() => ({}));
                                                setClientTestStatus(body?.message || 'Standalone (server rejecting writes)');
                                            } else {
                                                setClientTestStatus('Unhealthy');
                                            }
                                        } catch (e) {
                                            setClientTestStatus('Failed');
                                        }
                                    }} className="px-3 py-2 bg-gray-100 rounded border">Test</button>
                                </div>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">Enter the Host URL provided by the administrator.</p>
                        {clientTestStatus && <div className="text-xs mt-2">Status: <span className="font-bold">{clientTestStatus}</span></div>}
                    
                    {/* Discovery modal for selecting from multiple discovered hosts */}
                    <Modal isOpen={showDiscoveryModal} onClose={() => setShowDiscoveryModal(false)} title="Discovered Hosts">
                        <div className="space-y-3">
                            {discoveredHosts.length === 0 && <div className="text-sm text-gray-500">No hosts found.</div>}
                            {discoveredHosts.map((h: any, idx: number) => (
                                <div key={idx} className="p-3 border rounded-lg flex justify-between items-center">
                                    <div>
                                        <div className="font-bold">{h.hostUrl || (h.ips && h.ips[0]) || 'Unknown'}</div>
                                        <div className="text-xs text-gray-500">IPs: {(h.ips || []).join(', ')}</div>
                                        <div className="text-xs text-gray-500">pid: {h.pid} • {new Date(h.ts || Date.now()).toLocaleString()}</div>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <button onClick={() => {
                                            const url = h.hostUrl || (h.ips && h.ips[0] ? `http://${h.ips[0]}:3001` : '');
                                            setClientHostInput(url);
                                            setShowDiscoveryModal(false);
                                            (window as any).showPosToast?.(`Selected ${url}`);
                                        }} className="px-3 py-2 bg-blue-600 text-white rounded">Select</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Modal>
                    </div>
                    <button onClick={() => { 
                        const newSettings = { ...settings, network: { ...(settings.network || {}), clientHost: clientHostInput, hostAddress: hostAddressInput } };
                        setSettings(newSettings);
                        try { db.saveSettings(newSettings); } catch (e) {}
                        // Ensure app switches to CLIENT mode when saving a pasted URL
                        try { setNetworkMode && setNetworkMode('client'); } catch (e) {}
                        alert('Saved and set to CLIENT mode');
                    }} className="btn-primary w-full">Save Network Settings</button>
                </>
            )}
            {settings.networkMode === 'standalone' && (
                <div className="p-4 bg-white rounded-xl border">
                    <p className="text-sm text-gray-600">No network required. This PC runs independently.</p>
                    <button onClick={() => { db.saveSettings(settings); alert('Saved'); }} className="btn-primary w-full mt-4">Save Network Settings</button>
                </div>
            )}
        </div>
    );
};

const SettingsView = ({ 
    settings, setSettings, settingsTab, setSettingsTab, 
    usersList, setEditingUser, setShowTestScanner, onStoreLogoUpload, handleTestPrint,
    user,
    setNetworkMode
}: any) => {

    const [newPaymentMethod, setNewPaymentMethod] = useState('');

        // Audit log / Data tab state (minimal, used by Audit Log UI)
        const [auditLogs, setAuditLogs] = useState<any[]>(() => db.getAuditLogs());
        const [filteredAuditLogs, setFilteredAuditLogs] = useState<any[]>(auditLogs);
        const [auditFilterMember, setAuditFilterMember] = useState<string>('');
        const [auditFilterActor, setAuditFilterActor] = useState<string>('');
        const [auditDateFrom, setAuditDateFrom] = useState<string>('');
        const [auditDateTo, setAuditDateTo] = useState<string>('');
        const [showClearAuditModal, setShowClearAuditModal] = useState<boolean>(false);
        const [showBackfillConfirm, setShowBackfillConfirm] = useState<boolean>(false);

        const refreshAuditLogs = () => {
            try {
                const logs = db.getAuditLogs();
                setAuditLogs(logs);
                setFilteredAuditLogs(logs);
            } catch (e) { setAuditLogs([]); setFilteredAuditLogs([]); }
        };

        useEffect(() => {
            // Apply simple client-side filters
            try {
                let logs = db.getAuditLogs();
                if (auditFilterMember) logs = logs.filter((l:any) => (l.memberName || l.memberId || '').toString().toLowerCase().includes(auditFilterMember.toLowerCase()));
                if (auditFilterActor) logs = logs.filter((l:any) => (l.actorName || '').toString().toLowerCase().includes(auditFilterActor.toLowerCase()));
                if (auditDateFrom) {
                    const from = new Date(auditDateFrom);
                    logs = logs.filter((l:any) => new Date(l.timestamp) >= from);
                }
                if (auditDateTo) {
                    const to = new Date(auditDateTo); to.setHours(23,59,59,999);
                    logs = logs.filter((l:any) => new Date(l.timestamp) <= to);
                }
                setFilteredAuditLogs(logs);
            } catch (e) { /* noop */ }
        }, [auditFilterMember, auditFilterActor, auditDateFrom, auditDateTo]);

        const exportAuditLogsCSV = () => {
            try {
                const logs = filteredAuditLogs.length ? filteredAuditLogs : db.getAuditLogs();
                const rows = logs.map((l:any) => ([l.timestamp, l.action, l.actorName || '', l.memberName || l.memberId || '', l.previousPoints || '']).join(','));
                const csv = ['Timestamp,Action,Actor,Member,Details', ...rows].join('\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.href = url; a.download = `audit_log_${new Date().toISOString().slice(0,10)}.csv`; document.body.appendChild(a); a.click(); document.body.removeChild(a);
            } catch (e) { console.error(e); }
        };

        const exportAuditLogsXLSX = () => {
            try {
                const logs = filteredAuditLogs.length ? filteredAuditLogs : db.getAuditLogs();
                // @ts-ignore
                const ws = XLSX.utils.json_to_sheet(logs.map((l:any) => ({ timestamp: l.timestamp, action: l.action, actor: l.actorName || '', member: l.memberName || l.memberId || '', details: l.previousPoints || '' })));
                // @ts-ignore
                const wb = XLSX.utils.book_new();
                // @ts-ignore
                XLSX.utils.book_append_sheet(wb, ws, 'Audit');
                // @ts-ignore
                XLSX.writeFile(wb, `audit_log_${new Date().toISOString().slice(0,10)}.xlsx`);
            } catch (e) { console.error(e); }
        };

    const handleBackup = () => {
        const data = {
            settings: localStorage.getItem('pos_settings'),
            products: localStorage.getItem('pos_products'),
            sales: localStorage.getItem('pos_sales'),
            members: localStorage.getItem('pos_members'),
            users: localStorage.getItem('pos_users'),
            timestamp: new Date().toISOString()
        };
        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `APS_Backup_${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!confirm("WARNING: This will overwrite all current data (Products, Sales, Settings). Continue?")) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target?.result as string);
                if (data.settings) localStorage.setItem('pos_settings', data.settings);
                if (data.products) localStorage.setItem('pos_products', data.products);
                if (data.sales) localStorage.setItem('pos_sales', data.sales);
                if (data.members) localStorage.setItem('pos_members', data.members);
                if (data.users) localStorage.setItem('pos_users', data.users);
                alert("System restored successfully. The app will now reload.");
                window.location.reload();
            } catch (err) {
                alert("Invalid backup file.");
                console.error(err);
            }
        };
        reader.readAsText(file);
    };

    const handleFactoryReset = () => {
        if (confirm("DANGER: This will delete ALL data including sales history. Are you sure?")) {
            if (confirm("Double Check: This action cannot be undone. Reset now?")) {
                localStorage.clear();
                window.location.reload();
            }
        }
    };

    const handleAddPaymentMethod = () => {
        if(newPaymentMethod && !settings.paymentMethods.includes(newPaymentMethod)) {
            setSettings({
                ...settings,
                paymentMethods: [...settings.paymentMethods, newPaymentMethod]
            });
            setNewPaymentMethod('');
        }
    }

    const removePaymentMethod = (method: string) => {
        if (settings.paymentMethods.length <= 1) {
            alert("Must have at least one payment method.");
            return;
        }
        setSettings({
            ...settings,
            paymentMethods: settings.paymentMethods.filter((m: string) => m !== method)
        });
    }

    const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>, method: string) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const res = reader.result as string;
                setSettings({
                    ...settings,
                    paymentQrCodes: {
                        ...settings.paymentQrCodes,
                        [method]: res
                    }
                });
            }
            reader.readAsDataURL(file);
        }
    }

    return (
      <div className="flex h-full bg-gray-50 rounded-2xl overflow-hidden border border-gray-100">
          {/* Settings Sidebar */}
          <div className="w-64 bg-white border-r p-6">
              <h2 className="text-xl font-bold mb-6">Settings</h2>
              <div className="space-y-2">
                  <button onClick={() => setSettingsTab('general')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${settingsTab === 'general' ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-gray-50 text-gray-600'}`}>
                      <Store size={18}/> General
                  </button>
                   <button onClick={() => setSettingsTab('receipt')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${settingsTab === 'receipt' ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-gray-50 text-gray-600'}`}>
                      <ReceiptIcon size={18}/> Receipt & Print
                  </button>
                  <button onClick={() => setSettingsTab('users')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${settingsTab === 'users' ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-gray-50 text-gray-600'}`}>
                      <Users size={18}/> User Management
                  </button>
                  <button onClick={() => setSettingsTab('data')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${settingsTab === 'data' ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-gray-50 text-gray-600'}`}>
                      <Database size={18}/> System & Data
                  </button>
                  <button onClick={() => setSettingsTab('network')} className={`w-full text-left p-3 rounded-lg flex items-center gap-3 ${settingsTab === 'network' ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-gray-50 text-gray-600'}`}>
                      <Wifi size={18}/> Network & LAN
                  </button>
              </div>
          </div>

          {/* Settings Content */}
          <div className="flex-1 p-8 overflow-y-auto bg-gray-50">
              {settingsTab === 'general' && (
                  <div className="max-w-2xl bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                      <h3 className="text-lg font-bold mb-6 text-gray-800">Store Branding & Appearance</h3>
                      <div className="space-y-4">
                          
                          {/* Appearance Toggles */}
                          <div className="grid grid-cols-2 gap-4 mb-6">
                              <div className={`p-4 rounded-xl border cursor-pointer flex items-center justify-between ${settings.darkMode ? 'bg-gray-800 text-white border-gray-700' : 'bg-gray-100 border-gray-200'}`} onClick={() => setSettings({...settings, darkMode: !settings.darkMode})}>
                                  <div className="flex items-center gap-2">
                                      {settings.darkMode ? <Moon size={20}/> : <Sun size={20}/>}
                                      <span className="font-bold">Dark Mode</span>
                                  </div>
                                  <div className={`w-10 h-5 rounded-full relative transition-colors ${settings.darkMode ? 'bg-primary' : 'bg-gray-300'}`}>
                                      <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${settings.darkMode ? 'left-6' : 'left-1'}`}></div>
                                  </div>
                              </div>
                              <div className="p-4 rounded-xl border border-gray-200 bg-white">
                                  <label className="label flex items-center gap-2"><LayoutTemplate size={12}/> Layout Style</label>
                                  <select className="input mt-1" value={settings.layoutStyle} onChange={e => setSettings({...settings, layoutStyle: e.target.value as any})}>
                                      <option value="modern">Modern (Floating)</option>
                                      <option value="classic">Classic (Full Width)</option>
                                  </select>
                              </div>
                          </div>

                           <div>
                                <label className="label flex items-center gap-2"><PaintBucket size={12}/> Theme Accent</label>
                                <div className="flex gap-3 flex-wrap mb-4">
                                    {Object.entries(THEMES).map(([key, val]: any) => (
                                        <button 
                                            key={key}
                                            onClick={() => {
                                                setSettings({...settings, theme: key});
                                                applyTheme(key, settings.darkMode);
                                            }}
                                            className={`w-8 h-8 rounded-full shadow-sm ring-2 ring-offset-2 ${settings.theme === key ? 'ring-gray-400 scale-110' : 'ring-transparent'}`}
                                            style={{backgroundColor: val.color}}
                                            title={val.name}
                                        />
                                    ))}
                                </div>
                                
                                <label className="label">Background Pattern</label>
                                <div className="flex gap-2 mt-2">
                                    {['none', 'dots', 'grid', 'waves'].map(p => (
                                        <button key={p} onClick={() => setSettings({...settings, bgPattern: p as any})} className={`px-3 py-1 rounded-lg text-xs font-bold border ${settings.bgPattern === p ? 'bg-primary text-white border-primary' : 'bg-white text-gray-500 border-gray-200'}`}>
                                            {p.toUpperCase()}
                                        </button>
                                    ))}
                                </div>
                            </div>

                          <div className="mt-4">
                              <label className="label flex items-center gap-2"><Banknote size={12}/> Currency</label>
                              <select className="input mt-1" value={settings.currency} onChange={e=>setSettings({...settings, currency: e.target.value})}>
                                <option value="₱">₱ Philippine Peso</option>
                                <option value="$">$ US Dollar</option>
                                <option value="€">€ Euro</option>
                                <option value="£">£ British Pound</option>
                                <option value="¥">¥ Japanese Yen</option>
                                <option value="₹">₹ Indian Rupee</option>
                                <option value="Rp">Rp Indonesian Rupiah</option>
                                <option value="RM">RM Malaysian Ringgit</option>
                                <option value="฿">฿ Thai Baht</option>
                                <option value="₫">₫ Vietnamese Dong</option>
                              </select>
                          </div>

                          <hr className="my-6"/>

                          <div>
                              <label className="label">Store Name</label>
                              <input className="input" value={settings.storeName} onChange={e=>setSettings({...settings, storeName:e.target.value})}/>
                          </div>
                          <div>
                              <label className="label">Store Address (For Receipt)</label>
                              <input className="input" value={settings.storeAddress} onChange={e=>setSettings({...settings, storeAddress:e.target.value})}/>
                          </div>
                          <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
                              <div className="w-20 h-20 bg-white rounded-lg border flex items-center justify-center overflow-hidden">
                                  {settings.storeLogo ? <img src={settings.storeLogo} className="w-full h-full object-contain"/> : <Store className="text-gray-300"/>}
                              </div>
                              <div>
                                  <label className="label">Store Logo</label>
                                  <label className="cursor-pointer bg-white border border-gray-300 hover:border-primary text-gray-700 px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-all inline-block">
                                      Upload New Logo
                                      <input type="file" accept="image/*" hidden onChange={onStoreLogoUpload}/>
                                  </label>
                              </div>
                          </div>
                           
                           <hr className="my-6"/>
                           
                           <div>
                               <h3 className="font-bold text-gray-800 mb-2">Payment Methods & QR Codes</h3>
                               <p className="text-xs text-gray-500 mb-4">Upload QR codes for e-wallets (GCash, Maya) so customers can scan them at checkout.</p>
                               <div className="space-y-4 mb-4">
                                   {settings.paymentMethods.map((method: string) => (
                                       <div key={method} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                                           <div className="flex items-center gap-3">
                                               <span className="font-bold">{method}</span>
                                               {settings.paymentQrCodes?.[method] && <div className="relative group"><QrCode size={16} className="text-green-500"/><span className="absolute bottom-full left-1/2 -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded mb-1 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">QR Code Uploaded</span></div>}
                                           </div>
                                           <div className="flex gap-2">
                                               <label className="px-2 py-1 text-xs bg-white border rounded cursor-pointer hover:bg-gray-50">
                                                   {settings.paymentQrCodes?.[method] ? 'Change QR' : 'Upload QR'}
                                                   <input type="file" accept="image/*" hidden onChange={(e) => handleQrUpload(e, method)}/>
                                               </label>
                                               <button onClick={() => removePaymentMethod(method)} className="text-red-400 hover:text-red-600 p-1"><X size={16}/></button>
                                           </div>
                                       </div>
                                   ))}
                               </div>
                               <div className="flex gap-2">
                                   <input className="input" placeholder="Add e.g. GCash, Maya" value={newPaymentMethod} onChange={e => setNewPaymentMethod(e.target.value)}/>
                                   <button onClick={handleAddPaymentMethod} className="btn-primary whitespace-nowrap"><Plus size={16}/></button>
                               </div>
                           </div>

                          <button onClick={()=>{db.saveSettings(settings); alert('Saved')}} className="btn-primary mt-4 w-full">Save General Settings</button>
                      </div>
                  </div>
              )}
              
              {settingsTab === 'receipt' && (
                   <div className="max-w-2xl bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6">
                       <h3 className="text-lg font-bold mb-4 text-gray-800">Receipt Configuration</h3>
                       
                       <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
                          <div>
                              <h4 className="font-bold text-gray-800">Auto Print Receipt</h4>
                              <p className="text-xs text-gray-500">Automatically open print dialog after sale completion</p>
                          </div>
                          <button 
                            onClick={() => setSettings({...settings, autoPrint: !settings.autoPrint})}
                            className={`w-12 h-6 rounded-full transition-colors relative ${settings.autoPrint ? 'bg-primary' : 'bg-gray-300'}`}
                          >
                              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.autoPrint ? 'left-7' : 'left-1'}`}></div>
                          </button>
                       </div>
                       
                       <div className="grid grid-cols-2 gap-6">
                            <div>
                               <label className="label">Tax Rate (%)</label>
                               <input type="number" className="input" value={settings.taxRate} onChange={e => setSettings({...settings, taxRate: parseFloat(e.target.value) || 0})} placeholder="0"/>
                               <p className="text-xs text-gray-400 mt-1">Leave 0 to disable VAT/Tax</p>
                           </div>
                            <div>
                               <label className="label">Service Charge (%)</label>
                               <input type="number" className="input" value={settings.serviceChargeRate} onChange={e => setSettings({...settings, serviceChargeRate: parseFloat(e.target.value) || 0})} placeholder="0"/>
                               <p className="text-xs text-gray-400 mt-1">Applied to subtotal</p>
                           </div>
                       </div>

                       <div className="space-y-3">
                           <label className="label">Display Options</label>
                           <label className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                               <input type="checkbox" checked={settings.receiptOptions?.showLogo} onChange={e => setSettings({...settings, receiptOptions: {...settings.receiptOptions, showLogo: e.target.checked}})}/>
                               <span className="text-sm">Show Logo</span>
                           </label>
                           <label className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                               <input type="checkbox" checked={settings.receiptOptions?.showAddress} onChange={e => setSettings({...settings, receiptOptions: {...settings.receiptOptions, showAddress: e.target.checked}})}/>
                               <span className="text-sm">Show Store Address</span>
                           </label>
                           <label className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                               <input type="checkbox" checked={settings.receiptOptions?.showFooter} onChange={e => setSettings({...settings, receiptOptions: {...settings.receiptOptions, showFooter: e.target.checked}})}/>
                               <span className="text-sm">Show Footer Message</span>
                           </label>
                           {settings.receiptOptions?.showFooter && (
                               <input className="input mt-2" placeholder="Footer Message" value={settings.receiptOptions?.footerText} onChange={e => setSettings({...settings, receiptOptions: {...settings.receiptOptions, footerText: e.target.value}})}/>
                           )}
                       </div>
                       
                       <div className="flex gap-4 mt-6">
                           <button onClick={()=>{db.saveSettings(settings); alert('Saved')}} className="btn-primary flex-1">Save Receipt Settings</button>
                           <button onClick={handleTestPrint} className="px-4 py-2 bg-gray-800 text-white rounded-lg font-medium hover:bg-gray-900 flex items-center gap-2"><Printer size={16}/> Test Print</button>
                       </div>
                   </div>
              )}
              
              {settingsTab === 'network' && (
                  <div className="max-w-2xl bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6">
                      <div className="mb-4">
                          <label className="label">Mode</label>
                          <div className="flex gap-2 mt-2">
                              {['standalone','host','client'].map(m => (
                                  <button 
                                    key={m} 
                                    onClick={() => setNetworkMode(m as any)} 
                                    disabled={!user || user.role !== 'admin'}
                                    className={`px-3 py-1 rounded-lg text-xs font-bold border ${settings.networkMode === m ? 'bg-primary text-white border-primary' : 'bg-white text-gray-500 border-gray-200'} ${(!user || user.role !== 'admin') ? 'opacity-60 cursor-not-allowed' : ''}`}>
                                      {m.toUpperCase()}
                                  </button>
                              ))}
                          </div>
                      </div>
                      <LanSection settings={settings} setSettings={setSettings} setNetworkMode={setNetworkMode}/>
                  </div>
              )}

              {settingsTab === 'users' && (
                  <div className="space-y-6">
                      <div className="flex justify-between items-center">
                          <h3 className="text-lg font-bold text-gray-800">Team Members</h3>
                          <p className="text-sm text-gray-500">Manage access and profiles</p>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {usersList.map((u: User) => (
                              <div key={`user-${u.id}`} className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center text-center group relative hover:shadow-md transition-all">
                                  <button onClick={() => setEditingUser(u)} className="absolute top-2 right-2 p-2 text-gray-400 hover:text-primary hover:bg-blue-50 rounded-full"><Settings size={16}/></button>
                                  <div className="w-20 h-20 rounded-full bg-gray-100 mb-4 overflow-hidden border-2 border-white shadow-sm">
                                      {u.image ? (
                                          <img src={u.image} className="w-full h-full object-cover"/>
                                      ) : (
                                          <div className="w-full h-full flex items-center justify-center text-gray-400"><UserCircle size={40}/></div>
                                      )}
                                  </div>
                                  <h4 className="font-bold text-gray-900">{u.name}</h4>
                                  <span className="text-xs uppercase tracking-wider font-bold text-gray-500 mt-1">{u.role}</span>
                                  <div className="mt-4 bg-gray-50 px-3 py-1 rounded text-sm font-mono text-gray-600">PIN: {u.pin}</div>
                              </div>
                          ))}
                      </div>
                  </div>
              )}

              {settingsTab === 'data' && (
                  <div className="max-w-2xl space-y-6">
                      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                           <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Monitor size={20}/> System Mode</h3>
                           <div className="grid grid-cols-2 gap-4 mb-6">
                               <button 
                                  onClick={() => { if (BUILD_MODE === 'retail') setSettings({...settings, appMode: 'retail'}) }}
                                  className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${settings.appMode === 'retail' ? 'border-primary bg-blue-50 text-primary' : 'border-gray-100 hover:border-gray-200'}`}
                               >
                                   <Store size={32}/>
                                   <span className="font-bold">Retail Mode</span>
                                   <span className="text-xs text-center opacity-70">Standard Point of Sale. Scan, Pay, Done.</span>
                               </button>
                               <button 
                                  onClick={() => { if (BUILD_MODE === 'restaurant') setSettings({...settings, appMode: 'restaurant'}) }}
                                  className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${settings.appMode === 'restaurant' ? 'border-primary bg-blue-50 text-primary' : 'border-gray-100 hover:border-gray-200'}`}
                               >
                                   <Utensils size={32}/>
                                   <span className="font-bold">Restaurant Mode</span>
                                   <span className="text-xs text-center opacity-70">Table Management, Kitchen Orders, Pay Later.</span>
                               </button>
                           </div>
                           
                           <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 mb-4">
                              <h4 className="font-bold text-sm text-gray-700 mb-2">Hardware Testing</h4>
                              <p className="text-xs text-gray-500 mb-3">
                                  Physical scanners act as keyboards. Click "Test Scanner" and verify the camera opens or scan a barcode with your handheld device.
                              </p>
                              <button onClick={() => setShowTestScanner(true)} className="btn-primary text-sm w-full">Test Scanner / Webcam</button>
                          </div>
                           
                           <button onClick={()=>{db.saveSettings(settings); alert('Configuration Saved')}} className="btn-primary w-full mt-4">Save System Configuration</button>
                      </div>
                      {/* Audit Log Viewer (Admins / Managers only) */}
                      {user && (user.role === 'admin' || user.role === 'manager') && (
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mt-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-bold">Audit Log (Points Resets)</h3>
                                <div className="flex gap-2">
                                    {user && (user.role === 'admin') && (
                                        <button onClick={() => setShowBackfillConfirm(true)} className="px-3 py-2 text-sm rounded border text-yellow-700">Backfill Actors</button>
                                    )}
                                    <button onClick={() => { setShowClearAuditModal(true); }} className="px-3 py-2 text-sm rounded border text-red-600">Clear Logs</button>
                                    <button onClick={() => refreshAuditLogs()} className="px-3 py-2 text-sm rounded border">Refresh</button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
                                <input placeholder="Filter by member ID or name" value={auditFilterMember} onChange={(e) => setAuditFilterMember(e.target.value)} className="p-2 border rounded" />
                                <input placeholder="Filter by actor name" value={auditFilterActor} onChange={(e) => setAuditFilterActor(e.target.value)} className="p-2 border rounded" />
                                <div>
                                    <label className="text-xs text-gray-500">From</label>
                                    <input type="date" onChange={(e:any) => setAuditDateFrom(e.target.value)} className="p-2 border rounded w-full" />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500">To</label>
                                    <input type="date" onChange={(e:any) => setAuditDateTo(e.target.value)} className="p-2 border rounded w-full" />
                                </div>
                            </div>
                            <div className="flex items-center justify-between mb-3">
                                <div className="text-sm text-gray-500">Showing {filteredAuditLogs.length} entries (latest first)</div>
                                <div className="flex gap-2">
                                    <button onClick={() => exportAuditLogsCSV()} className="px-3 py-2 text-sm rounded border">Export CSV</button>
                                    <button onClick={() => exportAuditLogsXLSX()} className="px-3 py-2 text-sm rounded border">Export Excel</button>
                                </div>
                            </div>
                            <div className="max-h-64 overflow-y-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                                        <tr>
                                            <th className="p-2">Timestamp</th>
                                            <th className="p-2">Action</th>
                                            <th className="p-2">Actor</th>
                                            <th className="p-2">Member / Affected</th>
                                            <th className="p-2">Details</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                                {filteredAuditLogs.map((l, idx) => (
                                            <tr key={`audit-${idx}`} className="border-b">
                                                <td className="p-2 text-xs text-gray-500">{new Date(l.timestamp).toLocaleString()}</td>
                                                <td className="p-2 font-mono text-xs">{l.action}</td>
                                                <td className="p-2 text-xs">{l.actorName || l.actorId || <span className="text-gray-400">-</span>}</td>
                                                <td className="p-2 text-xs">{l.memberName || l.memberId || (l.affected ? `${l.affected} member(s)` : '')}</td>
                                                <td className="p-2 text-xs text-gray-600">{l.previousPoints !== undefined ? `previousPoints=${l.previousPoints}` : ''}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                      )}

                      {/* Clear Audit Logs confirmation modal */}
                      {showClearAuditModal && (
                        <Modal isOpen={showClearAuditModal} onClose={() => setShowClearAuditModal(false)} title="Clear Audit Logs">
                            <div className="p-4">
                                <p className="mb-4 text-sm text-gray-700">Clear all audit log entries. This action cannot be undone.</p>
                                <div className="flex justify-end gap-2">
                                    <button onClick={() => setShowClearAuditModal(false)} className="px-3 py-2 rounded border">Cancel</button>
                                    <button onClick={() => { try { db.clearAuditLogs(); setAuditLogs([]); setShowClearAuditModal(false); (window as any).showPosToast?.('Audit logs cleared'); } catch (e:any) { (window as any).showPosToast?.('Failed to clear logs'); } }} className="px-3 py-2 rounded bg-red-600 text-white">Clear Logs</button>
                                </div>
                            </div>
                        </Modal>
                      )}
                      {/* Backfill confirmation modal */}
                      {showBackfillConfirm && (
                        <Modal isOpen={showBackfillConfirm} onClose={() => setShowBackfillConfirm(false)} title="Backfill Audit Actors">
                            <div className="p-4">
                                <p className="mb-4 text-sm text-gray-700">This will fill missing actor information on existing audit entries. Existing actor fields will not be overwritten. An audit entry recording this backfill will be created. Proceed?</p>
                                <div className="flex justify-end gap-2">
                                    <button onClick={() => setShowBackfillConfirm(false)} className="px-3 py-2 rounded border">Cancel</button>
                                    <button onClick={() => {
                                        try {
                                            const count = db.backfillAuditActors({ id: user?.id, name: user?.name }, true);
                                            setAuditLogs(db.getAuditLogs());
                                            setShowBackfillConfirm(false);
                                            (window as any).showPosToast?.(`Backfilled ${count} audit entr${count===1?'y':'ies'}`);
                                        } catch (e:any) { console.error(e); (window as any).showPosToast?.('Backfill failed'); }
                                    }} className="px-3 py-2 rounded bg-yellow-600 text-white">Run Backfill</button>
                                </div>
                            </div>
                        </Modal>
                      )}

                      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                           <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Database size={20}/> Data Management</h3>
                           
                           <div className="grid grid-cols-2 gap-4 mb-6">
                               <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
                                   <h4 className="font-bold text-blue-800 flex items-center gap-2 mb-2"><Save size={18}/> Backup System</h4>
                                   <p className="text-xs text-blue-600 mb-3">Export all products, sales, and settings to a JSON file. Useful for moving data between devices.</p>
                                   <button onClick={handleBackup} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700 w-full">Download Backup</button>
                               </div>
                               <div className="p-4 bg-green-50 border border-green-100 rounded-xl">
                                   <h4 className="font-bold text-green-800 flex items-center gap-2 mb-2"><UploadCloud size={18}/> Restore System</h4>
                                   <p className="text-xs text-green-600 mb-3">Restore a backup file. <span className="font-bold">WARNING:</span> Overwrites current data.</p>
                                   <label className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-700 w-full text-center block cursor-pointer">
                                       Select Backup File
                                       <input type="file" accept=".json" hidden onChange={handleRestore}/>
                                   </label>
                               </div>
                           </div>

                           {/* User Guide Download */}
                           <div className="p-4 bg-purple-50 border border-purple-100 rounded-xl">
                               <h4 className="font-bold text-purple-800 flex items-center gap-2 mb-2"><HelpCircle size={18}/> User Guide</h4>
                               <p className="text-xs text-purple-700 mb-3">Download the latest User Guide (v1.2.0) including what’s new and instructions.</p>
                               <button onClick={handleDownloadUserGuide} className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-purple-700 w-full">Download User Guide</button>
                           </div>

                           <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-center justify-between">
                                <div>
                                    <h4 className="font-bold text-red-800 flex items-center gap-2"><RotateCcw size={18}/> Factory Reset</h4>
                                    <p className="text-xs text-red-600">Clear all data and return to default demo state.</p>
                                </div>
                                <button onClick={handleFactoryReset} className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-600">Reset App</button>
                           </div>
                      </div>
                  </div>
              )}
              <div className="w-full text-center text-xs text-gray-400 mt-6">Made by darkeyndyel</div>
          </div>
      </div>
    );
}

// --- Main App ---

const App = () => {
  // Global
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<AppSettings>(db.getSettings());
    const [clientId, setClientId] = useState<string | null>(settings.network?.clientId || null);
    const [serverModeCached, setServerModeCached] = useState<string | null>(localStorage.getItem('pos_server_mode') || null);

  // Ensure first-run network default is applied at app startup (not only in Settings view)
  useEffect(() => {
      try {
          const noted = localStorage.getItem('pos_network_mode_set');
          if (!noted) {
              localStorage.setItem('pos_network_mode_set', '1');
              (async () => {
                  let initialHost = settings.network?.hostAddress || window.location.hostname || '';
                  const api = (window as any).electronAPI;
                  if (api && api.lanInfo) {
                      try {
                          const info = await api.lanInfo();
                          initialHost = info?.primaryIp || info?.ips?.[0] || initialHost;
                      } catch (e) {
                          // ignore
                      }
                  }
                  const s = { ...settings, networkMode: 'host', network: { ...(settings.network || {}), hostAddress: initialHost, hostPort: settings.network?.hostPort || 3001 } } as AppSettings;
                  setSettings(s);
                  try { db.saveSettings(s); } catch (e) {}
              })();
          }
      } catch (e) {
          // ignore
      }
  }, []);

  // Optional startup backfill: if enabled in settings, run backfill once on app load.
  useEffect(() => {
      try {
          const s = db.getSettings();
          if (s.auditBackfillOnStartup) {
              const count = db.backfillAuditActors(undefined, true);
              setAuditLogs(db.getAuditLogs());
              try { (window as any).showPosToast?.(`Startup backfill applied: ${count} entries`); } catch (e) {}
          }
      } catch (e) {
          // ignore
      }
  }, []);

    // Admin-only helper to change network mode (persists immediately)
    const setNetworkMode = (mode: 'standalone' | 'host' | 'client') => {
        if (!user || user.role !== 'admin') {
            alert('Only admins can change network mode');
            return;
        }
        const api = (window as any).electronAPI;
        (async () => {
            try {
                // If switching away from host to standalone, check host health for active clients
                if (mode === 'standalone' && settings.networkMode === 'host') {
                    const hostAddr = settings.network?.hostAddress || window.location.hostname || '';
                    const hostPort = settings.network?.hostPort || 3001;
                    const hostUrl = hostAddr ? `http://${hostAddr}:${hostPort}` : '';
                    if (hostUrl) {
                        try {
                            const controller = new AbortController();
                            const id = setTimeout(() => controller.abort(), 4000);
                            const resp = await fetch(hostUrl + '/api/health', { signal: controller.signal });
                            clearTimeout(id);
                            if (resp.ok) {
                                const body = await resp.json();
                                const active = body?.activeClients || 0;
                                if (active > 0) {
                                    const proceed = confirm(`There are ${active} active client(s) connected to this Host. Switching to Standalone will stop the Host and disconnect them. Proceed?`);
                                    if (!proceed) return; // abort switch
                                }
                            }
                        } catch (e) {
                            // If health check failed, continue with switch (host may be already offline)
                        }
                    }
                }

                const s = { ...settings, networkMode: mode };
                setSettings(s);
                db.saveSettings(s);

                // If possible, instruct backend to change its enforcement mode (so it will reject writes)
                try {
                    const hostAddr = settings.network?.hostAddress || window.location.hostname || '';
                    const hostPort = settings.network?.hostPort || 3001;
                    const hostUrl = hostAddr ? `http://${hostAddr}:${hostPort}` : '';
                    if (hostUrl && (mode === 'host' || mode === 'standalone')) {
                        // POST to /api/admin/mode to set backend enforcement (best-effort)
                        try {
                            const resp = await fetch(hostUrl + '/api/admin/mode', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                                body: JSON.stringify({ mode: String(mode) })
                            });
                            if (!resp.ok) {
                                try {
                                    const body = await resp.json();
                                    console.warn('Failed to set host mode:', body);
                                } catch (e) {
                                    console.warn('Failed to set host mode; non-json response', resp.status);
                                }
                            }
                        } catch (e) {
                            // ignore; server may be unreachable
                            console.warn('Error posting admin mode to host', e);
                        }
                    }
                } catch {}

                // Manage Electron-side servers when switching modes
                if (api) {
                    try {
                        if (mode === 'host') {
                            if (api.backendStart) await api.backendStart();
                            if (api.lanStart) await api.lanStart(s.network?.hostPort || 3001);
                        } else if (mode === 'standalone') {
                            // Stop static LAN server but keep backend running so it can return explicit Standalone responses
                            if (api.lanStop) await api.lanStop();
                            // Do not forcibly stop backend here; keep running to return explicit errors to clients
                            if (api.backendStop && settings.networkMode !== 'host') {
                                // if previously not host, backend likely not started; skip
                            }
                        }
                    } catch (e) {
                        console.warn('Failed to manage electron network services', e);
                    }
                }
            } catch (e) {
                console.warn('Error switching network mode', e);
            }
        })();
    };

  // Navigation
  const [view, setView] = useState<'pos' | 'settings' | 'sales' | 'members' | 'inventory' | 'reports' | 'help' | 'tables' | 'kitchen'>('pos');
  const [mode, setMode] = useState<'picture' | 'list'>('picture');
  const [settingsTab, setSettingsTab] = useState<'general' | 'users' | 'data' | 'receipt' | 'network'>('general');

  // Data
  const [products, setProducts] = useState<Product[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [pendingSales, setPendingSales] = useState<Sale[]>([]);
    const [pendingCount, setPendingCount] = useState<number>(0);
  const [salesHistory, setSalesHistory] = useState<Sale[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [dashboardStats, setDashboardStats] = useState<any>(null);
  
  // Cart & Sale
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
    const [showMemberDetails, setShowMemberDetails] = useState(false);
    const [memberDetailsMember, setMemberDetailsMember] = useState<Member | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [activePendingSaleId, setActivePendingSaleId] = useState<number | null>(null);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [manualDiscountReason, setManualDiscountReason] = useState('');
  const [tableName, setTableName] = useState(''); // For Restaurant Mode
  const [guestCount, setGuestCount] = useState(1); // For Restaurant Mode
  const [printType, setPrintType] = useState<'bill' | 'kitchen'>('bill');
  
  // Reports Filters
  const [reportRange, setReportRange] = useState<'today' | 'week' | 'month'>('today');
  const [reportMemberId, setReportMemberId] = useState<string>('');
    // Audit logs
    const [auditLogs, setAuditLogs] = useState<any[]>(db.getAuditLogs());
    const [auditFilterMember, setAuditFilterMember] = useState<string>('');
    const [auditFilterActor, setAuditFilterActor] = useState<string>('');
    const refreshAuditLogs = () => setAuditLogs(db.getAuditLogs());
    const [showClearAuditModal, setShowClearAuditModal] = useState(false);
    const [showBackfillConfirm, setShowBackfillConfirm] = useState(false);
    const [auditDateFrom, setAuditDateFrom] = useState<string | null>(null);
    const [auditDateTo, setAuditDateTo] = useState<string | null>(null);

    const filteredAuditLogs = useMemo(() => {
        return auditLogs.filter(l => {
            if (auditFilterMember) {
                const m = String(l.memberId || l.affected || '').toLowerCase() + ' ' + String(l.memberName || '').toLowerCase();
                if (!m.includes(auditFilterMember.toLowerCase())) return false;
            }
            if (auditFilterActor) {
                const a = String(l.actorName || l.actorId || '').toLowerCase();
                if (!a.includes(auditFilterActor.toLowerCase())) return false;
            }
            if (auditDateFrom) {
                const d = new Date(l.timestamp);
                const from = new Date(auditDateFrom + 'T00:00:00');
                if (d < from) return false;
            }
            if (auditDateTo) {
                const d = new Date(l.timestamp);
                const to = new Date(auditDateTo + 'T23:59:59');
                if (d > to) return false;
            }
            return true;
        }).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [auditLogs, auditFilterMember, auditFilterActor, auditDateFrom, auditDateTo]);

    const exportAuditLogsCSV = () => {
        const rows = filteredAuditLogs.map(l => ({
            timestamp: l.timestamp,
            action: l.action,
            actorId: l.actorId || '',
            actorName: l.actorName || '',
            memberId: l.memberId || '',
            memberName: l.memberName || '',
            previousPoints: l.previousPoints || '',
            affected: l.affected || ''
        }));
        const header = Object.keys(rows[0] || {}).join(',') + '\n';
        const csv = header + rows.map(r => Object.values(r).map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_log_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const exportAuditLogsXLSX = () => {
        const data = filteredAuditLogs.map(l => ({
            Timestamp: l.timestamp,
            Action: l.action,
            ActorId: l.actorId || '',
            ActorName: l.actorName || '',
            MemberId: l.memberId || '',
            MemberName: l.memberName || '',
            PreviousPoints: l.previousPoints || '',
            Affected: l.affected || ''
        }));
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(data);
        XLSX.utils.book_append_sheet(wb, ws, 'AuditLog');
        XLSX.writeFile(wb, `audit_log_${new Date().toISOString().split('T')[0]}.xlsx`);
    };
  
  // UI State
  const [search, setSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
    const searchRef = useRef<HTMLInputElement | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showTestScanner, setShowTestScanner] = useState(false);
    const [showProductScanner, setShowProductScanner] = useState(false);
  const [showPendingModal, setShowPendingModal] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [showMemberSearchModal, setShowMemberSearchModal] = useState(false);
  const [amountTendered, setAmountTendered] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
    const [redeemPoints, setRedeemPoints] = useState(false);
    const [redeemPointsToUse, setRedeemPointsToUse] = useState<number | null>(null);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
    const [showResetMemberModal, setShowResetMemberModal] = useState(false);
    const [resettingMember, setResettingMember] = useState<Member | null>(null);
    const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [voidTargetSale, setVoidTargetSale] = useState<Sale | null>(null);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitTargetSale, setSplitTargetSale] = useState<Sale | null>(null);
  const [supervisorPin, setSupervisorPin] = useState('');
  
    // Network connection state for Host/Client mode
    type NetState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING';
    const [netState, setNetState] = useState<NetState>('DISCONNECTED');
    const [netLastError, setNetLastError] = useState<string | null>(null);
    const [pendingHostPoll, setPendingHostPoll] = useState<number | null>(null);
    const offlineLoggedRef = useRef(false);

  // Form States
    const defaultProductForm = { sku: '', barcode: '', name: '', price: '', cost: '', stock: '', category: '', image: '', tier1Qty: '', tier1Price: '', tier2Qty: '', tier2Price: '', tier3Qty: '', tier3Price: '' };
  const [productForm, setProductForm] = useState<any>(defaultProductForm);
  const [isEditingProduct, setIsEditingProduct] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [newMember, setNewMember] = useState({ name: '', phone: '', email: '', address: '' });
  
  // Manual Discount Form
  const [discountInput, setDiscountInput] = useState('');
  const [discountReasonInput, setDiscountReasonInput] = useState('');

  // Initialization
  useEffect(() => {
    document.title = APP_TITLE;
    setView(BUILD_MODE === 'retail' ? 'pos' : 'tables');
    setSettings(prev => ({ ...prev, appMode: BUILD_MODE }));
    setProducts(db.getProducts());
    setMembers(db.getMembers());
    setUsersList(db.getUsers());
    setSalesHistory(db.getSales()); // Load full sales history
    setDashboardStats(db.getDashboardStats());
    applyTheme(settings.theme, settings.darkMode);
    refreshPending();
  }, [user]);

  useEffect(() => {
      // Apply global settings to document
      applyTheme(settings.theme, settings.darkMode);
  }, [settings]);

  useEffect(() => {
      if (BUILD_MODE === 'retail' && (view === 'tables' || view === 'kitchen')) {
          setView('pos');
      }
      if (BUILD_MODE === 'restaurant' && (view === 'pos' || view === 'inventory' || view === 'members' || view === 'reports')) {
          setView('tables');
      }
  }, [view]);

  // Network: if running in client mode, attempt to connect to host and maintain state
  useEffect(() => {
      let timer: any = null;
      const startPolling = () => {
          if (timer) clearInterval(timer);
          timer = setInterval(async () => {
              try {
                  setNetState(prev => prev === 'CONNECTED' ? 'CONNECTED' : 'CONNECTING');
                  const host = settings.network?.clientHost || '';
                  if (!host) throw new Error('No host configured');
                  const url = host.replace(/\/$/, '') + '/api/health';
                  const r = await fetch(url, { method: 'GET' , cache: 'no-store'});
                  if (r.ok) {
                      setNetState('CONNECTED');
                      setNetLastError(null);
                      offlineLoggedRef.current = false;
                  } else {
                      setNetState('RECONNECTING');
                      setNetLastError(`HTTP ${r.status}`);
                  }
              } catch (e: any) {
                  setNetState(prev => prev === 'CONNECTED' ? 'RECONNECTING' : 'DISCONNECTED');
                  const msg = String(e?.message || e);
                  // Common network errors: avoid spamming console with repeated connection refused messages
                  if (/ECONNREFUSED|connect ECONNREFUSED|Failed to fetch|NetworkError/i.test(msg) || msg.includes('No host configured')) {
                      if (!offlineLoggedRef.current) {
                          // Log once for visibility, then suppress repeated logs
                          console.warn('Server Offline (health check) — will retry quietly.');
                          offlineLoggedRef.current = true;
                      }
                      setNetLastError('Server Offline');
                  } else {
                      setNetLastError(msg);
                  }
              }
          }, 5000);
          setPendingHostPoll(Date.now());
      }

      if (settings.networkMode === 'client') {
          setNetState('CONNECTING');
          startPolling();
      } else {
          // not client mode: disconnected
          setNetState('DISCONNECTED');
          if (timer) { clearInterval(timer); timer = null; }
      }

      return () => { if (timer) clearInterval(timer); };
  }, [settings.networkMode, settings.network?.clientHost]);

    // Auto-start host backend when app launches if networkMode is 'host'.
    useEffect(() => {
        (async () => {
            try {
                if (settings.networkMode === 'host') {
                    const api = (window as any).electronAPI;
                    if (api && api.lanStart) {
                        const port = settings.network?.hostPort || 3001;
                        const res = await api.lanStart(port);
                        // persist any chosen port
                        const s = { ...settings, network: { ...(settings.network || {}), hostPort: port } };
                        setSettings(s);
                        db.saveSettings(s);
                    }
                }
            } catch (e) {
                console.error('Host auto-start failed', e);
            }
        })();
        // run only on first mount
    }, []);

  // Persistent action queue (CREATE_ORDER | FINALIZE_ORDER)
  const QUEUE_KEY = 'pos_network_queue_v1';
  const [queuedActions, setQueuedActions] = useState<any[]>(() => {
      try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; }
  });
    const [showQueueInspector, setShowQueueInspector] = useState(false);
        const [showClientsMonitor, setShowClientsMonitor] = useState(false);
    // Client registration state (LAN client mode)
    const [clientRegistered, setClientRegistered] = useState(false);
    const [registrationError, setRegistrationError] = useState<string | null>(null);
    const [registrationPending, setRegistrationPending] = useState(false);

  const saveQueue = (q: any[]) => {
      setQueuedActions(q);
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  };

    // Ensure a persistent clientId exists (no global fetch monkeypatching)
    useEffect(() => {
        (async () => {
            try {
                let id = settings.network?.clientId || (localStorage.getItem('pos_client_id') || '');
                if (!id) {
                    try { id = (crypto as any).randomUUID(); } catch { id = 'client-' + Date.now() + '-' + Math.floor(Math.random()*10000); }
                    // persist in settings for Electron and in localStorage for browsers
                    const newSettings = { ...settings, network: { ...(settings.network || {}), clientId: id } };
                    setSettings(newSettings);
                    db.saveSettings(newSettings);
                    localStorage.setItem('pos_client_id', id);
                }
                setClientId(id);
            } catch (e) {
                // ignore
            }
        })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

  // Client heartbeat: when running in CLIENT mode, periodically POST to host to register presence
  useEffect(() => {
      let hb: any = null;
      const sendHeartbeat = async () => {
          try {
              if (settings.networkMode !== 'client') return;
              if (registrationError) return; // do not retry blindly on ROLE_MISSING/USER_NOT_FOUND
              const host = (settings.network?.clientHost && settings.network.clientHost.replace(/\/$/, '')) || (settings.network?.hostAddress ? `http://${settings.network.hostAddress}:${settings.network.hostPort || 3001}` : '');
              if (!host) return;
              const tenantId = settings.sessionId || settings.storeName || 'default';
              const body: any = { tenantId };
              if (clientId) body.clientId = clientId;
              // deviceName: prefer explicit pcIdentifier, fallback to navigator platform
              body.deviceName = settings.pcIdentifier || (settings.network && settings.network.clientHost) || (typeof navigator !== 'undefined' ? (navigator.platform || navigator.userAgent) : 'unknown');
              // userId must be selected before registering
              body.userId = user && user.id ? user.id : null;

              // If no user selected locally, skip registration and let UI trigger selection flow.
              if (!body.userId) return;

                            // Validate host via /api/lan/status before attempting registration
                            try {
                                const statusRes = await fetch(`${host}/api/lan/status`);
                                if (!statusRes.ok) {
                                    const txt = await statusRes.text().catch(() => '');
                                    setRegistrationError(`Host validation failed: ${txt || statusRes.status}`);
                                    setRegistrationPending(false);
                                    return;
                                }
                                const statusJson = await statusRes.json().catch(() => null);
                                if (!statusJson || !statusJson.ok) {
                                    setRegistrationError('Host validation failed');
                                    setRegistrationPending(false);
                                    return;
                                }
                            } catch (err) {
                                setRegistrationError('Host unreachable');
                                setRegistrationPending(false);
                                return;
                            }

                            setRegistrationPending(true);
                            const res = await fetch(`${host}/api/clients/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
              let jb: any = null;
              try { jb = await res.clone().json(); } catch (e) { jb = null; }
              if (!res.ok) {
                  // If host indicates missing/unknown user, surface error and stop retries
                  if (jb && (jb.code === 'USER_NOT_FOUND' || jb.code === 'ROLE_MISSING')) {
                      setRegistrationError(jb && jb.error ? String(jb.error) : 'User not authorized on host');
                      setRegistrationPending(false);
                      return;
                  }
                  // Otherwise, keep previous behavior (transient failure)
                  setRegistrationPending(false);
                  return;
              }

              // Success: persist registered state
              setClientRegistered(true);
              setRegistrationError(null);
              setRegistrationPending(false);
          } catch (e) {
              // ignore heartbeat errors
              setRegistrationPending(false);
          }
      };

      if (settings.networkMode === 'client') {
          // immediate send then periodic
          sendHeartbeat();
          hb = setInterval(sendHeartbeat, 12000);
      }

      return () => { if (hb) clearInterval(hb); };
  }, [settings.networkMode, settings.network?.clientHost, clientId, user]);

  const enqueueAction = (action: { type: string, payload: any }) => {
      // Block POS actions in client mode until registration confirmed
      if (settings.networkMode === 'client' && !clientRegistered) {
          alert('Action blocked: client not registered with Host. Please select user and complete registration.');
          return null as any;
      }
      const idempotencyKey = action.payload?.idempotencyKey || `ik-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
      const entry = {
          id: idempotencyKey,
          type: action.type,
          payload: { ...action.payload, idempotencyKey },
          timestamp: Date.now(),
          status: 'queued'
      };
      const q = [...queuedActions, entry];
      saveQueue(q);
      return entry;
  };

  const resendQueueEntry = async (entry: any) => {
      if (netState !== 'CONNECTED') { alert('Not connected to host. Connect before retrying.'); return; }
      if (!settings.network?.clientHost) { alert('No host configured'); return; }
      const host = settings.network.clientHost.replace(/\/$/, '');
      const tenantId = settings.sessionId || settings.storeName || 'default';

      try {
          entry.status = 'sending';
          saveQueue(JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'));

              if (entry.type === 'CREATE_ORDER') {
              const res = await fetch(`${host}/api/orders/create`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tenantId, order: entry.payload, userId: (user && user.id) || null }) });
              if (!res.ok) throw new Error('Host create failed');
              const json = await res.json();
              const hostOrder = json.order;
              const localSales = db.getSales();
              const idx = localSales.findIndex((s: any) => s.id === entry.payload.id || s.id === entry.id || s.receiptNo === entry.payload.receiptNo);
              if (idx !== -1) localSales[idx] = hostOrder; else localSales.unshift(hostOrder);
              localStorage.setItem('pos_sales', JSON.stringify(localSales));
              setSalesHistory(db.getSales());
              } else if (entry.type === 'FINALIZE_ORDER') {
              const res = await fetch(`${host}/api/orders/finalize`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tenantId, orderId: entry.payload.orderId, paymentInfo: entry.payload.paymentInfo, userId: (user && user.id) || null }) });
              if (!res.ok) throw new Error('Host finalize failed');
              const json = await res.json();
              const hostOrder = json.order;
              const localSales = db.getSales();
              const idx = localSales.findIndex((s: any) => s.id === hostOrder.id || s.receiptNo === hostOrder.receiptNo || s.id === entry.payload.orderId);
              if (idx !== -1) localSales[idx] = hostOrder; else localSales.unshift(hostOrder);
              localStorage.setItem('pos_sales', JSON.stringify(localSales));
              setSalesHistory(db.getSales());
          }

          // remove entry on success
          const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').filter((e: any) => e.id !== entry.id);
          saveQueue(q);
      } catch (err: any) {
          console.error('Resend failed', err);
          entry.status = 'failed';
          const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').map((e: any) => e.id === entry.id ? entry : e);
          saveQueue(q);
          alert('Retry failed: ' + (err?.message || err));
      }
  };

  const dropQueueEntry = (entry: any) => {
      if (!(user && (user.role === 'admin' || user.role === 'manager'))) { alert('Only Admin/Manager can drop queued actions'); return; }
      if (!confirm(`Drop queued action ${entry.type} ${entry.id}? This cannot be undone.`)) return;
      try {
          let q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').filter((e: any) => e.id !== entry.id);
          saveQueue(q);
          // if this was a CREATE_ORDER, remove local placeholder sale if present
          if (entry.type === 'CREATE_ORDER') {
              const localSales = db.getSales().filter((s: any) => !(s.id === entry.id || s.id === entry.payload.id || s.receiptNo === entry.payload.receiptNo));
              localStorage.setItem('pos_sales', JSON.stringify(localSales));
              setSalesHistory(db.getSales());
          }
      } catch (e) { console.error(e); alert('Failed to drop entry'); }
  };

  // Flush queue in order when CONNECTED. Await host acknowledgement before removing.
  const flushQueue = async () => {
      if (netState !== 'CONNECTED') return;
      if (!settings.network?.clientHost) return;
      const host = settings.network.clientHost.replace(/\/$/, '');
      const tenantId = settings.sessionId || settings.storeName || 'default';

      let q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
      for (let i = 0; i < q.length; i++) {
          const entry = q[i];
          try {
              // mark sending
              entry.status = 'sending';
              saveQueue(q);

              if (entry.type === 'CREATE_ORDER') {
                  const res = await fetch(`${host}/api/orders/create`, {
                      method: 'POST', headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ tenantId, order: entry.payload })
                  });
                  if (!res.ok) throw new Error('Host create failed');
                  const json = await res.json();
                  const hostOrder = json.order;

                  // Replace local queued placeholder with host canonical order
                  const localSales = db.getSales();
                  const idx = localSales.findIndex((s: any) => s.id === entry.payload.id || s.id === entry.id || s.receiptNo === entry.payload.receiptNo);
                  if (idx !== -1) {
                      localSales[idx] = hostOrder;
                  } else {
                      localSales.unshift(hostOrder);
                  }
                  localStorage.setItem('pos_sales', JSON.stringify(localSales));
                  setSalesHistory(db.getSales());
              } else if (entry.type === 'FINALIZE_ORDER') {
                  const res = await fetch(`${host}/api/orders/finalize`, {
                      method: 'POST', headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ tenantId, orderId: entry.payload.orderId, paymentInfo: entry.payload.paymentInfo })
                  });
                  if (!res.ok) throw new Error('Host finalize failed');
                  const json = await res.json();
                  const hostOrder = json.order;
                  // Update local record
                  const localSales = db.getSales();
                  const idx = localSales.findIndex((s: any) => s.id === hostOrder.id || s.receiptNo === hostOrder.receiptNo || s.id === entry.payload.orderId);
                  if (idx !== -1) {
                      localSales[idx] = hostOrder;
                  } else {
                      localSales.unshift(hostOrder);
                  }
                  localStorage.setItem('pos_sales', JSON.stringify(localSales));
                  setSalesHistory(db.getSales());
              }

              // On success remove this entry and continue
              q = q.filter((e: any) => e.id !== entry.id);
              saveQueue(q);
              i = -1; // restart loop index since queue changed
              q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
          } catch (err: any) {
              console.error('Flush queue error:', err);
              setNetState('RECONNECTING');
              setNetLastError(String(err?.message || err));
              return; // stop flushing on first error
          }
      }
  };

  // Flush when connection becomes CONNECTED
  useEffect(() => {
      if (netState === 'CONNECTED') {
          flushQueue();
      }
  }, [netState, settings.network?.clientHost]);

  // When opening the checkout modal, default to Cash if no method is selected.
  useEffect(() => {
      if (showCheckout && !selectedPaymentMethod) {
          setSelectedPaymentMethod('Cash');
      }
  }, [showCheckout]);

  // Refresh sales when view changes to sales or tables
  useEffect(() => {
      if(view === 'sales' || view === 'reports') {
          setSalesHistory(db.getSales());
          setDashboardStats(db.getDashboardStats());
      }
      if(view === 'tables' || view === 'kitchen') refreshPending();
  }, [view]);

  // Poll host for pending orders count for badge display (every 5s)
  useEffect(() => {
      let t: any = null;
      const fetchPendingCount = async () => {
          try {
              const hostAddr = settings.network?.hostAddress || '';
              const hostPort = settings.network?.hostPort || 3001;
              const clientHost = settings.network?.clientHost || '';
              const hostUrl = (clientHost || (hostAddr ? `http://${hostAddr}:${hostPort}` : '')).replace(/\/$/, '');
              if (!hostUrl) { setPendingCount(0); return; }
              const tenantId = settings.sessionId || settings.storeName || 'default';
              const res = await fetch(`${hostUrl}/api/orders/pending?tenantId=${encodeURIComponent(tenantId)}`);
              if (!res.ok) { setPendingCount(0); return; }
              const body = await res.json();
              const list = body.orders || [];
              setPendingCount(Array.isArray(list) ? list.length : 0);
          } catch (e) {
              // ignore
              setPendingCount(0);
          }
      };

      fetchPendingCount();
      t = setInterval(fetchPendingCount, 5000);
      return () => { if (t) clearInterval(t); };
  }, [settings.network?.hostAddress, settings.network?.hostPort, settings.network?.clientHost, settings.sessionId, settings.storeName]);

  // Admin auto-refresh: poll Host for pending orders when viewing Sales (so new Teller orders appear)
  useEffect(() => {
      let t: any = null;
      const fetchPendingFromHost = async () => {
          try {
              if (!user || user.role !== 'admin') return;
              // Determine host URL (prefer explicit hostAddress when running on Host)
              const hostAddr = settings.network?.hostAddress || 'localhost';
              const hostPort = settings.network?.hostPort || 3001;
              const hostUrl = (settings.network?.hostAddress ? `http://${hostAddr}:${hostPort}` : (settings.network?.clientHost || '')).replace(/\/$/, '');
              if (!hostUrl) return;
              const tenantId = settings.sessionId || settings.storeName || 'default';
              const res = await fetch(`${hostUrl}/api/orders/pending?tenantId=${encodeURIComponent(tenantId)}`);
              if (!res.ok) return;
              const body = await res.json();
              const orders = body.orders || [];
              if (!Array.isArray(orders)) return;
              // Merge host pending orders into local sales DB so UI can render them
              const localSales = db.getSales();
              for (const o of orders) {
                  const idx = localSales.findIndex((s: any) => s.id === o.id || s.receiptNo === o.receiptNo);
                  if (idx === -1) localSales.unshift(o);
                  else localSales[idx] = { ...localSales[idx], ...o };
              }
              localStorage.setItem('pos_sales', JSON.stringify(localSales));
              setSalesHistory(db.getSales());
              // Refresh pending list view
              if (view === 'sales' || view === 'tables' || view === 'kitchen') {
                  refreshPending();
              }
          } catch (e) {
              // ignore host fetch errors
          }
      };

      if (user && user.role === 'admin' && view === 'sales') {
          fetchPendingFromHost();
          t = setInterval(fetchPendingFromHost, 10000);
      }

      return () => { if (t) clearInterval(t); };
  }, [user, view, settings.network?.hostAddress, settings.network?.hostPort, settings.network?.clientHost]);

  const refreshPending = () => {
      const allPending = db.getSales({ status: 'pending' });
      // Teller should see their queued placeholder orders; cashiers/managers/admins should only see host-confirmed orders
      const visible = user?.role === 'teller' ? allPending : allPending.filter((s: any) => !s.queued);
      setPendingSales(visible);
  }

  // --- Logic ---

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
        alert('Out of stock!');
        return;
    }

    // Stable focus helper: safely focus a ref after React updates without throwing
    const safeFocus = (ref: React.RefObject<any>) => {
        try {
            if (!ref || !ref.current) return;
            if (typeof ref.current.focus !== 'function') return;
            requestAnimationFrame(() => {
                try { ref.current.focus(); } catch (e) { /* ignore */ }
            });
        } catch (e) {
            // ignore
        }
    };
    setCart(prev => {
      const existing = prev.find(p => p.id === product.id);
      if (existing) {
        return prev.map(p => p.id === product.id ? { ...p, qty: p.qty + 1 } : p);
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };
  
  const clearCart = () => {
      if(cart.length === 0) return;
      if(confirm('Clear entire order?')) {
          setCart([]);
          setManualDiscount(0);
          setManualDiscountReason('');
          // Don't clear tableName if in restaurant mode, as they might just be re-entering items
      }
  }

  const lastScanRef = useRef<{ code: string, time: number }>({ code: '', time: 0 });

  const handleScan = (code: string) => {
      const c = code.trim();
      const now = Date.now();
      // debounce identical repeated scans within 1.5s
      if (c && lastScanRef.current.code === c && (now - lastScanRef.current.time) < 1500) {
          return;
      }
      lastScanRef.current = { code: c, time: now };

      const product = products.find(p => 
          (p.sku && (p.sku === c || p.sku === code)) || 
          (p.barcode && (p.barcode === c || p.barcode === code))
      );
      if (product) {
          addToCart(product);
      } else {
          alert('Product not found: ' + code);
      }
  };
  
  const handleTestScan = (code: string) => {
      alert('Scanner working! Detected: ' + code);
  }

  // Global Barcode Listener
  useEffect(() => {
      let buffer = '';
      let lastKeyTime = Date.now();

      const handleKeyDown = (e: KeyboardEvent) => {
          // Ignore if input is focused
          const target = e.target as HTMLElement;
          if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;

          const now = Date.now();
          if (now - lastKeyTime > 100) {
              buffer = ''; 
          }
          lastKeyTime = now;

          if (e.key === 'Enter') {
              if (buffer.length >= 2) { 
                  handleScan(buffer);
                  buffer = '';
              }
          } else if (e.key.length === 1) {
              buffer += e.key;
          }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products]);

  const updateQty = (id: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(0, item.qty + delta);
        if (delta > 0) {
             const product = products.find(p => p.id === id);
             if(product && newQty > product.stock) {
                 alert(`Only ${product.stock} available`);
                 return item;
             }
        }
        return { ...item, qty: newQty };
      }
      return item;
    }).filter(item => item.qty > 0));
  };

  const getPrice = (item: CartItem) => {
      // Only apply wholesale price if a MEMBER is selected
      if (selectedMember) {
          // Check Tiers Descending (Highest requirement first)
          if (item.tier3Qty && item.qty >= item.tier3Qty && item.tier3Price) return item.tier3Price;
          if (item.tier2Qty && item.qty >= item.tier2Qty && item.tier2Price) return item.tier2Price;
          if (item.tier1Qty && item.qty >= item.tier1Qty && item.tier1Price) return item.tier1Price;
      }
      return item.price;
  }

  const cartSubTotal = useMemo(() => cart.reduce((sum, item) => sum + (getPrice(item) * item.qty), 0), [cart, selectedMember]);
  const taxAmount = useMemo(() => settings.taxRate ? (cartSubTotal * (settings.taxRate / 100)) : 0, [cartSubTotal, settings.taxRate]);
  const serviceChargeAmount = useMemo(() => settings.serviceChargeRate ? (cartSubTotal * (settings.serviceChargeRate / 100)) : 0, [cartSubTotal, settings.serviceChargeRate]);
  
  const cartTotal = useMemo(() => {
      const base = cartSubTotal + taxAmount + serviceChargeAmount;
      return Math.max(0, base - manualDiscount);
  }, [cartSubTotal, taxAmount, serviceChargeAmount, manualDiscount]);

  const redeemPreview = useMemo(() => {
      if (!selectedMember) return { pointsAvailable: 0, pointsToUse: 0, redeemValue: 0 };
      const avail = selectedMember.points || 0;
      const pv = settings.pointRedemptionValue || 0;
      if (!settings.bonusSystemEnabled || pv <= 0 || avail <= 0) return { pointsAvailable: avail, pointsToUse: 0, redeemValue: 0 };
      const maxNeeded = Math.floor(cartTotal / pv);
      const ptsToUse = Math.min(avail, maxNeeded);
      const value = ptsToUse * pv;
      return { pointsAvailable: avail, pointsToUse: ptsToUse, redeemValue: value };
  }, [selectedMember, settings, cartTotal]);

  const changeDue = useMemo(() => {
      const tender = parseFloat(amountTendered) || 0;
            return tender - cartTotal;
  }, [amountTendered, cartTotal]);

  const appliedRedemptionValue = useMemo(() => {
      if (!redeemPoints || !selectedMember || !settings.bonusSystemEnabled) return 0;
      const pv = settings.pointRedemptionValue || 0;
      if (pv <= 0) return 0;
      const ptsToUse = redeemPointsToUse ?? redeemPreview.pointsToUse;
      const val = (ptsToUse || 0) * pv;
      return Math.min(val, cartTotal);
  }, [redeemPoints, redeemPointsToUse, selectedMember, settings, redeemPreview, cartTotal]);

  const changeDueAdjusted = useMemo(() => {
      const tender = parseFloat(amountTendered) || 0;
      const effectiveTotal = Math.max(0, cartTotal - appliedRedemptionValue);
      return tender - effectiveTotal;
  }, [amountTendered, cartTotal, appliedRedemptionValue]);

    // --- Product / Member search memos (must be declared unconditionally) ---
    const filteredProducts = useMemo(() => {
        if (!search) return products;
        return products.filter(p => 
            p.name.toLowerCase().includes(search.toLowerCase()) || 
            p.sku.toLowerCase().includes(search.toLowerCase()) ||
            (p.barcode && p.barcode.toLowerCase().includes(search.toLowerCase()))
        );
    }, [products, search]);

    const memberSearchResults = useMemo(() => {
        if (!memberSearch) return [];
        return members.filter(m =>
            m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
            (m.phone && m.phone.includes(memberSearch)) ||
            m.memberId.includes(memberSearch)
        );
    }, [members, memberSearch]);

  // Reports derived data
  const getRangeDates = (range: 'today' | 'week' | 'month') => {
      const now = new Date();
      const start = new Date(now);
      const end = new Date(now);
      if (range === 'today') {
          start.setHours(0,0,0,0);
          end.setHours(23,59,59,999);
      } else if (range === 'week') {
          const day = now.getDay(); // 0=Sun
          const diffToSunday = day; // start on Sunday
          start.setDate(now.getDate() - diffToSunday);
          start.setHours(0,0,0,0);
          end.setDate(start.getDate() + 6);
          end.setHours(23,59,59,999);
      } else if (range === 'month') {
          start.setDate(1);
          start.setHours(0,0,0,0);
          end.setMonth(start.getMonth() + 1);
          end.setDate(0);
          end.setHours(23,59,59,999);
      }
      return { start, end };
  };

  const periodDates = useMemo(() => getRangeDates(reportRange), [reportRange]);

  const filteredSales = useMemo(() => {
      return salesHistory.filter(sale => {
          if (sale.status !== 'completed') return false;
          const date = new Date(sale.date);
          if (date < periodDates.start || date > periodDates.end) return false;
          if (reportMemberId && sale.memberId !== reportMemberId) return false;
          return true;
      });
  }, [salesHistory, periodDates, reportMemberId]);

  const periodRevenue = useMemo(() => filteredSales.reduce((sum, s) => sum + s.total, 0), [filteredSales]);
  const periodSalesCount = filteredSales.length;

  const handlePaymentSelect = (method: string) => {
      // Open the payment details step for the selected method so the cashier
      // can enter reference (for e-wallets) or amount tendered (for cash/card).
      // Previously Cash/Card immediately created the sale and skipped input.
      // Now we always set the selected method and let the user confirm.
      setSelectedPaymentMethod(method);
  }

  // Unified function for creating OR updating sales (Pending, Completed, or Kitchen Orders)
    const handleCreateOrder = async (method: string) => {
    if (!user) return;

    // Check mode specific requirements
    let effectiveTableName = tableName;
    if (settings.appMode === 'restaurant' && method === 'unpaid') {
        if (!effectiveTableName) {
            const input = prompt('Table Number/Name?');
            if (!input) {
                alert('Please enter a Table Number/Name');
                return;
            }
            effectiveTableName = input.trim();
            setTableName(effectiveTableName);
        }
    }

    const roleCanComplete = user.role === 'cashier' || user.role === 'admin';
    const normalizedMethod = roleCanComplete ? method : 'unpaid';
    if (!roleCanComplete && method !== 'unpaid') {
        alert('Only Cashier or Admin can complete payment. Order saved as Pending Payment.');
    }
    const isPendingStatus = normalizedMethod === 'unpaid';
    const status = isPendingStatus ? 'pending' : 'completed';
    
    // Determine Print Type
    const currentPrintType = isPendingStatus && settings.appMode === 'restaurant' ? 'kitchen' : 'bill';
    setPrintType(currentPrintType);

    // If we are updating an existing pending sale (e.g. adding items to a table)
    let currentSaleForPrint: Sale;
    
    if (activePendingSaleId) {
        const pending = pendingSales.find(s => s.id === activePendingSaleId);
        if (pending) {
            const tendered = parseFloat(amountTendered) || cartTotal;
            const updatedSale: Sale = {
                ...pending,
                items: cart,
                total: cartTotal,
                subtotal: cartSubTotal,
                tax: taxAmount,
                serviceCharge: serviceChargeAmount,
                discount: manualDiscount,
                discountReason: manualDiscountReason,
                status: status,
                paymentMethod: normalizedMethod,
                paymentReference: paymentReference,
                amountTendered: tendered,
                change: status === 'completed' ? (tendered - cartTotal) : 0,
                cashierId: user.id,
                cashierName: user.name,
                tableName: effectiveTableName || tableName, // Update table name if changed
                guestCount: guestCount,
                date: pending.date // Keep original open date
            };
            db.updateSale(updatedSale);
            currentSaleForPrint = updatedSale;
        } else {
            // Fallback if ID not found
            return;
        }
    } else {
        // Creating a NEW sale
        const tendered = isPendingStatus ? 0 : (parseFloat(amountTendered) || cartTotal);
        if (!isPendingStatus && tendered < cartTotal) {
            alert("Insufficient amount tendered");
            return;
        }
                // Prepare redemption but do not deduct yet (deduct after successful sale creation)
                let pointsToUse = 0;
                const pv = settings.pointRedemptionValue || 0;
                if (redeemPoints && selectedMember && settings.bonusSystemEnabled && redeemPreview.pointsToUse > 0 && pv > 0 && !activePendingSaleId) {
                    pointsToUse = redeemPointsToUse ?? redeemPreview.pointsToUse;
                    // limit to available
                    pointsToUse = Math.min(pointsToUse, selectedMember.points || 0);
                }

                // If running as a CLIENT in network mode, forward order creation/finalization to host.
                let sale: Sale | null = null;
                try {
                    if (settings.networkMode === 'client' && settings.network?.clientHost) {
                        // Host is authoritative. Send create request and optionally finalize.
                        const host = settings.network.clientHost.replace(/\/$/, '');
                        const tenantId = settings.sessionId || settings.storeName || 'default';

                        // Prepare order payload with requested redemption (host will apply/deduct)
                        const orderPayload: any = {
                            id: `C-${Date.now()}-${Math.floor(Math.random()*1000)}`,
                            total: cartTotal,
                            subtotal: cartSubTotal,
                            tax: taxAmount,
                            serviceCharge: serviceChargeAmount,
                            discount: manualDiscount,
                            discountReason: manualDiscountReason,
                            items: cart,
                            paymentMethod: normalizedMethod,
                            paymentReference: paymentReference,
                            amountTendered: tendered,
                            change: isPendingStatus ? 0 : (tendered - cartTotal),
                            cashierId: user.id,
                            cashierName: user.name,
                            memberId: selectedMember?.memberId,
                            memberName: selectedMember?.name,
                            status: status,
                            tableName: effectiveTableName || tableName,
                            guestCount: guestCount,
                            // Redemption request for host to honor if possible
                            pointsRedeemedRequest: pointsToUse || 0
                        };

                        // Delegate creation to network-aware DB adapter which will POST to host
                        try {
                            const created = await (db as any).createSale(orderPayload);
                            sale = created as any;
                            // If the returned sale appears to be a queued placeholder (no idempotent host id), ensure queued state
                            if (sale && sale.queued) {
                                // ensure it's visible locally
                                const localSales = db.getSales();
                                const idx = localSales.findIndex((s: any) => s.id === sale.id || s.receiptNo === sale.receiptNo);
                                if (idx === -1) {
                                    localSales.unshift(sale);
                                    localStorage.setItem('pos_sales', JSON.stringify(localSales));
                                    setSalesHistory(db.getSales());
                                }
                            } else {
                                // host returned canonical order; persist it if not present
                                const localSales = db.getSales();
                                const idx = localSales.findIndex((s: any) => s.id === (sale && sale.id) || s.receiptNo === (sale && sale.receiptNo));
                                if (idx === -1 && sale) {
                                    localSales.unshift(sale);
                                    localStorage.setItem('pos_sales', JSON.stringify(localSales));
                                    setSalesHistory(db.getSales());
                                }
                            }
                        } catch (err) {
                            // If network/db adapter errored, fallback to enqueue and local placeholder
                            console.error('createSale adapter failed, enqueueing', err);
                            const entry = enqueueAction({ type: 'CREATE_ORDER', payload: orderPayload });
                            const queuedSale: any = {
                                ...orderPayload,
                                id: entry.id,
                                receiptNo: orderPayload.receiptNo || `Q-${entry.id.slice(-6)}`,
                                date: new Date().toISOString(),
                                queued: true,
                                status: 'pending'
                            };
                            const localSales = db.getSales();
                            localSales.unshift(queuedSale);
                            localStorage.setItem('pos_sales', JSON.stringify(localSales));
                            setSalesHistory(db.getSales());
                            sale = queuedSale;
                        }

                        // If this client attempted a completed payment (cashier/admin) ask host to finalize
                        if (status === 'completed') {
                            if (netState !== 'CONNECTED' || (sale && (sale as any).queued)) {
                                // Enqueue finalize to be sent when connected
                                enqueueAction({ type: 'FINALIZE_ORDER', payload: { orderId: sale.id || sale.receiptNo, paymentInfo: { tendered: tendered, paymentReference } } });
                                // mark local sale as finalize-pending
                                try {
                                    const localSales = db.getSales();
                                    const idx = localSales.findIndex((s:any) => s.id === sale.id || s.receiptNo === sale.receiptNo);
                                    if (idx >= 0) {
                                        localSales[idx] = { ...localSales[idx], queuedFinalize: true };
                                        localStorage.setItem('pos_sales', JSON.stringify(localSales));
                                        setSalesHistory(db.getSales());
                                    }
                                } catch (e) { console.error(e); }
                            } else {
                                const finalizeRes = await fetch(`${host}/api/orders/finalize`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ tenantId, orderId: sale.id || sale.receiptNo, paymentInfo: { tendered: tendered, paymentReference }, userId: (user && user.id) || null, userRole: (user && user.role) || null })
                                });
                                if (!finalizeRes.ok) throw new Error('Host finalize failed');
                                const finalizeJson = await finalizeRes.json();
                                sale = finalizeJson.order;
                            }
                        }

                        // Persist host-canonical order locally for offline visibility
                        try {
                            const localSales = db.getSales();
                            const idx = localSales.findIndex(s => s.id === sale.id || s.receiptNo === sale.receiptNo);
                            if (idx === -1) {
                                localSales.unshift(sale as any);
                            } else {
                                localSales[idx] = sale as any;
                            }
                            // Write directly to localStorage to avoid triggering server-side business logic again
                            localStorage.setItem('pos_sales', JSON.stringify(localSales));
                            setSalesHistory(db.getSales());
                        } catch (e) {
                            console.error('Local persist failed', e);
                        }
                    } else {
                        // Standalone or host mode: create locally
                        sale = await db.createSale({
                            total: cartTotal,
                            subtotal: cartSubTotal,
                            tax: taxAmount,
                            serviceCharge: serviceChargeAmount,
                            discount: manualDiscount,
                            discountReason: manualDiscountReason,
                            items: cart,
                            paymentMethod: normalizedMethod,
                            paymentReference: paymentReference,
                            amountTendered: tendered,
                            change: isPendingStatus ? 0 : (tendered - cartTotal),
                            cashierId: user.id,
                            cashierName: user.name,
                            memberId: selectedMember?.memberId,
                            memberName: selectedMember?.name,
                            status: status,
                            tableName: effectiveTableName || tableName,
                            guestCount: guestCount
                        });

                        // If sale created and redemption requested, deduct points and update sale record (local host)
                        if (sale && pointsToUse > 0 && selectedMember) {
                            const deducted = db.redeemMemberPoints(selectedMember.memberId, pointsToUse);
                            const redemptionValue = (settings.pointRedemptionValue || 0) * deducted;
                            if (deducted > 0) {
                                const netChange = (sale.pointsEarned || 0) - deducted;
                                const updatedSale: Sale = {
                                    ...sale,
                                    total: Math.max(0, sale.total - redemptionValue),
                                    discount: (sale.discount || 0) + redemptionValue,
                                    discountReason: [sale.discountReason, `Redeemed ${deducted} pts`].filter(Boolean).join(' | '),
                                    pointsRedeemed: deducted,
                                    pointsRedeemedValue: redemptionValue,
                                    netPointsChange: netChange
                                } as Sale;
                                db.updateSale(updatedSale);
                                sale = updatedSale;
                                setMembers(db.getMembers());
                            }
                        }
                    }
                } catch (err: any) {
                    console.error(err);
                    alert(err?.message || 'Failed to create sale');
                    return;
                }
        currentSaleForPrint = sale;
        
        if (status !== 'completed') {
            if (settings.networkMode === 'client' && sale && !(sale as any).queued) {
                alert('Order Sent to Host Successfully');
            } else {
                alert(settings.appMode === 'restaurant' ? 'Order Sent to Kitchen' : 'Order Saved');
            }
        }
    }

    // Set Last Sale for printing component
    setLastSale(currentSaleForPrint!);

    // For completed sales, show success state; for pending, close immediately
    if (status === 'completed') {
        // Don't close modal yet - let user see the transaction
        setPaymentConfirmed(true);
    } else {
        // Pending sales close immediately
        // Reset UI
        setProducts(db.getProducts()); 
        setCart([]);
        setSelectedMember(null);
        setAmountTendered('');
        setPaymentReference('');
        setSelectedPaymentMethod('');
        setManualDiscount(0);
        setManualDiscountReason('');
            setRedeemPoints(false);
            setRedeemPointsToUse(null);
        setShowCheckout(false);
        setActivePendingSaleId(null);
        setTableName('');
        setGuestCount(1);
        refreshPending();
    }

    // Handle Printing
    // 1. If AutoPrint is ON and it's completed -> Print Bill
    // 2. If Restaurant Mode and it's 'unpaid' (Sent to Kitchen) -> Print Kitchen Ticket
    if ((status === 'completed' && settings.autoPrint) || (settings.appMode === 'restaurant' && isPendingStatus)) {
        setTimeout(() => window.print(), 500);
    }
  };

  const applyManualDiscount = () => {
      const d = parseFloat(discountInput);
      if (isNaN(d) || d < 0) {
          alert("Invalid discount amount");
          return;
      }
      if (!discountReasonInput) {
          alert("Please provide a reason for the discount.");
          return;
      }
      setManualDiscount(d);
      setManualDiscountReason(discountReasonInput);
      setShowDiscountModal(false);
      setDiscountInput('');
      setDiscountReasonInput('');
  }

  const handleSplitSale = (itemsToMove: {id: number, qty: number}[]) => {
      if (!splitTargetSale) return;
      try {
          db.splitPendingSale(splitTargetSale.id, itemsToMove);
          alert('Bill Split Successfully');
          setShowSplitModal(false);
          setSplitTargetSale(null);
          refreshPending();
          
          // If we were editing this sale, clear it to force reload or return to table view
          if (activePendingSaleId === splitTargetSale.id) {
             setCart([]);
             setActivePendingSaleId(null);
             setTableName('');
             setGuestCount(1);
          }
      } catch (err: any) {
          alert(err.message);
      }
  };

  const handleMergeSales = (targetId: number, sourceIds: number[]) => {
      try {
          // Sequentially merge sources into target
          let currentTargetId = targetId;
          for (const sourceId of sourceIds) {
              db.mergePendingSales(sourceId, currentTargetId);
          }
          alert('Tables Merged Successfully');
          setShowMergeModal(false);
          refreshPending();
      } catch (err) {
          console.error(err);
          alert('Failed to merge tables');
      }
  };

  const loadPendingSale = (sale: Sale) => {
      if (sale && (sale as any).queued && user?.role === 'cashier') {
          alert('This order is queued offline and not yet sent to host. Cashiers cannot modify queued orders.');
          return;
      }
      setCart(sale.items);
      if(sale.memberId) {
          const m = members.find(mem => mem.memberId === sale.memberId);
          if(m) setSelectedMember(m);
      } else {
          setSelectedMember(null);
      }
      setManualDiscount(sale.discount || 0);
      setManualDiscountReason(sale.discountReason || '');
      setActivePendingSaleId(sale.id);
      if (sale.tableName) setTableName(sale.tableName);
      if (sale.guestCount) setGuestCount(sale.guestCount);
      setShowPendingModal(false);
      
      // If coming from Tables view, we usually want to go to POS
      if(view === 'tables') setView('pos');
  }

  const initiateVoid = (sale: Sale) => {
      if ((sale as any).queued && user?.role === 'cashier') {
          alert('This order is queued offline and cannot be voided until it is sent to host.');
          return;
      }
      if (user.role === 'admin' || user.role === 'manager') {
          if (confirm(`Are you sure you want to void Order #${sale.receiptNo}? This will return items to stock.`)) {
              db.voidSale(sale.id, user.name);
              setSalesHistory(db.getSales());
          }
      } else {
          setVoidTargetSale(sale);
          setSupervisorPin('');
          setShowVoidModal(true);
      }
  }

  const confirmVoidWithPin = () => {
      const supervisor = db.login(supervisorPin);
      if (supervisor && (supervisor.role === 'admin' || supervisor.role === 'manager')) {
          if (voidTargetSale) {
              db.voidSale(voidTargetSale.id, supervisor.name);
              setSalesHistory(db.getSales());
              setShowVoidModal(false);
              setVoidTargetSale(null);
              alert('Transaction Voided Successfully');
          }
      } else {
          alert('Invalid PIN or Insufficient Permissions');
      }
  }

  // --- Data Handlers ---

  const openAddProduct = () => {
      setProductForm(defaultProductForm);
      setIsEditingProduct(false);
      setEditingProductId(null);
      setShowAddProduct(true);
  }

  const openEditProduct = (p: Product) => {
      setProductForm({
          sku: p.sku,
          name: p.name,
          price: p.price,
          cost: p.cost,
          stock: p.stock,
          category: p.category || '',
          image: p.image || '',
          tier1Qty: p.tier1Qty || '',
          tier1Price: p.tier1Price || '',
          tier2Qty: p.tier2Qty || '',
          tier2Price: p.tier2Price || '',
          tier3Qty: p.tier3Qty || '',
          tier3Price: p.tier3Price || '',
      });
      setIsEditingProduct(true);
      setEditingProductId(p.id);
      setShowAddProduct(true);
  }

  const handleSaveProduct = () => {
      if(!productForm.name || !productForm.price) { alert('Name and Price required'); return; }
      
      const pData = {
          sku: productForm.sku || `GEN-${Date.now()}`,
          barcode: productForm.barcode || '',
          name: productForm.name,
          price: parseFloat(productForm.price),
          cost: parseFloat(productForm.cost) || 0,
          stock: parseInt(productForm.stock) || 0,
          category: productForm.category || 'General',
          image: productForm.image || '',
          tier1Qty: parseInt(productForm.tier1Qty) || 0,
          tier1Price: parseFloat(productForm.tier1Price) || 0,
          tier2Qty: parseInt(productForm.tier2Qty) || 0,
          tier2Price: parseFloat(productForm.tier2Price) || 0,
          tier3Qty: parseInt(productForm.tier3Qty) || 0,
          tier3Price: parseFloat(productForm.tier3Price) || 0,
      };

      if (isEditingProduct && editingProductId) {
          db.updateProduct({ ...pData, id: editingProductId });
      } else {
          db.addProduct(pData);
      }

      setProducts(db.getProducts());
      setShowAddProduct(false);
      setProductForm(defaultProductForm);
  }

  const handleDeleteProduct = (id: number) => {
      if(confirm('Are you sure?')) {
          db.deleteProduct(id);
          setProducts(db.getProducts());
      }
  }

  const handleDeleteMember = (id: string) => {
      if(confirm('Are you sure you want to permanently remove this member?')) {
          db.deleteMember(id);
          setMembers(db.getMembers());
      }
  }

  const handleAddMember = () => {
      if(!newMember.name) { alert('Name required'); return; }
      db.addMember({
          memberId: `MEM-${Date.now().toString().slice(-5)}`,
          name: newMember.name,
          points: 0,
          phone: newMember.phone,
          email: newMember.email,
          address: newMember.address
      });
      setMembers(db.getMembers());
      setShowAddMember(false);
      setNewMember({ name: '', phone: '', email: '', address: '' });
  }
  
  const handleUpdateMember = () => {
      if(editingMember) {
          db.updateMember(editingMember);
          setMembers(db.getMembers());
          setEditingMember(null);
      }
  }

  const handleSaveUser = () => {
      if (editingUser) {
          db.saveUser(editingUser);
          setUsersList(db.getUsers());
          setEditingUser(null);
      }
  }

  // --- File Handling ---

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'products' | 'members') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = evt.target?.result;
      // @ts-ignore
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      // @ts-ignore
      const jsonData = XLSX.utils.sheet_to_json(ws);
      
      // @ts-ignore
      let result = { count: 0, errors: [] };
      // @ts-ignore
      if(type === 'products') result = db.importProducts(jsonData);
      // @ts-ignore
      if(type === 'members') result = db.importMembers(jsonData);
      
      setProducts(db.getProducts());
      setMembers(db.getMembers());
      
      // @ts-ignore
      if (result.errors && result.errors.length > 0) {
          // @ts-ignore
          alert(`Imported ${result.count} ${type} with warnings:\n\n${result.errors.slice(0, 10).join('\n')}${result.errors.length > 10 ? '\n...' : ''}`);
      } else {
          // @ts-ignore
          alert(`Imported ${result.count} ${type} successfully!`);
      }
      
      // Reset input
      e.target.value = '';
    };
    reader.readAsArrayBuffer(file);
  };

  const handleExportData = (type: 'products' | 'members') => {
      // @ts-ignore
      const wb = XLSX.utils.book_new();
      let ws;
      
      if(type === 'products') {
          const data = products.map(p => ({
              'SKU': p.sku,
              'Name': p.name,
              'Selling Price': p.price,
              'Supplier Price': p.cost,
              'Stock': p.stock,
              'Category': p.category,
              'Supplier': p.supplier,
              'Description': p.description,
              'Tier 1 Qty': p.tier1Qty,
              'Tier 1 Price': p.tier1Price,
              'Tier 2 Qty': p.tier2Qty,
              'Tier 2 Price': p.tier2Price,
              'Tier 3 Qty': p.tier3Qty,
              'Tier 3 Price': p.tier3Price
          }));
          // @ts-ignore
          ws = XLSX.utils.json_to_sheet(data);
      } else {
          const data = members.map(m => ({
              'Member ID': m.memberId,
              'Name': m.name,
              'Address': m.address,
              'Phone': m.phone,
              'Email': m.email
          }));
          // @ts-ignore
          ws = XLSX.utils.json_to_sheet(data);
      }

      // @ts-ignore
      XLSX.utils.book_append_sheet(wb, ws, "Data");
      // @ts-ignore
      XLSX.writeFile(wb, `${type}_export_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

    const exportReportsToExcel = () => {
            // Build workbook with summary, item breakdown, and member purchases
            const wb = XLSX.utils.book_new();

            // Summary sheet
            const summary = [
                ['Report Range', reportRange],
                ['Generated At', new Date().toLocaleString()],
                ['Total Sales', filteredSales.length],
                ['Total Revenue', `${settings.currency}${periodRevenue.toFixed(2)}`]
            ];
            const wsSummary = XLSX.utils.aoa_to_sheet(summary);
            XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

            // Item breakdown
            const itemMap: Record<string, { qty: number; total: number }> = {};
            filteredSales.forEach(s => {
                s.items.forEach(it => {
                    const key = it.name;
                    if (!itemMap[key]) itemMap[key] = { qty: 0, total: 0 };
                    itemMap[key].qty += it.qty;
                    itemMap[key].total += it.qty * it.price;
                });
            });
            const itemsData = Object.keys(itemMap).map(name => ({ Item: name, Quantity: itemMap[name].qty, Total: itemMap[name].total }));
            const wsItems = XLSX.utils.json_to_sheet(itemsData);
            XLSX.utils.book_append_sheet(wb, wsItems, 'Item Breakdown');

            // Member purchases
            const memberPurchases: any[] = [];
            filteredSales.forEach(s => {
                if (s.memberId) {
                    memberPurchases.push({ Date: new Date(s.date).toLocaleString(), MemberId: s.memberId, MemberName: s.memberName || '', Total: s.total, Points: s.pointsEarned || 0 });
                }
            });
            const wsMembers = XLSX.utils.json_to_sheet(memberPurchases);
            XLSX.utils.book_append_sheet(wb, wsMembers, 'Member Purchases');

            // Detailed sales rows (one row per item) for audit/export
            const salesRows: any[] = [];
            filteredSales.forEach(s => {
                s.items.forEach(it => {
                    salesRows.push({
                        Date: new Date(s.date).toLocaleString(),
                        Receipt: s.receiptNo || s.id,
                        MemberId: s.memberId || '',
                        MemberName: s.memberName || '',
                        Item: it.name,
                        SKU: it.sku || '',
                        Quantity: it.qty,
                        UnitPrice: it.price,
                        LineTotal: (it.qty * it.price),
                        PaymentMethod: s.paymentMethod || '',
                        PointsEarned: s.pointsEarned || 0,
                        PointsRedeemed: s.pointsRedeemed || 0,
                        SaleTotal: s.total
                    });
                });
            });
            const wsSales = XLSX.utils.json_to_sheet(salesRows);
            XLSX.utils.book_append_sheet(wb, wsSales, 'Sales Detail');

            XLSX.writeFile(wb, `sales_report_${reportRange}_${new Date().toISOString().split('T')[0]}.xlsx`);
    }


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'store' | 'user' | 'product_new') => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              const res = reader.result as string;
              if (target === 'store') {
                  setSettings({...settings, storeLogo: res});
              } else if (target === 'user' && editingUser) {
                  setEditingUser({...editingUser, image: res});
              } else if (target === 'product_new') {
                  setProductForm({...productForm, image: res});
              }
          }
          reader.readAsDataURL(file);
      }
  }

  const downloadTemplate = (type: 'products' | 'members') => {
      let headers = [];
      if(type === 'products') headers = [['SKU', 'Name', 'Selling Price', 'Supplier Price', 'Stock', 'Category', 'Supplier', 'Description', 'Barcode', 'Tier 1 Qty', 'Tier 1 Price', 'Tier 2 Qty', 'Tier 2 Price', 'Tier 3 Qty', 'Tier 3 Price']];
      if(type === 'members') headers = [['Member ID', 'Name', 'Address', 'Contact', 'Email']];
      
      // @ts-ignore
      const ws = XLSX.utils.aoa_to_sheet(headers);
      // @ts-ignore
      const wb = XLSX.utils.book_new();
      // @ts-ignore
      XLSX.utils.book_append_sheet(wb, ws, "Template");
      // @ts-ignore
      XLSX.writeFile(wb, `${type}_import_template.xlsx`);
  }
  
  const handleTestPrint = () => {
      const dummySale: Sale = {
          id: 999, date: new Date().toISOString(), total: 150, subtotal: 130, tax: 10, serviceCharge: 10, discount: 0,
          items: [{id: 1, name: 'Test Item 1', price: 100, cost: 50, stock: 99, qty: 1, sku: 'TEST1'}, {id: 2, name: 'Test Item 2', price: 30, cost: 10, stock: 99, qty: 1, sku: 'TEST2'}],
          paymentMethod: 'cash', amountTendered: 200, change: 50, receiptNo: 'TEST-001', cashierId: '0', cashierName: 'System Test', status: 'completed'
      };
      // We need to briefly simulate the dummy sale as the last sale to render the receipt
      const prevSale = lastSale;
      setPrintType('bill');
      setLastSale(dummySale);
      setTimeout(() => {
          window.print();
          // Restore logic handled by state, but for test we just let it sit or revert
          // setLastSale(prevSale); // Optional: revert immediately
      }, 500);
  }

  const handleLogout = () => {
      setUser(null);
      setCart([]);
      setActivePendingSaleId(null);
  }

    if (!user) return <LoginScreen onLogin={setUser} settings={settings} setSettings={setSettings} setNetworkMode={setNetworkMode} />;

    // --- Views ---

    const layoutClass = settings.layoutStyle === 'modern' ? 'p-4 gap-4' : '';
  const sidebarClass = settings.layoutStyle === 'modern' ? 'rounded-2xl shadow-xl' : '';
  const mainClass = settings.layoutStyle === 'modern' ? 'rounded-2xl shadow-xl overflow-hidden' : '';

    // Feature flags
    // (moved to top-level imports to satisfy bundler/static parsing)

    // Calculate pending sales count for badge (use expression to avoid redeclaration)

  return (
    <div className={`flex h-screen overflow-hidden bg-gray-200 font-sans text-gray-900 ${settings.darkMode ? 'dark-mode' : ''} ${layoutClass}`}>
      {/* Background Pattern Overlay */}
      <div className={`fixed inset-0 pointer-events-none opacity-30 z-0 ${settings.bgPattern !== 'none' ? `pattern-${settings.bgPattern}` : ''}`}></div>

      {/* Sidebar */}
      <aside className={`w-20 lg:w-64 bg-white border-r flex flex-col py-6 z-20 shadow-sm transition-all duration-300 ${sidebarClass}`}>
        <div className="px-4 lg:px-6 mb-8 flex flex-col lg:flex-row items-center lg:items-start gap-3 text-center lg:text-left">
             {settings.storeLogo ? (
                 <img src={settings.storeLogo} className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl object-cover border shadow-sm" alt="Logo"/>
             ) : (
                <div className="w-10 h-10 lg:w-12 lg:h-12 shrink-0 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-primary/30">
                    <Store size={20}/>
                </div>
             )}
             <div className="hidden lg:block overflow-hidden">
                 <h1 className="font-bold text-lg leading-tight truncate text-gray-800">{settings.storeName}</h1>
                 <p className="text-xs text-gray-400">POS System</p>
             </div>
        </div>
        
        <nav className="flex-1 space-y-2 w-full px-3">
          {BUILD_MODE === 'retail' && (
            <NavBtn icon={<LayoutGrid size={20}/>} label="POS" active={view==='pos'} onClick={()=>setView('pos')}/>
          )}
          
                    {BUILD_MODE === 'restaurant' && (
                            user.role === 'chef' ? (
                                // Chefs only see the Kitchen Display
                                <NavBtn icon={<ChefHat size={20}/>} label="Kitchen View" active={view==='kitchen'} onClick={()=>setView('kitchen')}/>
                            ) : (
                                <>
                                    <NavBtn icon={<Armchair size={20}/>} label="Tables / Orders" active={view==='tables'} onClick={()=>setView('tables')}/>
                                    <NavBtn icon={<ChefHat size={20}/>} label="Kitchen View" active={view==='kitchen'} onClick={()=>setView('kitchen')}/>
                                </>
                            )
                    )}

          {(user.role === 'admin' || user.role === 'manager' || user.role === 'cashier') && (
             <>
                <NavBtn icon={<List size={20}/>} label="Sales History" active={view==='sales'} onClick={()=>setView('sales')} badge={user && (user.role === 'admin' || user.role === 'manager') ? pendingSales.length : 0} />
                {BUILD_MODE === 'retail' && user.role !== 'cashier' && <NavBtn icon={<Package size={20}/>} label="Inventory" active={view==='inventory'} onClick={()=>setView('inventory')}/>} 
                {BUILD_MODE === 'retail' && user.role !== 'cashier' && <NavBtn icon={<Users size={20}/>} label="Members" active={view==='members'} onClick={()=>setView('members')}/>} 
                {BUILD_MODE === 'retail' && user.role !== 'cashier' && <NavBtn icon={<BarChart3 size={20}/>} label="Reports / Dashboard" active={view==='reports'} onClick={()=>setView('reports')}/>} 
                {user && user.role === 'admin' && <NavBtn icon={<Settings size={20}/>} label="Settings" active={view==='settings'} onClick={()=>setView('settings')}/>} 
             </>
          )}
          <NavBtn icon={<HelpCircle size={20}/>} label="Help Center" active={view==='help'} onClick={()=>setView('help')}/>
        </nav>

        <div className="mt-auto px-3 pt-4 border-t border-gray-100">
            <button onClick={handleLogout} className="w-full p-3 flex items-center justify-center lg:justify-start gap-3 text-red-500 hover:bg-red-50 rounded-xl transition-all font-medium">
                <LogOut size={20}/>
                <span className="hidden lg:inline">Logout</span>
            </button>
        </div>
      </aside>

      {/* Main Content Area */}
    <main className={`flex-1 flex flex-col relative min-w-0 bg-[#f8f9fc] z-10 ${mainClass}`}>
        {/* Top Header */}
        <header className="h-20 bg-white/80 backdrop-blur-md flex items-center px-8 justify-between shrink-0 gap-6 border-b border-gray-100">
             <div className="flex-1 max-w-2xl">
                  {view === 'pos' && (
                        <div className="relative group" onClick={() => searchRef.current?.focus()} role="button" tabIndex={-1}>
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                            <input 
                            ref={searchRef}
                            type="text" 
                            placeholder="Search products, SKU or barcode..." 
                            className="w-full pl-12 pr-4 py-3 bg-gray-100 rounded-2xl shadow-inner border-transparent focus:border-primary/30 focus:bg-white focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            autoFocus // Auto focus for scanners
                            />
                        </div>
                    )}
                {view !== 'pos' && <h2 className="text-2xl font-bold text-gray-800 capitalize">{view === 'tables' ? 'Active Tables & Orders' : view}</h2>}
             </div>

             <div className="flex items-center gap-4">
                 {/* User Profile Pill */}
                 <div className="flex items-center gap-3 bg-white pl-2 pr-4 py-2 rounded-full shadow-sm border border-gray-100 hover:shadow-md transition-all cursor-pointer">
                     <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden border border-gray-200">
                         {user.image ? <img src={user.image} className="w-full h-full object-cover"/> : <UserCircle className="w-full h-full text-gray-400 p-1"/>}
                     </div>
                     <div className="hidden md:block">
                         <p className="text-sm font-bold text-gray-900 leading-tight">{user.name}</p>
                         <p className="text-xs text-gray-400 uppercase font-bold text-primary tracking-wider">{user.role}</p>
                     </div>
                 </div>
                 {/* Network Badge (hidden when LAN features disabled) */}
                 {!DISABLE_LAN && settings.networkMode === 'host' && (
                     <div className="flex items-center gap-2">
                         <div className="px-4 py-2 bg-red-50 border border-red-100 rounded-lg text-red-700 font-bold">HOST MODE</div>
                            <button
                            onClick={() => {
                                try {
                                    const hostAddr = settings.network?.hostAddress || window.location.hostname || '';
                                    const hostPort = settings.network?.hostPort || 3001;
                                    const url = hostAddr ? `http://${hostAddr}:${hostPort}` : window.location.origin;
                                    // try navigator.clipboard first, fallback to electronAPI if present
                                    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
                                        navigator.clipboard.writeText(url).then(() => (window as any).showPosToast('Host URL copied'))
                                            .catch(() => { try { (window as any).electronAPI?.writeClipboard?.(url); (window as any).showPosToast('Host URL copied'); } catch { (window as any).showPosToast('Copied (fallback)'); } });
                                    } else if ((window as any).electronAPI && (window as any).electronAPI.writeClipboard) {
                                        try { (window as any).electronAPI.writeClipboard(url); (window as any).showPosToast('Host URL copied'); } catch { (window as any).showPosToast('Copy failed'); }
                                    } else {
                                        try { prompt('Host URL (copy manually):', url); } catch { /* noop */ }
                                    }
                                } catch (e) {
                                    console.warn('Copy host URL failed', e);
                                    (window as any).showPosToast('Copy failed');
                                }
                            }}
                            className="px-2 py-1 bg-white border rounded text-sm"
                         >Copy URL</button>
                     </div>
                 )}
                 {!DISABLE_LAN && settings.networkMode === 'client' && (
                     <div className="flex items-center gap-3">
                         <div className={`px-3 py-2 rounded-lg font-bold text-xs ${netState === 'CONNECTED' ? 'bg-green-50 text-green-700 border border-green-100' : netState === 'CONNECTING' ? 'bg-yellow-50 text-yellow-700 border border-yellow-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                             {netState}
                         </div>
                         <div className="text-xs text-gray-400">{settings.network?.clientHost || 'No Host Configured'}</div>
                     </div>
                 )}
                 {!DISABLE_LAN && settings.networkMode === 'client' && (
                     <div className="px-3 py-2 ml-2 bg-white border rounded-lg text-sm font-bold">ROLE: {user.role?.toUpperCase()}</div>
                 )}
             </div>
        </header>

        <div className="flex-1 overflow-hidden p-4 lg:p-8 pt-4">
             {/* ... POS, Tables, Kitchen, Sales views remain mostly the same ... */}
             {view === 'pos' && (
                 <div className="h-full flex flex-col">
                     {/* POS Toolbar */}
                     <div className="flex justify-between items-center mb-6">
                        <div className="flex gap-2 bg-white p-1 rounded-xl border border-gray-200 shadow-sm">
                             <button onClick={() => setMode('picture')} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${mode==='picture'?'bg-gray-100 text-primary shadow-inner':'text-gray-500 hover:bg-gray-50'}`}>Grid</button>
                             <button onClick={() => setMode('list')} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${mode==='list'?'bg-gray-100 text-primary shadow-inner':'text-gray-500 hover:bg-gray-50'}`}>List</button>
                        </div>
                        
                        <div className="flex gap-3">
                             <button 
                                onClick={() => setShowMemberSearchModal(true)}
                                className={`px-4 py-2 rounded-xl text-sm font-bold border shadow-sm transition-all flex items-center gap-2 ${selectedMember ? 'bg-green-50 text-green-700 border-green-200' : 'bg-white text-gray-600 border-gray-100 hover:bg-gray-50'}`}
                             >
                                 <Users size={18}/>
                                 {selectedMember ? selectedMember.name : "WALK-IN CUSTOMER"}
                                 {selectedMember && <span onClick={(e) => { e.stopPropagation(); setSelectedMember(null); }} className="ml-2 bg-white/50 rounded-full p-1 hover:bg-white/80"><X size={12}/></span>}
                             </button>

                             <button onClick={() => setShowScanner(true)} className="p-2 bg-white rounded-xl shadow-sm hover:shadow-md text-gray-700 transition-all border border-gray-100"><Scan size={20}/></button>
                             {(user.role === 'cashier' || user.role === 'admin' || user.role === 'manager') && (
                                 <button onClick={() => { refreshPending(); setShowPendingModal(true); }} className="relative p-2 bg-white rounded-xl shadow-sm hover:shadow-md text-orange-500 transition-all border border-gray-100">
                                     <Clock size={20}/>
                                     {pendingSales.length > 0 && <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-white"></span>}
                                 </button>
                             )}
                        </div>
                     </div>

                     {/* Product Grid */}
                     <div className="flex-1 overflow-y-auto pr-2">
                        {mode === 'picture' ? (
                            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 pb-20">
                                {filteredProducts.map((product, idx) => (
                                    <div key={`product-${product.id}-${idx}`} onClick={() => addToCart(product)} className="bg-white rounded-2xl shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer overflow-hidden group border border-gray-100">
                                        <div className="aspect-[4/3] bg-gray-50 flex items-center justify-center relative overflow-hidden">
                                            {product.stock < 10 && <span className="absolute top-2 left-2 bg-red-500/90 backdrop-blur-sm text-white text-[10px] px-2 py-1 rounded-lg font-bold z-10 shadow-sm">Low Stock</span>}
                                            {product.image ? (
                                                <img src={product.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"/>
                                            ) : settings.storeLogo ? (
                                                <img src={settings.storeLogo} className="w-1/2 h-1/2 object-contain opacity-20 group-hover:opacity-40 transition-opacity grayscale group-hover:grayscale-0"/>
                                            ) : (
                                                <span className="text-4xl font-bold text-gray-200 group-hover:text-primary/50 transition-colors">{product.name.charAt(0)}</span>
                                            )}
                                            {/* Add Button Overlay */}
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors flex items-end justify-end p-3 opacity-0 group-hover:opacity-100">
                                                <div className="bg-white text-primary p-2 rounded-full shadow-lg translate-y-4 group-hover:translate-y-0 transition-transform">
                                                    <Plus size={20} strokeWidth={3}/>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="p-4">
                                            <h3 className="font-bold text-gray-800 truncate text-sm md:text-base">{product.name}</h3>
                                            <div className="flex justify-between items-end mt-2">
                                                <div className="flex flex-col">
                                                    <p className="text-lg font-extrabold text-primary">{settings.currency}{product.price.toFixed(2)}</p>
                                                </div>
                                                <p className="text-xs text-gray-400 font-medium">{product.stock} left</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-50 border-b uppercase text-xs text-gray-500 font-bold tracking-wider">
                                        <tr>
                                            <th className="p-4 text-left pl-6">Product Info</th>
                                            <th className="p-4 text-center">Stock</th>
                                            <th className="p-4 text-right">Price</th>
                                            <th className="p-4 text-center pr-6">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filteredProducts.map((p, idx) => (
                                            <tr key={`product-${p.id}-${idx}`} className="hover:bg-gray-50 transition-colors group">
                                                <td className="p-4 pl-6">
                                                    <div className="font-bold text-gray-800">{p.name}</div>
                                                    <div className="text-xs text-gray-400 font-mono">{p.sku}</div>
                                                </td>
                                                <td className={`p-4 text-center font-medium ${p.stock < 10 ? 'text-red-500' : 'text-gray-600'}`}>{p.stock}</td>
                                                <td className="p-4 text-right font-bold text-gray-800">{settings.currency}{p.price.toFixed(2)}</td>
                                                <td className="p-4 text-center pr-6">
                                                    <button onClick={()=>addToCart(p)} className="bg-gray-100 hover:bg-primary hover:text-white text-primary p-2 rounded-lg transition-all"><Plus size={16}/></button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                     </div>
                 </div>
             )}

             {view === 'tables' && (
                <div className="h-full overflow-y-auto flex flex-col">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800">Active Tables</h2>
                            <p className="text-gray-500 text-sm">Manage restaurant dining areas and orders</p>
                        </div>
                        <button 
                            onClick={() => setShowMergeModal(true)}
                            className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl font-bold hover:bg-gray-50 hover:border-blue-300 hover:text-blue-600 transition-all flex items-center gap-2 shadow-sm"
                        >
                            <ArrowRightLeft size={18}/> Merge Tables
                        </button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                        {pendingSales.map(sale => (
                            <div key={`sale-${sale.id}`} onClick={() => loadPendingSale(sale)} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:border-primary hover:shadow-md cursor-pointer transition-all flex flex-col h-48 relative group">
                                {sale.queued && (
                                    <div className="absolute top-3 left-3 bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full text-xs font-bold">QUEUED</div>
                                )}
                                <div className="flex justify-between items-start mb-2">
                                    <div className="bg-orange-100 text-orange-600 p-2 rounded-lg">
                                        <Armchair size={24}/>
                                    </div>
                                    <span className="text-xs font-mono text-gray-400">#{sale.receiptNo}</span>
                                </div>
                                <h3 className="font-bold text-xl text-gray-800 mb-1">{sale.tableName || 'Unknown Table'}</h3>
                                <p className="text-sm text-gray-500 mb-auto">{sale.items.length} items • {sale.guestCount} guests</p>
                                
                                <div className="border-t pt-3 flex justify-between items-end">
                                    <span className="text-xs text-gray-400">{new Date(sale.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                    <span className="font-extrabold text-xl text-primary">{settings.currency}{sale.total.toFixed(2)}</span>
                                </div>
                                <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex flex-col gap-2 items-center justify-center backdrop-blur-[2px]">
                                    <button onClick={(e) => { e.stopPropagation(); loadPendingSale(sale); }} className="bg-white text-primary px-6 py-2 rounded-full font-bold shadow-lg transform scale-90 group-hover:scale-100 transition-transform hover:bg-primary hover:text-white">
                                        Manage Order
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); setSplitTargetSale(sale); setShowSplitModal(true); }} className="bg-white text-blue-600 px-6 py-2 rounded-full font-bold shadow-lg transform scale-90 group-hover:scale-100 transition-transform hover:bg-blue-600 hover:text-white flex items-center gap-2">
                                        <ArrowRightLeft size={16}/> Split Bill
                                    </button>
                                </div>
                            </div>
                        ))}
                        {pendingSales.length === 0 && (
                             <div className="col-span-full flex flex-col items-center justify-center py-20 text-gray-400 opacity-50">
                                 <Armchair size={64} className="mb-4"/>
                                 <p className="text-xl font-medium">No Active Tables</p>
                                 <p className="text-sm">Start a new order in POS and assign a table.</p>
                             </div>
                        )}
                    </div>
                </div>
             )}

             {view === 'kitchen' && (
                 <div className="h-full overflow-y-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {pendingSales.map(sale => (
                                <div key={`sale-${sale.id}`} className="bg-white rounded-xl border-2 border-gray-200 overflow-hidden flex flex-col">
                                 <div className="bg-gray-50 p-3 border-b border-gray-200 flex justify-between items-center">
                                     <div>
                                         <h4 className="font-bold text-lg">{sale.tableName || 'No Table'}</h4>
                                         <p className="text-xs text-gray-500">#{sale.receiptNo}</p>
                                     </div>
                                     <div className="text-right">
                                         <span className="block text-xs font-bold text-gray-500">{new Date(sale.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                         <span className="block text-xs text-gray-400">Server: {sale.cashierName}</span>
                                     </div>
                                 </div>
                                 <div className="p-4 flex-1 overflow-y-auto max-h-64">
                                     <ul className="space-y-2">
                                         {sale.items.map((item, i) => (
                                             <li key={`${sale.id}-${item.id}-${i}`} className="flex justify-between items-start text-sm">
                                                 <span className="font-bold w-6 text-gray-600">{item.qty}x</span>
                                                 <span className="flex-1 font-medium text-gray-800">{item.name}</span>
                                             </li>
                                         ))}
                                     </ul>
                                 </div>
                                 <div className="p-3 bg-gray-50 border-t border-gray-200">
                                     <button onClick={() => loadPendingSale(sale)} className="w-full bg-green-500 text-white py-2 rounded-lg font-bold text-sm hover:bg-green-600">Mark Served / Pay</button>
                                 </div>
                             </div>
                        ))}
                    </div>
                 </div>
             )}
             
             {view === 'sales' && (
                 <div className="h-full bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
                     <div className="p-6 border-b flex justify-between items-center">
                         <h2 className="font-bold text-lg">Sales History</h2>
                         <div className="flex gap-2">
                             <button onClick={() => { refreshPending(); setShowPendingModal(true); }} className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg border border-orange-200 flex items-center gap-2"><Clock size={18}/> Pending Orders</button>
                             <button onClick={() => { setPrintType('bill'); setTimeout(() => window.print(), 100); }} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg flex items-center gap-2"><Printer size={18}/> Print Report</button>
                         </div>
                     </div>
                     <div className="flex-1 overflow-y-auto p-0">
                         <table className="w-full text-sm text-left">
                             <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs sticky top-0">
                                 <tr>
                                     <th className="p-4 pl-6">Receipt #</th>
                                     <th className="p-4">Date</th>
                                     <th className="p-4">Cashier</th>
                                     <th className="p-4 text-right">Amount</th>
                                     <th className="p-4 text-center">Status</th>
                                     <th className="p-4 text-center">Actions</th>
                                 </tr>
                             </thead>
                             <tbody className="divide-y divide-gray-50">
                                             {salesHistory.map(sale => (
                                                 <tr key={`sale-${sale.id}`} className={`hover:bg-gray-50 ${sale.status === 'void' ? 'opacity-50 bg-red-50' : ''}`}>
                                         <td className="p-4 pl-6 font-mono font-medium text-gray-700">{sale.receiptNo}</td>
                                         <td className="p-4 text-gray-500">{new Date(sale.date).toLocaleString()}</td>
                                         <td className="p-4">{sale.cashierName}</td>
                                         <td className="p-4 text-right font-bold">{settings.currency}{sale.total.toFixed(2)}</td>
                                         <td className="p-4 text-center">
                                             <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                 sale.status === 'completed' ? 'bg-green-100 text-green-700' : 
                                                 sale.status === 'pending' ? 'bg-orange-100 text-orange-700' : 
                                                 'bg-red-100 text-red-700'
                                             }`}>
                                                 {sale.status === 'completed' ? 'PAID' : sale.status === 'pending' ? 'PENDING_PAYMENT' : 'VOIDED'}
                                             </span>
                                         </td>
                                         <td className="p-4 text-center flex justify-center gap-2">
                                             {sale.status !== 'void' && (
                                                 <>
                                                     {(user.role === 'admin' || user.role === 'manager') && (
                                                         <button onClick={() => initiateVoid(sale)} className="text-red-500 hover:bg-red-50 px-3 py-1 rounded border border-red-200 text-xs font-bold transition-colors">VOID</button>
                                                     )}
                                                     <button onClick={() => { setLastSale(sale); setPrintType('bill'); setTimeout(()=>window.print(), 100); }} className="text-gray-500 hover:bg-gray-100 p-1 rounded"><Printer size={16}/></button>
                                                 </>
                                             )}
                                         </td>
                                     </tr>
                                 ))}
                             </tbody>
                         </table>
                     </div>
                 </div>
             )}

             {view === 'settings' && (
                <SettingsView 
                    settings={settings}
                    setSettings={setSettings}
                    settingsTab={settingsTab}
                    setSettingsTab={setSettingsTab}
                    usersList={usersList}
                    setEditingUser={setEditingUser}
                    setShowTestScanner={setShowTestScanner}
                    onStoreLogoUpload={(e: any) => handleImageUpload(e, 'store')}
                    handleTestPrint={handleTestPrint}
                    user={user}
                    setNetworkMode={setNetworkMode}
                />
             )}
             {view === 'help' && <HelpView usersList={usersList} />}
             
             {view === 'inventory' && (
                 <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-full flex flex-col overflow-hidden">
                      <div className="p-6 border-b flex justify-between items-center">
                          <h2 className="font-bold text-lg">Product Inventory</h2>
                          <div className="flex gap-2">
                               <button onClick={() => downloadTemplate('products')} className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2">
                                    <Download size={14}/> Template
                               </button>
                               <button onClick={() => handleExportData('products')} className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2">
                                    <FileSpreadsheet size={14}/> Export
                               </button>
                               <label className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2 cursor-pointer">
                                    <Upload size={14}/> Import
                                    <input type="file" accept=".xlsx" hidden onChange={(e) => handleFileUpload(e, 'products')}/>
                               </label>
                               <button onClick={openAddProduct} className="btn-primary flex items-center gap-2 text-xs"><Plus size={16}/> Add New</button>
                          </div>
                      </div>
                      <div className="flex-1 overflow-y-auto p-0">
                          <table className="w-full text-sm text-left">
                              <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs sticky top-0">
                                  <tr>
                                      <th className="p-4 pl-6">Product</th>
                                      <th className="p-4">Category</th>
                                      <th className="p-4 text-right">Cost</th>
                                      <th className="p-4 text-right">Price</th>
                                      <th className="p-4 text-center">Stock</th>
                                      <th className="p-4 text-center">Actions</th>
                                  </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-50">
                                  {products.map((p, idx) => (
                                      <tr key={`product-${p.id}-${idx}`} className="hover:bg-gray-50">
                                          <td className="p-4 pl-6">
                                              <div className="font-bold text-gray-900">{p.name}</div>
                                              <div className="text-xs text-gray-400 font-mono">{p.sku}</div>
                                              {(p.tier1Qty || p.tier2Qty || p.tier3Qty) && (
                                                  <div className="text-[10px] text-orange-600 bg-orange-50 inline-block px-1 rounded mt-1">
                                                      Bulk Pricing Active
                                                  </div>
                                              )}
                                          </td>
                                          <td className="p-4"><span className="bg-gray-100 px-2 py-1 rounded text-xs font-medium text-gray-600">{p.category}</span></td>
                                          <td className="p-4 text-right text-gray-500">{settings.currency}{p.cost.toFixed(2)}</td>
                                          <td className="p-4 text-right font-bold">{settings.currency}{p.price.toFixed(2)}</td>
                                          <td className="p-4 text-center">{p.stock}</td>
                                          <td className="p-4 text-center flex justify-center gap-2">
                                              <button onClick={() => openEditProduct(p)} className="text-gray-400 hover:text-blue-500 transition-colors p-1"><Pencil size={16}/></button>
                                              <button onClick={() => handleDeleteProduct(p.id)} className="text-gray-400 hover:text-red-500 transition-colors p-1"><Trash2 size={16}/></button>
                                          </td>
                                      </tr>
                                  ))}
                              </tbody>
                          </table>
                      </div>
                 </div>
             )}
             
             {view === 'members' && (
                 <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-full flex flex-col overflow-hidden">
                      <div className="p-6 border-b flex justify-between items-center">
                          <h2 className="font-bold text-lg">Registered Members</h2>
                          <div className="flex gap-2">
                               <button onClick={() => downloadTemplate('members')} className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2">
                                    <Download size={14}/> Template
                               </button>
                               <button onClick={() => handleExportData('members')} className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2">
                                    <FileSpreadsheet size={14}/> Export
                               </button>
                               <label className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-gray-50 text-gray-600 flex items-center gap-2 cursor-pointer">
                                    <Upload size={14}/> Import
                                    <input type="file" accept=".xlsx" hidden onChange={(e) => handleFileUpload(e, 'members')}/>
                               </label>
                               <button onClick={() => setShowAddMember(true)} className="btn-primary flex items-center gap-2 text-xs"><Plus size={16}/> New Member</button>
                                                            {user && (user.role === 'admin' || user.role === 'manager') && (
                                                                <button onClick={() => setShowResetAllModal(true)} className="px-3 py-2 text-xs font-bold border rounded-lg hover:bg-red-50 text-red-600 flex items-center gap-2">
                                                                        <span className="font-bold">Reset All Points</span>
                                                                </button>
                                                            )}
                          </div>
                      </div>
                      <div className="flex-1 overflow-y-auto p-0">
                          {members.length === 0 ? (
                              <div className="flex flex-col items-center justify-center h-full text-gray-400">
                                  <UserCircle size={48} className="mb-4 opacity-50"/>
                                  <p>No members found.</p>
                              </div>
                          ) : (
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs sticky top-0">
                                    <tr>
                                        <th className="p-4 pl-6">Member Details</th>
                                        <th className="p-4">Contact Info</th>
                                        <th className="p-4 text-center">Points</th>
                                        <th className="p-4 text-center">Joined</th>
                                        <th className="p-4 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {members.map(m => (
                                        <tr key={m.id} className="hover:bg-gray-50">
                                            <td className="p-4 pl-6 flex items-center gap-3">
                                                <button onClick={() => { setMemberDetailsMember(m); setShowMemberDetails(true); }} className="flex items-center gap-3 text-left">
                                                  <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 font-bold text-xs">
                                                      {m.name.charAt(0)}
                                                  </div>
                                                  <div>
                                                      <div className="font-bold text-gray-900">{m.name}</div>
                                                      <div className="text-xs text-gray-400 font-mono">{m.memberId}</div>
                                                  </div>
                                                </button>
                                            </td>
                                            <td className="p-4 text-gray-600 space-y-1">
                                                {m.phone && <div className="flex items-center gap-2 text-xs"><Phone size={12}/> {m.phone}</div>}
                                                {m.email && <div className="flex items-center gap-2 text-xs"><Mail size={12}/> {m.email}</div>}
                                            </td>
                                            <td className="p-4 text-center font-bold text-primary">{m.points}</td>
                                            <td className="p-4 text-center text-xs text-gray-500">{new Date(m.joinDate).toLocaleDateString()}</td>
                                            <td className="p-4 text-center flex justify-center gap-2">
                                                <button onClick={() => setEditingMember(m)} className="text-gray-400 hover:text-blue-500 transition-colors p-1"><Pencil size={16}/></button>
                                                                                                {user && (user.role === 'admin' || user.role === 'manager') && (
                                                                                                    <button onClick={() => { setResettingMember(m); setShowResetMemberModal(true); }} className="text-gray-400 hover:text-yellow-600 transition-colors p-1" title="Reset Points"><span className="text-sm font-bold">Reset</span></button>
                                                                                                )}
                                                                                                <button onClick={() => handleDeleteMember(m.id)} className="text-gray-400 hover:text-red-500 transition-colors p-1"><Trash2 size={16}/></button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                          )}
                      </div>
                 </div>
             )}

             {view === 'reports' && (
                 <div className="h-full overflow-y-auto bg-gray-50 p-6">
                     <div className="max-w-6xl mx-auto space-y-6">
                         <div className="flex justify-between items-center">
                                                         <h2 className="text-2xl font-bold text-gray-800">Business Dashboard</h2>
                                                         <div className="flex gap-2">
                                                             <button className="btn-primary flex items-center gap-2" onClick={() => window.print()}><Printer size={16}/> Print Report</button>
                                                             <button className="btn-white flex items-center gap-2" onClick={() => exportReportsToExcel()}><FileSpreadsheet size={16}/> Export Excel</button>
                                                         </div>
                         </div>

                         {/* Report Filters */}
                         <div className="flex items-center gap-3 mt-4">
                           <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-gray-200">
                             <span className="text-xs text-gray-500 font-bold">Period</span>
                             <select className="input text-sm" value={reportRange} onChange={(e)=>setReportRange(e.target.value as any)}>
                               <option value="today">End of Day</option>
                               <option value="week">Weekly</option>
                               <option value="month">Monthly</option>
                             </select>
                           </div>
                           <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-gray-200">
                             <span className="text-xs text-gray-500 font-bold">Customer</span>
                             <select className="input text-sm" value={reportMemberId} onChange={(e)=>setReportMemberId(e.target.value)}>
                               <option value="">All Customers</option>
                               {members.map(m => (
                                 <option key={m.id} value={m.id}>{m.name}</option>
                               ))}
                             </select>
                           </div>
                           <div className="text-xs text-gray-400">Showing {filteredSales.length} completed sale(s)</div>
                         </div>

                         {/* Stats Cards */}
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                             {/* Period Summary */}
                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-2">
                                     <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl"><Banknote size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Period Revenue</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{settings.currency}{periodRevenue.toFixed(2)}</h3>
                                 <p className="text-xs text-gray-400 mt-1">{filteredSales.length} sale(s)</p>
                             </div>
                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-2">
                                     <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl"><ShoppingCart size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Sales Count</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{periodSalesCount}</h3>
                                 <p className="text-xs text-gray-400 mt-1">Avg: {settings.currency}{(periodSalesCount ? (periodRevenue/periodSalesCount) : 0).toFixed(2)}</p>
                             </div>

                             {/* Today's Stats */}
                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-4">
                                     <div className="p-3 bg-blue-50 text-blue-600 rounded-xl"><Banknote size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Today's Revenue</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{settings.currency}{dashboardStats?.revenueToday?.toFixed(2) || '0.00'}</h3>
                             </div>
                             
                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-4">
                                     <div className="p-3 bg-purple-50 text-purple-600 rounded-xl"><ShoppingCart size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Sales Today</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{dashboardStats?.salesTodayCount || 0}</h3>
                             </div>

                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-4">
                                     <div className="p-3 bg-orange-50 text-orange-600 rounded-xl"><AlertCircle size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Low Stock</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{dashboardStats?.lowStockCount || 0}</h3>
                                 <p className="text-xs text-orange-500 font-medium">Items need reordering</p>
                             </div>

                             <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
                                 <div className="flex justify-between items-start mb-4">
                                     <div className="p-3 bg-green-50 text-green-600 rounded-xl"><Package size={24}/></div>
                                     <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Products</span>
                                 </div>
                                 <h3 className="text-3xl font-extrabold text-gray-900">{dashboardStats?.totalProducts || 0}</h3>
                             </div>
                         </div>
                         
                         <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                             <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><TrendingUp size={20}/> Sales History</h3>
                             <div className="overflow-x-auto">
                                 <table className="w-full text-sm text-left">
                                     <thead className="bg-gray-50 text-gray-500 font-bold uppercase text-xs">
                                         <tr>
                                             <th className="p-3 pl-4">Time</th>
                                             <th className="p-3">Receipt</th>
                                             <th className="p-3">Cashier</th>
                                             <th className="p-3 text-right">Amount</th>
                                             <th className="p-3 text-center">Status</th>
                                         </tr>
                                     </thead>
                                     <tbody className="divide-y divide-gray-50">
                                         {salesHistory.slice(0, 10).map(sale => (
                                             <tr key={`sale-${sale.id}`}>
                                                 <td className="p-3 pl-4 text-gray-500">{new Date(sale.date).toLocaleTimeString()}</td>
                                                 <td className="p-3 font-mono">{sale.receiptNo}</td>
                                                 <td className="p-3">{sale.cashierName}</td>
                                                 <td className="p-3 text-right font-bold">{settings.currency}{sale.total.toFixed(2)}</td>
                                                 <td className="p-3 text-center">
                                                     <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                                                         sale.status === 'completed' ? 'bg-green-100 text-green-700' : 
                                                         sale.status === 'void' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                                                     }`}>{sale.status}</span>
                                                 </td>
                                             </tr>
                                         ))}
                                     </tbody>
                                 </table>
                                 {salesHistory.length > 10 && <p className="text-center text-xs text-gray-400 mt-4">Showing recent 10 transactions. View Sales History for more.</p>}
                             </div>
                         </div>
                     </div>
                 </div>
             )}
        </div>
      </main>

      {/* Right Sidebar (Cart) - Floating if Modern Layout */}
            {view === 'pos' && (
                <aside className={`w-96 bg-white border-l flex flex-col shadow-2xl z-30 relative ${sidebarClass} ${settings.layoutStyle === 'modern' ? 'my-4 mr-4 border-none' : ''} sticky top-4 h-[calc(100vh-4rem)] overflow-y-auto`}>
            <div className="p-6 border-b flex flex-col gap-1">
                <h2 className="font-bold text-xl text-gray-800 flex items-center gap-2">{paymentConfirmed ? '✅ Payment Complete' : 'Order Summary'}</h2>
                <div className="flex justify-between items-center text-sm text-gray-400">
                     <p>{paymentConfirmed ? 'Transaction completed' : (activePendingSaleId ? `Table: ${tableName || '#' + activePendingSaleId}` : 'New Order')}</p>
                     {!paymentConfirmed && cart.length > 0 && <button onClick={clearCart} className="text-red-400 hover:text-red-500 text-xs flex items-center gap-1 font-bold"><Trash2 size={12}/> Clear</button>}
                </div>
            </div>
            
            {paymentConfirmed ? (
                // PAYMENT SUCCESS SCREEN
                <div className="flex-1 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-green-50 to-white space-y-6">
                    <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-5xl animate-pulse">✓</div>
                    <div className="text-center">
                        <h2 className="text-2xl font-bold text-green-700 mb-2">Payment Successful!</h2>
                        <p className="text-gray-500 text-sm">Transaction completed successfully</p>
                    </div>
                    
                    <div className="w-full bg-gray-50 p-4 rounded-xl space-y-3 border-l-4 border-green-500">
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Amount Tendered:</span>
                            <span className="font-bold">{settings.currency}{parseFloat(amountTendered || '0').toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Total:</span>
                            <span className="font-bold">{settings.currency}{cartTotal.toFixed(2)}</span>
                        </div>
                        <div className="border-t border-gray-200 pt-3 mt-3 flex justify-between">
                            <span className="font-bold text-gray-800">Change Due:</span>
                            <span className="text-xl font-bold text-green-600">{settings.currency}{Math.abs(changeDueAdjusted).toFixed(2)}</span>
                        </div>
                    </div>

                    <button 
                        onClick={() => {
                            setPaymentConfirmed(false);
                            setProducts(db.getProducts()); 
                            setCart([]);
                            setSelectedMember(null);
                            setAmountTendered('');
                            setPaymentReference('');
                            setSelectedPaymentMethod('');
                            setManualDiscount(0);
                            setManualDiscountReason('');
                            setRedeemPoints(false);
                            setRedeemPointsToUse(null);
                            setActivePendingSaleId(null);
                            setTableName('');
                            setGuestCount(1);
                            refreshPending();
                        }}
                        className="w-full p-4 bg-primary text-white font-bold rounded-xl hover:bg-primary-dark transition-all active:scale-95"
                    >
                        ➕ New Transaction
                    </button>
                </div>
            ) : (
                <div>
                    {/* Restaurant Info Inputs */}
                    {settings.appMode === 'restaurant' && (
                        <div className="px-6 pt-4 pb-2 grid grid-cols-2 gap-2">
                             <input 
                                placeholder="Table Name/No." 
                                className="input text-sm"
                                value={tableName}
                                onChange={(e) => setTableName(e.target.value)}
                             />
                             <input 
                                type="number" 
                                placeholder="Guests" 
                                className="input text-sm"
                                value={guestCount}
                                onChange={(e) => setGuestCount(parseInt(e.target.value) || 1)}
                             />
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                        {cart.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-gray-300 space-y-4">
                                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center">
                                     <ShoppingCart size={32} className="opacity-50"/>
                                </div>
                                <p className="font-medium">No items added</p>
                            </div>
                        ) : (
                            cart.map(item => {
                                const price = getPrice(item);
                                const isWholesale = price !== item.price;
                                return (
                                    <div key={item.id} className="flex items-center gap-4">
                                        <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center shrink-0 overflow-hidden relative border border-gray-100">
                                            {item.image ? <img src={item.image} className="w-full h-full object-cover"/> : <span className="font-bold text-gray-400">{item.name.charAt(0)}</span>}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-bold text-sm truncate text-gray-800">{item.name}</h4>
                                            <div className="flex flex-col">
                                                <div className="text-xs text-gray-500">{settings.currency}{price.toFixed(2)}</div>
                                                {isWholesale && <span className="text-[9px] bg-green-100 text-green-700 px-1 rounded w-fit font-bold">Bulk Deal</span>}
                                            </div>
                                        </div>
                                        <div className="flex items-center bg-gray-50 rounded-lg p-1 border border-gray-100">
                                            <button onClick={() => updateQty(item.id, -1)} className="p-1 hover:bg-white hover:shadow rounded-md transition-all text-gray-500"><Minus size={12}/></button>
                                            <span className="w-8 text-center text-sm font-bold">{item.qty}</span>
                                            <button onClick={() => updateQty(item.id, 1)} className="p-1 hover:bg-white hover:shadow rounded-md transition-all text-primary"><Plus size={12}/></button>
                                        </div>
                                        <div className="text-right w-16 font-bold text-sm text-gray-800">
                                            {settings.currency}{(price * item.qty).toFixed(2)}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="p-6 bg-gray-50 border-t space-y-4">
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm text-gray-500">
                                <span>Subtotal</span>
                                <span>{settings.currency}{cartSubTotal.toFixed(2)}</span>
                            </div>
                            {settings.taxRate > 0 && (
                                 <div className="flex justify-between text-sm text-gray-500">
                                    <span>Tax ({settings.taxRate}%)</span>
                                    <span>{settings.currency}{taxAmount.toFixed(2)}</span>
                                </div>
                            )}
                            {settings.serviceChargeRate > 0 && (
                                <div className="flex justify-between text-sm text-gray-500">
                                    <span>Service Chg. ({settings.serviceChargeRate}%)</span>
                                    <span>{settings.currency}{serviceChargeAmount.toFixed(2)}</span>
                                </div>
                            )}
                            {manualDiscount > 0 && (
                                <div className="flex justify-between text-sm text-red-500 font-bold">
                                    <span>Discount</span>
                                    <span>-{settings.currency}{manualDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {/* Points Redemption Preview / Toggle */}
                            {selectedMember && settings.bonusSystemEnabled && !activePendingSaleId && (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm text-gray-700">
                                        <div className="flex items-center gap-2">
                                            <input id="redeemPoints" type="checkbox" className="accent-primary" checked={redeemPoints} onChange={(e) => { setRedeemPoints(e.target.checked); if (!e.target.checked) setRedeemPointsToUse(null); else setRedeemPointsToUse(redeemPreview.pointsToUse); }} />
                                            <label htmlFor="redeemPoints" className="text-xs">Redeem points</label>
                                        </div>
                                        <div className="text-right text-xs">
                                            <div>Points: <span className="font-bold">{redeemPreview.pointsAvailable}</span></div>
                                            <div className="text-gray-500">Suggested value: <span className="font-bold">{settings.currency}{redeemPreview.redeemValue.toFixed(2)}</span></div>
                                        </div>
                                    </div>

                                    {redeemPoints && (
                                        <div className="p-3 bg-white border rounded-lg">
                                            <label className="label text-xs font-bold">Points to Redeem</label>
                                            <div className="flex items-center gap-2">
                                                <input 
                                                    type="number" 
                                                    className="input w-40"
                                                    min={0}
                                                    step={1}
                                                    value={redeemPointsToUse ?? redeemPreview.pointsToUse}
                                                    onChange={(e) => {
                                                        const pv = settings.pointRedemptionValue || 0;
                                                        const avail = redeemPreview.pointsAvailable || 0;
                                                        const maxByValue = pv > 0 ? Math.floor(cartTotal / pv) : avail;
                                                        const maxAllowed = Math.min(avail, maxByValue);
                                                        let v = parseInt(e.target.value || '0');
                                                        if (isNaN(v) || v < 0) v = 0;
                                                        if (v > maxAllowed) v = maxAllowed;
                                                        setRedeemPointsToUse(v);
                                                    }}
                                                />
                                                <div className="text-xs text-gray-500">
                                                    <div>Max usable: <span className="font-bold">{Math.min(redeemPreview.pointsAvailable, Math.floor((settings.pointRedemptionValue || 0) > 0 ? Math.floor(cartTotal / (settings.pointRedemptionValue || 0)) : redeemPreview.pointsAvailable))}</span></div>
                                                    <div>Value: <span className="font-bold">{settings.currency}{((redeemPointsToUse ?? redeemPreview.pointsToUse) * (settings.pointRedemptionValue || 0)).toFixed(2)}</span></div>
                                                </div>
                                            </div>
                                            <div className="mt-2 text-sm">
                                                <div>Points used: <span className="font-bold">{redeemPointsToUse ?? redeemPreview.pointsToUse}</span></div>
                                                <div>Peso value: <span className="font-bold">{settings.currency}{(((redeemPointsToUse ?? redeemPreview.pointsToUse) * (settings.pointRedemptionValue || 0))).toFixed(2)}</span></div>
                                                <div>Final total: <span className="font-bold">{settings.currency}{Math.max(0, (cartTotal - (((redeemPointsToUse ?? redeemPreview.pointsToUse) * (settings.pointRedemptionValue || 0))))).toFixed(2)}</span></div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="flex justify-between text-2xl font-bold text-gray-900 pt-4 border-t border-gray-200/50">
                                <span>Total</span>
                                <span>{settings.currency}{Math.max(0, (cartTotal - appliedRedemptionValue)).toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Amount Tendered Input - Cash Payment */}
                        <div className="space-y-3 bg-blue-50 p-4 rounded-xl border border-blue-200">
                            <label className="label text-sm font-bold text-blue-900">Amount Tendered (Cash)</label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600 font-bold text-lg">{settings.currency}</span>
                                <input 
                                    type="number" 
                                    className="w-full pl-10 p-3 bg-white rounded-lg text-xl font-bold focus:outline-none focus:ring-2 focus:ring-primary border border-blue-300"
                                    placeholder="0.00"
                                    value={amountTendered}
                                    onChange={e => setAmountTendered(e.target.value)}
                                />
                            </div>
                            <div className="flex gap-2 flex-wrap">
                                {Array.from(new Set([
                                    parseFloat(cartTotal.toFixed(2)),
                                    Math.ceil(cartTotal),
                                    Math.ceil(cartTotal / 100) * 100,
                                    100, 200, 500
                                ])).filter(a => !isNaN(a) && a > 0).map((amt) => (
                                    <button key={amt} onClick={() => setAmountTendered(String(amt))} className="px-3 py-1 bg-white border border-blue-300 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-100 transition-all active:scale-95">
                                        {settings.currency}{amt % 1 === 0 ? String(amt) : amt.toFixed(2)}
                                    </button>
                                ))}
                            </div>
                            {parseFloat(amountTendered || '0') > 0 && (
                                <div className={`flex justify-between items-center p-2 rounded-lg font-bold ${changeDueAdjusted >= 0 ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                                        <span>{changeDueAdjusted >= 0 ? 'Change Due:' : 'Still Owe:'}</span>
                                        <span className="text-lg">{settings.currency}{Math.abs(changeDueAdjusted).toFixed(2)}</span>
                                    </div>
                            )}
                        </div>

                        <div className="flex gap-2">
                    {(user.role === 'admin' || user.role === 'manager') && (
                        <button onClick={() => setShowDiscountModal(true)} className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-600 px-3 rounded-2xl" title="Add Discount">
                            <Tag size={20}/>
                        </button>
                    )}
                    
                    {/* Dynamic Buttons based on Role and Mode */}
                    
                    {settings.appMode === 'restaurant' ? (
                        <>
                            <button
                                disabled={cart.length === 0}
                                onClick={() => handleCreateOrder('unpaid')}
                                className="flex-1 bg-orange-500 hover:bg-orange-600 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-orange-500/30 transition-all disabled:opacity-50 disabled:shadow-none active:scale-95 flex flex-col items-center justify-center gap-1"
                            >
                                <ChefHat size={18} />
                                {activePendingSaleId ? 'Update Order' : 'Send to Kitchen'}
                            </button>
                            <button
                                disabled={cart.length === 0 || changeDueAdjusted < 0}
                                onClick={() => handleCreateOrder('Cash')}
                                className="flex-1 bg-primary hover:bg-primary-dark text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-primary/30 transition-all disabled:opacity-50 disabled:shadow-none active:scale-95"
                            >
                                💰 Complete Sale
                            </button>
                        </>
                    ) : (
                        // Retail Mode Buttons
                        user.role === 'teller' ? (
                            <button disabled={cart.length === 0} onClick={() => handleCreateOrder('unpaid')} className="flex-1 bg-orange-500 hover:bg-orange-600 text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-orange-500/30 transition-all disabled:opacity-50 disabled:shadow-none active:scale-95">
                                Submit to Cashier
                            </button>
                        ) : (user.role === 'cashier' || user.role === 'admin') ? (
                            <button disabled={cart.length === 0 || changeDueAdjusted < 0} onClick={() => handleCreateOrder('Cash')} className="flex-1 bg-primary hover:bg-primary-dark text-white py-4 rounded-2xl font-bold text-lg shadow-lg shadow-primary/30 transition-all disabled:opacity-50 disabled:shadow-none active:scale-95">
                                💰 Complete Sale
                            </button>
                        ) : (
                            <button disabled className="flex-1 bg-gray-200 text-gray-500 py-4 rounded-2xl font-bold text-lg">
                                Waiting for Cashier
                            </button>
                        )
                    )}
                        </div>
                    </div>
                </div>
            )}

                        {/* Member Details / Purchase History Modal */}
                        {showMemberDetails && memberDetailsMember && (
                            <div className="fixed inset-0 bg-black/40 z-40 flex items-center justify-center">
                                <div className="bg-white rounded-2xl shadow-lg w-11/12 max-w-3xl p-6 relative">
                                    <div className="flex justify-between items-center mb-4">
                                        <div>
                                            <h3 className="text-lg font-bold">{memberDetailsMember.name} — Purchase History</h3>
                                            <div className="text-xs text-gray-500">Member ID: {memberDetailsMember.memberId} • Points: {memberDetailsMember.points}</div>
                                        </div>
                                        <div>
                                            <button onClick={() => { setShowMemberDetails(false); setMemberDetailsMember(null); }} className="text-gray-400 hover:text-gray-700"><X size={18}/></button>
                                        </div>
                                    </div>
                                    <div className="max-h-80 overflow-y-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                                                <tr>
                                                    <th className="p-2">Date & Time</th>
                                                    <th className="p-2">Items</th>
                                                    <th className="p-2 text-right">Total</th>
                                                    <th className="p-2 text-center">Points Earned</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {db.getSales({}).filter(s => s.memberId === memberDetailsMember.memberId).map(s => (
                                                    <tr key={s.id} className="border-b">
                                                        <td className="p-2 text-xs text-gray-500">{new Date(s.date).toLocaleString()}</td>
                                                        <td className="p-2 text-xs">
                                                            {s.items.map(it => `${it.name} x${it.qty}`).join(', ')}
                                                        </td>
                                                        <td className="p-2 text-right font-bold">{settings.currency}{(s.total || 0).toFixed(2)}</td>
                                                        <td className="p-2 text-center font-bold text-primary">{s.pointsEarned || 0}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}
                        {/* Reset confirmation modal for a single member */}
                        {showResetMemberModal && resettingMember && (
                            <Modal isOpen={showResetMemberModal} onClose={() => { setShowResetMemberModal(false); setResettingMember(null); }} title={`Reset Points — ${resettingMember.name}`}>
                                <div className="p-4">
                                    <p className="mb-4 text-sm text-gray-700">This will set <strong>{resettingMember.name}</strong>'s points to <strong>0</strong>. Purchase history will not be affected. This action cannot be undone.</p>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setShowResetMemberModal(false); setResettingMember(null); }} className="px-3 py-2 rounded border">Cancel</button>
                                        <button onClick={() => {
                                            try {
                                                                const prev = db.resetMemberPoints(resettingMember.memberId, { id: user?.id, name: user?.name });
                                                                setMembers(db.getMembers());
                                                                setShowResetMemberModal(false);
                                                                setResettingMember(null);
                                                                setAuditLogs(db.getAuditLogs());
                                                                (window as any).showPosToast?.(`Reset ${resettingMember.name}: ${prev}→0`);
                                            } catch (e:any) { console.error(e); (window as any).showPosToast?.('Failed to reset points'); }
                                        }} className="px-3 py-2 rounded bg-red-600 text-white">Reset Points</button>
                                    </div>
                                </div>
                            </Modal>
                        )}

                        {/* Reset confirmation modal for ALL members */}
                        {showResetAllModal && (
                            <Modal isOpen={showResetAllModal} onClose={() => setShowResetAllModal(false)} title="Reset All Members' Points">
                                <div className="p-4">
                                    <p className="mb-4 text-sm text-gray-700">This will set points to <strong>0</strong> for <strong>all registered members</strong>. Purchase history will not be affected. This action cannot be undone. Only admins and managers can perform this action.</p>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => setShowResetAllModal(false)} className="px-3 py-2 rounded border">Cancel</button>
                                        <button onClick={() => {
                                            try {
                                                const count = db.resetAllMemberPoints({ id: user?.id, name: user?.name });
                                                setMembers(db.getMembers());
                                                setShowResetAllModal(false);
                                                setAuditLogs(db.getAuditLogs());
                                                (window as any).showPosToast?.(`Reset ${count} member(s) to 0 points`);
                                            } catch (e:any) { console.error(e); (window as any).showPosToast?.('Failed to reset points'); }
                                        }} className="px-3 py-2 rounded bg-red-600 text-white">Reset All Points</button>
                                    </div>
                                </div>
                            </Modal>
                        )}
        </aside>
      )}

            {/* Edit User Modal */}
      <Modal isOpen={!!editingUser} onClose={() => setEditingUser(null)} title="Edit User">
          {editingUser && (
              <div className="space-y-4">
                  <div className="flex flex-col items-center mb-6">
                       <div className="w-24 h-24 bg-gray-100 rounded-full overflow-hidden mb-3 relative group cursor-pointer border-4 border-white shadow-lg">
                           {editingUser.image ? <img src={editingUser.image} className="w-full h-full object-cover"/> : <UserCircle className="w-full h-full p-4 text-gray-300"/>}
                           <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                               <Camera className="text-white" size={24}/>
                           </div>
                           <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, 'user')}/>
                       </div>
                       <p className="text-xs text-gray-500">Click to change photo</p>
                  </div>
                  <div>
                      <label className="label">Display Name</label>
                      <input className="input" value={editingUser.name} onChange={e => setEditingUser({...editingUser, name: e.target.value})}/>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <div>
                          <label className="label">Role</label>
                          <input className="input bg-gray-100 text-gray-500" value={editingUser.role} disabled/>
                      </div>
                      <div>
                          <label className="label">PIN Code</label>
                          <input className="input font-mono" maxLength={4} value={editingUser.pin} onChange={e => setEditingUser({...editingUser, pin: e.target.value})}/>
                      </div>
                  </div>
                  <button onClick={handleSaveUser} className="btn-primary w-full mt-4">Save User Profile</button>
              </div>
          )}
      </Modal>
      
      {/* Edit Member Modal */}
      <Modal isOpen={!!editingMember} onClose={() => setEditingMember(null)} title="Edit Member Details">
          {editingMember && (
              <div className="space-y-4">
                  <div>
                      <label className="label">Full Name</label>
                      <input className="input" value={editingMember.name} onChange={e => setEditingMember({...editingMember, name: e.target.value})}/>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                       <div>
                          <label className="label">Phone Number</label>
                          <input className="input" value={editingMember.phone} onChange={e => setEditingMember({...editingMember, phone: e.target.value})}/>
                      </div>
                       <div>
                          <label className="label">Email Address</label>
                          <input className="input" value={editingMember.email} onChange={e => setEditingMember({...editingMember, email: e.target.value})}/>
                      </div>
                  </div>
                   <div>
                      <label className="label">Address</label>
                      <input className="input" value={editingMember.address} onChange={e => setEditingMember({...editingMember, address: e.target.value})}/>
                  </div>
                   <div>
                      <label className="label">Points</label>
                      <input type="number" className="input bg-gray-100" value={editingMember.points} disabled/>
                  </div>
                  <button onClick={handleUpdateMember} className="btn-primary w-full mt-2">Update Member</button>
              </div>
          )}
      </Modal>
      
      {/* DEPRECATED: Old payment modal removed - using inline payment UI in cart sidebar only */}

      {/* Product Form Modal (Add/Edit) */}
      <Modal isOpen={showAddProduct} onClose={() => setShowAddProduct(false)} title={isEditingProduct ? "Edit Product" : "New Product"}>
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              <div className="flex justify-center mb-4">
                   <div className="w-32 h-32 bg-gray-100 rounded-xl flex items-center justify-center overflow-hidden relative group cursor-pointer border-2 border-dashed border-gray-300 hover:border-primary">
                        {productForm.image ? <img src={productForm.image} className="w-full h-full object-cover"/> : (
                            <div className="text-center text-gray-400">
                                <ImageIcon size={32} className="mx-auto mb-1"/>
                                <span className="text-xs">Upload Photo</span>
                            </div>
                        )}
                        <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, 'product_new')}/>
                   </div>
              </div>
              
              {/* Basic Info */}
              <div>
                  <label className="label">Product Name</label>
                  <input className="input" value={productForm.name} onChange={e => setProductForm({...productForm, name: e.target.value})}/>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                   <div>
                      <label className="label">SKU</label>
                      <input className="input" value={productForm.sku} onChange={e => setProductForm({...productForm, sku: e.target.value})} placeholder="Auto-generated if empty"/>
                  </div>
                  <div>
                              <label className="label">Barcode (Optional)</label>
                              <div className="relative">
                                <input className="input font-mono text-sm pr-12" value={productForm.barcode || ''} onChange={e => setProductForm({...productForm, barcode: e.target.value})} placeholder="EAN/UPC or scan"/>
                                <button onClick={() => setShowProductScanner(true)} className="absolute right-2 top-1/2 -translate-y-1/2 bg-white p-2 rounded-lg border border-gray-200 hover:bg-gray-50">
                                    <Scan size={16} />
                                </button>
                              </div>
                  </div>
                  <div>
                      <label className="label">Category</label>
                      <input className="input" value={productForm.category} onChange={e => setProductForm({...productForm, category: e.target.value})} placeholder="e.g. Drinks"/>
                  </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                  <div>
                      <label className="label">Retail Price</label>
                      <input type="number" className="input font-bold" value={productForm.price} onChange={e => setProductForm({...productForm, price: e.target.value})}/>
                  </div>
                  <div>
                      <label className="label">Cost</label>
                      <input type="number" className="input" value={productForm.cost} onChange={e => setProductForm({...productForm, cost: e.target.value})}/>
                  </div>
                  <div>
                      <label className="label">Stock</label>
                      <input type="number" className="input" value={productForm.stock} onChange={e => setProductForm({...productForm, stock: e.target.value})}/>
                  </div>
              </div>
              
              {/* Wholesale Section */}
              <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
                  <label className="label text-orange-700 flex items-center gap-2 mb-2"><AlertTriangle size={12}/> Wholesale / Tiered Pricing (Members Only)</label>
                  <p className="text-[10px] text-orange-600 mb-3">Automatically applies if quantity threshold is met.</p>
                  
                  <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2 items-end">
                          <span className="text-xs font-bold text-gray-500 mb-2">Tier 1 (Low)</span>
                          <div>
                              <label className="label text-[9px]">Min Qty</label>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier1Qty} onChange={e => setProductForm({...productForm, tier1Qty: e.target.value})}/>
                          </div>
                          <div>
                              <label className="label text-[9px]">Unit Price</label>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier1Price} onChange={e => setProductForm({...productForm, tier1Price: e.target.value})}/>
                          </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 items-end">
                          <span className="text-xs font-bold text-gray-500 mb-2">Tier 2 (Med)</span>
                          <div>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier2Qty} onChange={e => setProductForm({...productForm, tier2Qty: e.target.value})}/>
                          </div>
                          <div>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier2Price} onChange={e => setProductForm({...productForm, tier2Price: e.target.value})}/>
                          </div>
                      </div>
                       <div className="grid grid-cols-3 gap-2 items-end">
                          <span className="text-xs font-bold text-gray-500 mb-2">Tier 3 (High)</span>
                          <div>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier3Qty} onChange={e => setProductForm({...productForm, tier3Qty: e.target.value})}/>
                          </div>
                          <div>
                              <input type="number" className="input bg-white h-8 text-xs" value={productForm.tier3Price} onChange={e => setProductForm({...productForm, tier3Price: e.target.value})}/>
                          </div>
                      </div>
                  </div>
              </div>

              <button onClick={handleSaveProduct} className="btn-primary w-full mt-2">{isEditingProduct ? 'Update Product' : 'Save to Inventory'}</button>
          </div>
      </Modal>
      
      {/* Discount Modal */}
      <Modal isOpen={showDiscountModal} onClose={() => setShowDiscountModal(false)} title="Apply Discount">
          <div className="space-y-4">
              <div>
                  <label className="label">Discount Amount ({settings.currency})</label>
                  <input type="number" className="input text-2xl font-bold" value={discountInput} onChange={e => setDiscountInput(e.target.value)} autoFocus placeholder="0.00"/>
              </div>
              <div>
                  <label className="label">Reason for Discount (Required)</label>
                  <textarea className="input h-24 resize-none" placeholder="e.g. Senior Citizen, PWD, Employee Meal, Damaged Item..." value={discountReasonInput} onChange={e => setDiscountReasonInput(e.target.value)}></textarea>
              </div>
              <button onClick={applyManualDiscount} className="btn-primary w-full">Apply Discount</button>
          </div>
      </Modal>

       {/* Add Member Modal */}
      <Modal isOpen={showAddMember} onClose={() => setShowAddMember(false)} title="New Member Registration">
          <div className="space-y-4">
              <div>
                  <label className="label">Full Name</label>
                  <input className="input" value={newMember.name} onChange={e => setNewMember({...newMember, name: e.target.value})}/>
              </div>
              <div className="grid grid-cols-2 gap-4">
                   <div>
                      <label className="label">Phone Number</label>
                      <input className="input" value={newMember.phone} onChange={e => setNewMember({...newMember, phone: e.target.value})}/>
                  </div>
                   <div>
                      <label className="label">Email Address</label>
                      <input className="input" value={newMember.email} onChange={e => setNewMember({...newMember, email: e.target.value})}/>
                  </div>
              </div>
               <div>
                  <label className="label">Address</label>
                  <input className="input" value={newMember.address} onChange={e => setNewMember({...newMember, address: e.target.value})}/>
              </div>
              <button onClick={handleAddMember} className="btn-primary w-full mt-2">Register Member</button>
          </div>
      </Modal>
      
      {/* Member Search Modal */}
      <Modal isOpen={showMemberSearchModal} onClose={() => setShowMemberSearchModal(false)} title="Find Customer">
          <div className="mb-4 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20}/>
              <input 
                className="w-full pl-10 p-3 rounded-xl border bg-gray-50 focus:bg-white outline-none transition-colors" 
                placeholder="Name, Phone, or Member ID..." 
                autoFocus
                value={memberSearch}
                onChange={e => setMemberSearch(e.target.value)}
              />
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2">
              {memberSearchResults.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                      <Users size={32} className="mx-auto mb-2 opacity-50"/>
                      <p>No customers found.</p>
                  </div>
              ) : (
                  memberSearchResults.map(m => (
                      <div key={`member-${m.id}`} onClick={() => { setSelectedMember(m); setShowMemberSearchModal(false); setMemberSearch(''); }} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors group">
                          <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold border border-blue-100 group-hover:bg-white group-hover:border-primary transition-colors">
                              {m.name.charAt(0)}
                          </div>
                          <div>
                              <p className="font-bold text-gray-800">{m.name}</p>
                              <p className="text-xs text-gray-400 font-mono">{m.memberId}</p>
                          </div>
                      </div>
                  ))
              )}
          </div>
          <button onClick={() => { setShowMemberSearchModal(false); setShowAddMember(true); }} className="w-full mt-4 p-3 bg-gray-100 rounded-xl font-bold text-gray-600 hover:bg-gray-200 transition-colors flex items-center justify-center gap-2">
              <Plus size={18}/> Register New Member
          </button>
      </Modal>

      <Modal isOpen={showPendingModal} onClose={() => setShowPendingModal(false)} title="Pending Orders / Tables">
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              {pendingSales.length === 0 ? <p className="text-center text-gray-400 py-8">No pending orders.</p> : 
                  pendingSales.map(sale => (
                      <div key={`sale-${sale.id}`} onClick={() => loadPendingSale(sale)} className="group flex justify-between items-center p-4 bg-white border border-gray-200 rounded-2xl hover:border-primary hover:shadow-md cursor-pointer transition-all">
                          <div className="flex items-center gap-3">
                              <div className="bg-orange-100 text-orange-600 p-3 rounded-xl"><Clock size={20}/></div>
                              <div>
                                  <p className="font-bold text-gray-800">{sale.tableName ? `Table: ${sale.tableName}` : `Order #${sale.receiptNo}`}</p>
                                  <p className="text-xs text-gray-500">{sale.items.length} items • {sale.cashierName}</p>
                                  {(sale as any).queued && <div className="text-xs text-red-600 font-bold">QUEUED - not yet sent to host</div>}
                                  {(sale as any).queuedFinalize && <div className="text-xs text-orange-600 font-bold">FINALIZATION PENDING</div>}
                              </div>
                          </div>
                          <div className="text-right">
                               <p className="font-bold text-lg text-primary">{settings.currency}{sale.total.toFixed(2)}</p>
                               <span className="text-[10px] font-bold bg-gray-100 px-2 py-1 rounded-full text-gray-500 group-hover:bg-primary group-hover:text-white transition-colors">Resume</span>
                          </div>
                      </div>
                  ))
              }
          </div>
      </Modal>

      {/* Queue Inspector Modal (Admin/Manager) */}
      <Modal isOpen={showQueueInspector} onClose={() => setShowQueueInspector(false)} title="Queue Inspector">
          <div className="max-h-[60vh] overflow-y-auto space-y-3">
              {queuedActions.length === 0 ? (
                  <p className="text-center text-gray-400 py-8">No queued actions.</p>
              ) : (
                  queuedActions.map((entry: any) => (
                      <div key={`queue-${entry.id}`} className="p-3 bg-white border rounded-lg flex items-center justify-between">
                          <div>
                              <div className="text-sm font-bold">{entry.type}</div>
                              <div className="text-xs text-gray-500">ID: {entry.id}</div>
                              <div className="text-xs text-gray-500">When: {new Date(entry.timestamp).toLocaleString()}</div>
                              <div className="text-xs mt-1">Status: <span className={`font-bold ${entry.status === 'failed' ? 'text-red-600' : entry.status === 'sending' ? 'text-blue-600' : 'text-gray-600'}`}>{entry.status.toUpperCase()}</span></div>
                          </div>
                          <div className="flex items-center gap-2">
                              {entry.status === 'failed' && <button onClick={() => resendQueueEntry(entry)} className="px-3 py-2 bg-blue-600 text-white rounded-lg">🔁 Retry</button>}
                              <button onClick={() => dropQueueEntry(entry)} className="px-3 py-2 bg-red-100 text-red-700 rounded-lg">🗑 Drop</button>
                          </div>
                      </div>
                  ))
              )}
          </div>
      </Modal>

      {/* Queue Inspector Floating Button (Admin/Manager) */}
      {user && (user.role === 'admin' || user.role === 'manager') && (
          <div className="fixed bottom-6 right-6 z-50">
              <button onClick={() => setShowQueueInspector(true)} className="bg-gray-800 text-white px-4 py-3 rounded-xl shadow-lg hover:bg-gray-900">Queue Inspector</button>
          </div>
      )}

      {/* Clients Monitor Floating Button (Admin only) */}
      {user && user.role === 'admin' && (
          <div className="fixed bottom-6 right-40 z-50">
              <button onClick={() => setShowClientsMonitor(true)} className="bg-primary text-white px-4 py-3 rounded-xl shadow-lg hover:bg-primary-dark">Clients Monitor</button>
          </div>
      )}

      {/* Clients Monitor Modal (Admin) */}
      <ClientsMonitorModal isOpen={showClientsMonitor} onClose={() => setShowClientsMonitor(false)} settings={settings} />
      
      {/* Supervisor PIN Modal (For Voiding) */}
      <Modal isOpen={showVoidModal} onClose={() => { setShowVoidModal(false); setVoidTargetSale(null); }} title="Supervisor Authorization">
          <div className="text-center">
              <div className="bg-red-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600 animate-pulse">
                  <ShieldAlert size={32}/>
              </div>
              <h3 className="font-bold text-gray-800 text-lg mb-1">Admin Permission Required</h3>
              <p className="text-sm text-gray-500 mb-6">Enter Supervisor PIN to void this transaction.</p>
              
              <input 
                  type="password" 
                  className="w-full text-center text-3xl tracking-widest py-3 mb-6 border-b-2 border-gray-200 focus:border-primary outline-none bg-transparent"
                  placeholder="••••"
                  maxLength={4}
                  value={supervisorPin}
                  onChange={e => setSupervisorPin(e.target.value)}
                  autoFocus
              />
              
              <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => { setShowVoidModal(false); setVoidTargetSale(null); }} className="p-3 rounded-xl font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
                  <button onClick={confirmVoidWithPin} className="p-3 rounded-xl font-bold bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-200">Confirm Void</button>
              </div>
          </div>
      </Modal>

      <Toast message={toastMsg} show={showToast} />

            {/* Blocking LAN Failure Modal: appears when registrationError is set in CLIENT mode */}
            <BlockingLanModal
                isOpen={!!(settings.networkMode === 'client' && registrationError)}
                reason={registrationError}
                onReselectUser={() => {
                    try {
                        // Clear registration state and force user re-selection by reloading app
                        setRegistrationError(null);
                        setClientRegistered(false);
                        // Reload to bring up login/selection screen
                        window.location.reload();
                    } catch (e) { window.location.reload(); }
                }}
                onResetLan={() => {
                    try {
                        // Call the previously exposed reset function and clear registration state
                        try { (window as any).resetLanDiscovery && (window as any).resetLanDiscovery(); } catch (e) {}
                        setRegistrationError(null);
                        setClientRegistered(false);
                        // Do not auto-retry: require user to explicitly re-run discovery or save settings
                    } catch (e) { console.warn(e); }
                }}
            />

      <SplitBillModal 
          isOpen={showSplitModal} 
          onClose={() => { setShowSplitModal(false); setSplitTargetSale(null); }} 
          sale={splitTargetSale} 
          onSplit={handleSplitSale} 
      />

      <MergeBillModal
          isOpen={showMergeModal}
          onClose={() => setShowMergeModal(false)}

        {/* Deterministic LAN discovery: run once when client-mode and no clientHost is configured */}
        {
            (function() {
                try {
                    // expose reset function for UI and other code to call
                    (window as any).resetLanDiscovery = () => {
                        try {
                            const s = { ...settings, network: { ...(settings.network || {}), clientHost: '' } };
                            setSettings(s);
                            try { db.saveSettings(s); } catch (e) {}
                            console.log('[LAN] resetLanDiscovery called - cleared clientHost');
                        } catch (e) { console.warn(e); }
                    };
                } catch (e) {}
            })()
        }

        {/* Auto-discover and persist host deterministically for CLIENT mode */}
        {(() => {
            // useEffect-like immediate invocation: schedule discovery once after render
            try {
                if (typeof window !== 'undefined' && (settings.networkMode === 'client') && !(settings.network && settings.network.clientHost)) {
                    (async () => {
                        try {
                            const api = (window as any).electronAPI;
                            if (!api || typeof api.discoverHosts !== 'function') return;
                            console.log('[LAN] running deterministic discoverHosts');
                            const replies: any[] = await api.discoverHosts({ timeout: 2000 });
                            if (!Array.isArray(replies) || replies.length === 0) {
                                console.log('[LAN] no discovery replies');
                                return;
                            }
                            // Map replies to candidates with hostId, address, port
                            const candidates = replies.map(r => {
                                const hostId = r.hostId || r.host || (r.id || null);
                                const address = (r._from && r._from.address) || r.address || r.ip || '';
                                const port = r.port || (r._from && r._from.port) || (settings.network && settings.network.hostPort) || 3001;
                                return { hostId, address, port, raw: r };
                            }).filter(c => c.address);
                            if (candidates.length === 0) return;
                            // Deterministic sort: prefer hostId if present, else address
                            candidates.sort((a, b) => {
                                if (a.hostId && b.hostId) return String(a.hostId).localeCompare(String(b.hostId));
                                if (a.hostId && !b.hostId) return -1;
                                if (!a.hostId && b.hostId) return 1;
                                return String(a.address).localeCompare(String(b.address));
                            });
                            const winner = candidates[0];
                            const chosen = `http://${winner.address}:${winner.port}`;
                            const newNet = { ...(settings.network || {}), clientHost: chosen, hostAddress: winner.address, hostPort: winner.port };
                            const s = { ...settings, networkMode: 'client', network: newNet };
                            setSettings(s);
                            try { db.saveSettings(s); } catch (e) {}
                            console.log('[LAN] discovered and persisted host ->', chosen, 'via', winner.raw);
                        } catch (e) {
                            console.warn('[LAN] deterministic discovery failed', e && String(e));
                        }
                    })();
                }
            } catch (e) {}
            return null;
        })()}
          pendingSales={pendingSales}
          onMerge={handleMergeSales}
      />

      <ScannerModal isOpen={showScanner} onClose={() => setShowScanner(false)} onScan={handleScan}/>
      <ScannerModal isOpen={showTestScanner} onClose={() => setShowTestScanner(false)} onScan={handleTestScan} title="Test Barcode Scanner"/>
            <ScannerModal isOpen={showProductScanner} onClose={() => setShowProductScanner(false)} onScan={(code: string) => { setProductForm(p => ({ ...p, barcode: code })); setShowProductScanner(false); }} title="Scan Barcode for Product"/>
      <Receipt sale={lastSale} settings={settings} type={printType} />
    </div>
  );
};

export default App;
