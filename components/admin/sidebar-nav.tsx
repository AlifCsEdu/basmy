"use client"

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type NavItem = {
  href: string
  label: string
  description: string
  count?: number
}

type SidebarNavProps = {
  items: NavItem[]
}

export function SidebarNav({ items }: SidebarNavProps) {
  const pathname = usePathname()

  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`group block rounded-2xl border px-4 py-3 transition ${
                isActive
                  ? 'border-[var(--brand)]/60 bg-[var(--brand)]/15'
                  : 'border-transparent bg-white/5 hover:border-[var(--brand)]/30 hover:bg-[var(--brand)]/10'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`font-semibold transition ${
                    isActive ? 'text-[var(--brand)]' : 'text-white group-hover:text-[var(--brand)]'
                  }`}
                >
                  {item.label}
                </span>
                {item.count !== undefined ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs transition ${
                      isActive
                        ? 'bg-[var(--brand)] text-white'
                        : 'bg-[var(--brand)]/15 text-[var(--brand)]'
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-white/50 transition group-hover:text-white/70">{item.description}</p>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
