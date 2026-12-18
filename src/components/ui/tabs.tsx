import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
  count?: number;
}

export function Tabs({
  tabs,
  defaultId,
  className,
  listClassName,
}: {
  tabs: TabItem[];
  defaultId?: string;
  className?: string;
  listClassName?: string;
}) {
  const [active, setActive] = useState(defaultId ?? tabs[0]?.id);
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label="แท็บเนื้อหา"
        className={cn(
          'flex flex-wrap gap-1 border-b border-line pb-px',
          listClassName,
        )}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={tab.id === current?.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActive(tab.id)}
            className={cn(
              'shrink-0 border-b-2 px-3 py-2 text-[0.8125rem] font-medium transition-colors',
              tab.id === current?.id
                ? 'border-brand text-brand'
                : 'border-transparent text-ink-3 hover:text-ink',
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span className="ml-1 text-[0.625rem] text-ink-3">({tab.count})</span>
            ) : null}
          </button>
        ))}
      </div>
      {current ? (
        <div
          role="tabpanel"
          id={`panel-${current.id}`}
          aria-labelledby={`tab-${current.id}`}
          className="pt-4 animate-fade-in"
        >
          {current.content}
        </div>
      ) : null}
    </div>
  );
}
