import { ShieldCheck } from 'lucide-react';

export function BrandLogo({ light = false, size = 'md' }) {
  return (
    <span className={`gb-logo ${light ? 'light' : ''}`} style={{ fontSize: size === 'sm' ? '1.05rem' : undefined }}>
      <span className="gb-logo-mark" aria-hidden="true">
        <ShieldCheck size={size === 'sm' ? 16 : 20} strokeWidth={2.2} />
      </span>
      <span>
        Gear<span className="accent">Beacon</span>
      </span>
    </span>
  );
}
