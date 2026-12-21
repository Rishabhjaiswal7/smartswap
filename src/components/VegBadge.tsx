'use client';

interface VegBadgeProps {
  isVeg: boolean;
  size?: 'sm' | 'md';
}

export function VegBadge({ isVeg, size = 'sm' }: VegBadgeProps) {
  const box = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const dot = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  if (isVeg) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-[3px] border-[1.5px] border-[#0F8A65] shrink-0 ${box}`}
        aria-label="Vegetarian"
        title="Vegetarian"
      >
        <span className={`rounded-full bg-[#0F8A65] ${dot}`} />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-[3px] border-[1.5px] border-[#E43B4F] shrink-0 ${box}`}
      aria-label="Non-vegetarian"
      title="Non-vegetarian"
    >
      <span
        className="block"
        style={{
          width: 0,
          height: 0,
          borderLeft: size === 'sm' ? '3.5px solid transparent' : '4px solid transparent',
          borderRight: size === 'sm' ? '3.5px solid transparent' : '4px solid transparent',
          borderBottom: size === 'sm' ? '6px solid #E43B4F' : '7px solid #E43B4F',
        }}
      />
    </span>
  );
}
