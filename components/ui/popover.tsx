'use client'

import * as React from "react"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"

interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  trigger: React.ReactNode
  align?: 'start' | 'end'
}

export function Popover({ open, onOpenChange, children, trigger, align = 'end' }: PopoverProps) {
  const [position, setPosition] = React.useState<{ top: number; left: number } | null>(null)
  const triggerRef = React.useRef<HTMLDivElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setPosition({
        top: rect.bottom + 8,
        left: align === 'end' ? rect.right : rect.left,
      })
    } else {
      setPosition(null)
    }
  }, [open, align])

  React.useEffect(() => {
    if (!open) return

    const handleClickOutside = (event: MouseEvent) => {
      if (
        triggerRef.current &&
        contentRef.current &&
        !triggerRef.current.contains(event.target as Node) &&
        !contentRef.current.contains(event.target as Node)
      ) {
        onOpenChange(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open, onOpenChange])

  return (
    <>
      <div ref={triggerRef} onClick={() => onOpenChange(!open)}>
        {trigger}
      </div>
      {open && position && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => onOpenChange(false)}
          />
          <div
            ref={contentRef}
            className="fixed z-50 bg-white rounded-lg shadow-lg border p-4 min-w-[200px]"
            style={{
              top: `${position.top}px`,
              left: `${align === 'end' ? 'auto' : `${position.left}px`}`,
              right: align === 'end' ? `${window.innerWidth - position.left}px` : 'auto',
            }}
          >
            {children}
          </div>
        </>
      )}
    </>
  )
}

