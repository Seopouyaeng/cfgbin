'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AlertTriangle } from 'lucide-react'

interface DeleteConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  accountName: string
  onConfirm: (pin: string) => void
  isDeleting?: boolean
  pinError?: string
}

export function DeleteConfirmDialog({ 
  open, 
  onOpenChange, 
  accountName, 
  onConfirm,
  isDeleting = false,
  pinError
}: DeleteConfirmDialogProps) {
  const [confirmText, setConfirmText] = useState('')
  const [pin, setPin] = useState('')
  const isTextConfirmed = confirmText.toLowerCase() === 'delete'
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
            <DialogTitle>Delete Cloudflare Account</DialogTitle>
          </div>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the account <span className="font-semibold">{accountName}</span> from the database and remove all associated data.
            <br />
            <span className="text-xs text-muted-foreground mt-1 block">
              Note: This only removes the account data from this application. It does NOT delete the account from Cloudflare.
            </span>
          </DialogDescription>
        </DialogHeader>
        
        <div className="my-4 space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">
              Please type <span className="font-mono font-bold text-red-600">delete</span> to confirm:
            </p>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="delete"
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
            {isDeleting ? 'Deleting...' : 'Delete Account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}


