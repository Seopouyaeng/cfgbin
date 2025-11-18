'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertTriangle } from 'lucide-react'

interface DeleteConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  domainName: string
  onConfirm: (pin: string) => void
  isDeleting?: boolean
  pinError?: string
}

export function DeleteConfirmDialog({ 
  open, 
  onOpenChange, 
  domainName, 
  onConfirm,
  isDeleting = false,
  pinError
}: DeleteConfirmDialogProps) {
  const [confirmText, setConfirmText] = useState('')
  const [pin, setPin] = useState('')
  const isTextConfirmed = confirmText === domainName
  const isPinValid = pin.length === 6 && /^\d{6}$/.test(pin)
  const canConfirm = isTextConfirmed && isPinValid

  useEffect(() => {
    if (!open) {
      setConfirmText('')
      setPin('')
    }
  }, [open])

  const handleConfirm = () => {
    if (canConfirm) {
      onConfirm(pin)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-red-100 rounded-full">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <DialogTitle>Delete Domain</DialogTitle>
          </div>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the domain <span className="font-semibold">{domainName}</span> from Cloudflare and remove all associated data.
          </DialogDescription>
        </DialogHeader>
        
        <div className="my-4 space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">
              Please type <span className="font-mono font-bold text-red-600">{domainName}</span> to confirm:
            </p>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={domainName}
              disabled={isDeleting}
              className="font-mono text-center"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
            />
          </div>

          <div>
            <p className="text-sm font-medium mb-2">
              Enter your PIN to confirm deletion:
            </p>
            <Input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              disabled={isDeleting}
              className="font-mono text-center text-lg tracking-widest"
              maxLength={6}
              autoComplete="new-password"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck="false"
            />
            {pinError && (
              <p className="text-sm text-red-600 mt-1">{pinError}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!canConfirm || isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete Domain'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

