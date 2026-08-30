import React, { useState } from 'react';
import { Voucher } from '../../../shared/types.js';
import { useToast } from '../common/Toast.js';
import { formatCurrency, formatDate } from '../../utils/formatters.js';
import { getVoucherTheme } from '../../utils/voucherTheme.js';
import { Copy, Check, Lock, Store, Calendar, BadgePercent, Ticket } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface VoucherCardProps {
  voucher: Voucher;
  index?: number;
}

export const VoucherCard: React.FC<VoucherCardProps> = ({ voucher, index = 0 }) => {
  const { addToast } = useToast();
  const [copied, setCopied] = useState(false);
  const reduceMotion = useReducedMotion();

  const theme = getVoucherTheme(voucher.id);
  const isActive = voucher.status === 'ACTIVE';
  const isRedeemed = voucher.status === 'REDEEMED';

  const handleCopyCode = () => {
    navigator.clipboard.writeText(voucher.code);
    setCopied(true);
    addToast({ type: 'info', title: 'Voucher Code Copied', message: `Code ${voucher.code} copied to clipboard.` });
    setTimeout(() => setCopied(false), 2000);
  };

  const merchant = voucher.merchant_name || 'Loyalty Partner';
  const cashbackRate =
    voucher.purchase_amount && voucher.purchase_amount > 0
      ? Math.round((voucher.discount_amount / voucher.purchase_amount) * 100)
      : null;

  const statusChip = isActive
    ? { label: 'ACTIVE', cls: 'bg-white/15 text-white border-white/30' }
    : isRedeemed
    ? { label: 'REDEEMED', cls: 'bg-white/10 text-white/70 border-white/20' }
    : { label: 'EXPIRED', cls: 'bg-white/10 text-white/60 border-white/15' };

  return (
    <motion.div
      id={`voucher-card-${voucher.id}`}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reduceMotion ? 0.15 : 0.5, delay: reduceMotion ? 0 : Math.min(index, 8) * 0.06, ease: [0.16, 1, 0.3, 1] }}
      whileHover={isActive && !reduceMotion ? { y: -6 } : {}}
      className={`group relative rounded-[26px] overflow-hidden flex flex-col justify-between transition-shadow duration-300 ${
        isActive ? 'shadow-xl hover:shadow-2xl' : 'shadow-sm opacity-70 saturate-50'
      }`}
    >
      <div className="absolute inset-0" style={{ background: isActive ? theme.card : 'linear-gradient(150deg,#334155,#475569)' }} />
      <div className="absolute -right-14 -top-14 w-52 h-52 rounded-full border pointer-events-none" style={{ borderColor: isActive ? theme.ring : 'rgba(255,255,255,0.12)' }} />
      <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full border pointer-events-none" style={{ borderColor: isActive ? theme.ring : 'rgba(255,255,255,0.1)' }} />
      <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: isActive ? theme.edge : 'rgba(255,255,255,0.15)' }} />

      <div className="relative z-10 p-5 pb-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-lg text-white" style={{ background: isActive ? theme.iconBg : 'rgba(255,255,255,0.15)' }}>
              <Ticket className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/65">Reward Pass</p>
              <h4 className="text-sm font-extrabold text-white leading-tight font-display truncate flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 shrink-0 text-white/80" />
                <span className="truncate">{merchant}</span>
              </h4>
            </div>
          </div>
          <span className={`shrink-0 px-2.5 py-1 rounded-full text-[9px] font-extrabold tracking-widest border backdrop-blur-sm ${statusChip.cls}`}>
            {statusChip.label}
          </span>
        </div>
        <div className="mt-5">
          <div className="flex items-end gap-2">
            <div className="text-[38px] leading-none font-extrabold text-white font-mono tracking-tight drop-shadow-sm">
              {formatCurrency(voucher.discount_amount)}
            </div>
            {cashbackRate !== null && (
              <div className="mb-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[10px] font-bold backdrop-blur-sm">
                <BadgePercent className="w-3 h-3" />
                {cashbackRate}% back
              </div>
            )}
          </div>
          <p className="text-[11px] font-medium text-white/70 mt-1.5">
            {isRedeemed ? `Redeemed on ${formatDate(voucher.redeemed_at!)}` : 'Cashback reward voucher'}
          </p>
        </div>
      </div>

      <div className="relative z-10 mt-4 px-5">
        <div className="border-t border-dashed" style={{ borderColor: isActive ? theme.dash : 'rgba(255,255,255,0.2)' }} />
      </div>

      <div className="relative z-10 p-5 pt-4 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-medium text-white/75">
          {voucher.purchase_amount !== undefined && <span className="truncate">Purchase {formatCurrency(voucher.purchase_amount)}</span>}
          <span className="inline-flex items-center gap-1 ml-auto shrink-0">
            <Calendar className="w-3 h-3" />
            Valid to {formatDate(voucher.expires_at)}
          </span>
        </div>

        <button
          id={`copy-voucher-${voucher.id}`}
          type="button"
          onClick={handleCopyCode}
          aria-label="Copy voucher code"
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/20 backdrop-blur-sm hover:bg-black/35 transition-colors cursor-pointer"
        >
          <span className="font-mono font-bold text-white tracking-[0.16em] text-xs truncate">{voucher.code}</span>
          <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold text-white/80">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </span>
        </button>

        {isActive ? (
          <div className="w-full py-2.5 rounded-xl bg-white/20 border border-white/30 text-white font-bold text-xs text-center flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            Active &amp; Ready to Use
          </div>
        ) : isRedeemed ? (
          <div className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 text-white/70 font-bold text-xs text-center flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            Already Redeemed
          </div>
        ) : (
          <div className="w-full py-2.5 rounded-xl bg-white/10 border border-white/15 text-white/60 font-bold text-xs text-center flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Expired
          </div>
        )}
      </div>
    </motion.div>
  );
};
