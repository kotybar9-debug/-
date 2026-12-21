import { Loader2 } from 'lucide-react';
import type { UserProfile } from '../lib/types.ts';

interface DemoBarProps {
  currentUser: UserProfile | null;
  loadingKey: string | null;
  onSwitchDemo: (accountKey: 'customer' | 'business' | 'plumber' | 'ac' | 'admin') => void;
}

const DEMO_ACCOUNTS: Array<{
  key: 'customer' | 'plumber' | 'ac' | 'admin';
  label: string;
  uid: string;
}> = [
  { key: 'customer', label: 'العميل', uid: 'demo-customer-individual' },
  { key: 'plumber', label: 'فني سباكة', uid: 'demo-tech-plumber' },
  { key: 'ac', label: 'فني تكييف', uid: 'demo-tech-ac' },
  { key: 'admin', label: 'الإدارة', uid: 'demo-admin' },
];

export function DemoBar({ currentUser, loadingKey, onSwitchDemo }: DemoBarProps) {
  return (
    <div className="bg-[#142B45] text-white/85">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-[11px] sm:text-xs">
        <span className="text-white/70 truncate">معاينة تجريبية ببيانات منفصلة عن الحسابات الفعلية</span>
        <div className="flex items-center gap-1 shrink-0 overflow-x-auto">
          {DEMO_ACCOUNTS.map((acc) => {
            const isActive =
              currentUser?.uid === acc.uid ||
              (acc.key === 'customer' && currentUser?.uid === 'demo-customer-business');
            const isLoading = loadingKey === acc.key;
            return (
              <button
                key={acc.key}
                type="button"
                disabled={loadingKey !== null}
                onClick={() => onSwitchDemo(acc.key)}
                className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1 ${
                  isActive
                    ? 'bg-white text-[#142B45]'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                {isLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{acc.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
