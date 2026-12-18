import { cn } from '@/lib/utils'

interface BrandLogoProps {
  compact?: boolean
  className?: string
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  if (compact) {
    return (
      <div
        className={cn(
          'relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F1582E] to-[#19A89D] p-[1.5px] shadow-sm',
          className,
        )}
      >
        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-card px-1">
          <span className="font-display text-xs font-extrabold tracking-tight">
            <span className="text-[#F1582E]">d</span>
            <span className="text-[#19A89D]">m</span>
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <img
        src="/brand/digital-mandee-logo.png"
        alt="Digital Mandee"
        className="h-9 w-auto object-contain"
        draggable={false}
      />
      <span className="rounded-md bg-[#19A89D]/12 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#19A89D]">
        PMS
      </span>
    </div>
  )
}
