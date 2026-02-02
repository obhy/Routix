'use client'

import * as React from 'react'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { AlertTriangle } from 'lucide-react'

interface ConfirmDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    title?: string
    description: string
    confirmText?: string
    cancelText?: string
    variant?: 'default' | 'destructive'
    onConfirm: () => void | Promise<void>
    isLoading?: boolean
}

export function ConfirmDialog({
    open,
    onOpenChange,
    title = 'Confirm Action',
    description,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'default',
    onConfirm,
    isLoading = false,
}: ConfirmDialogProps) {
    const [loading, setLoading] = React.useState(false)

    const handleConfirm = async () => {
        setLoading(true)
        try {
            await onConfirm()
            onOpenChange(false)
        } finally {
            setLoading(false)
        }
    }

    const isDisabled = loading || isLoading

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-center gap-2">
                        {variant === 'destructive' && (
                            <AlertTriangle className="h-5 w-5 text-destructive" />
                        )}
                        {title}
                    </AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isDisabled}>{cancelText}</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={handleConfirm}
                        disabled={isDisabled}
                        className={variant === 'destructive' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
                    >
                        {isDisabled ? 'Processing...' : confirmText}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

// Hook for easier usage
interface ConfirmState {
    open: boolean
    title: string
    description: string
    confirmText: string
    variant: 'default' | 'destructive'
    onConfirm: () => void | Promise<void>
}

export function useConfirmDialog() {
    const [state, setState] = React.useState<ConfirmState>({
        open: false,
        title: 'Confirm',
        description: '',
        confirmText: 'Confirm',
        variant: 'default',
        onConfirm: () => { },
    })

    const confirm = React.useCallback(
        (options: {
            title?: string
            description: string
            confirmText?: string
            variant?: 'default' | 'destructive'
        }): Promise<boolean> => {
            return new Promise((resolve) => {
                setState({
                    open: true,
                    title: options.title || 'Confirm',
                    description: options.description,
                    confirmText: options.confirmText || 'Confirm',
                    variant: options.variant || 'default',
                    onConfirm: () => resolve(true),
                })
            })
        },
        []
    )

    const handleOpenChange = React.useCallback((open: boolean) => {
        setState((prev) => ({ ...prev, open }))
    }, [])

    const ConfirmDialogComponent = React.useMemo(
        () => (
            <ConfirmDialog
                open={state.open}
                onOpenChange={handleOpenChange}
                title={state.title}
                description={state.description}
                confirmText={state.confirmText}
                variant={state.variant}
                onConfirm={state.onConfirm}
            />
        ),
        [state, handleOpenChange]
    )

    return { confirm, ConfirmDialogComponent }
}
