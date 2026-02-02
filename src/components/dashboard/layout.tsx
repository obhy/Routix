'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from 'next-auth/react'
import {
    LayoutDashboard,
    Router,
    Wifi,
    Network,
    Ticket,
    Users,
    Ban,
    BarChart3,
    CreditCard,
    Settings,
    LogOut,
    Moon,
    Sun,
    ChevronDown,
    Menu,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { useState } from 'react'

const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Routers', href: '/routers', icon: Router },
    {
        name: 'Hotspot',
        icon: Wifi,
        children: [
            { name: 'Users', href: '/hotspot/users' },
            { name: 'Profiles', href: '/hotspot/profiles' },
            { name: 'Active', href: '/hotspot/active' },
        ],
    },
    {
        name: 'PPPoE',
        icon: Network,
        children: [
            { name: 'Secrets', href: '/pppoe/secrets' },
            { name: 'Profiles', href: '/pppoe/profiles' },
            { name: 'Active', href: '/pppoe/active' },
        ],
    },
    { name: 'Vouchers', href: '/vouchers', icon: Ticket },
    {
        name: 'Customers',
        icon: Users,
        children: [
            { name: 'All Customers', href: '/customers' },
            { name: 'Isolated', href: '/customers/isolated' },
        ],
    },
    { name: 'Monitoring', href: '/monitoring', icon: BarChart3 },
    { name: 'Billing', href: '/billing', icon: CreditCard },
    { name: 'Settings', href: '/settings', icon: Settings },
]

function NavItem({
    item,
    isActive,
    isOpen,
    onToggle,
}: {
    item: (typeof navigation)[0]
    isActive: boolean
    isOpen: boolean
    onToggle: () => void
}) {
    const hasChildren = 'children' in item && item.children
    const pathname = usePathname()

    if (hasChildren) {
        const isChildActive = item.children!.some((child) =>
            pathname.startsWith(child.href)
        )

        return (
            <div>
                <button
                    onClick={onToggle}
                    className={cn(
                        'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isChildActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                >
                    <span className="flex items-center gap-3">
                        <item.icon className="h-4 w-4" />
                        {item.name}
                    </span>
                    <ChevronDown
                        className={cn(
                            'h-4 w-4 transition-transform',
                            isOpen && 'rotate-180'
                        )}
                    />
                </button>
                {isOpen && (
                    <div className="ml-7 mt-1 space-y-1">
                        {item.children!.map((child) => (
                            <Link
                                key={child.href}
                                href={child.href}
                                className={cn(
                                    'block rounded-lg px-3 py-2 text-sm transition-colors',
                                    pathname === child.href
                                        ? 'bg-accent text-accent-foreground font-medium'
                                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                )}
                            >
                                {child.name}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        )
    }

    return (
        <Link
            href={item.href!}
            className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
        >
            <item.icon className="h-4 w-4" />
            {item.name}
        </Link>
    )
}

function SidebarContent() {
    const pathname = usePathname()
    const [openMenus, setOpenMenus] = useState<string[]>(['Hotspot', 'PPPoE'])

    const toggleMenu = (name: string) => {
        setOpenMenus((prev) =>
            prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
        )
    }

    return (
        <div className="flex h-full flex-col">
            {/* Logo */}
            <div className="flex h-16 items-center border-b px-4">
                <Link href="/dashboard" className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
                        <Router className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <span className="text-xl font-bold">ROUTIX</span>
                </Link>
            </div>

            {/* Navigation */}
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                {navigation.map((item) => (
                    <NavItem
                        key={item.name}
                        item={item}
                        isActive={
                            item.href ? pathname === item.href : false
                        }
                        isOpen={openMenus.includes(item.name)}
                        onToggle={() => toggleMenu(item.name)}
                    />
                ))}
            </nav>

            {/* Footer */}
            <div className="border-t p-3">
                <div className="text-xs text-muted-foreground text-center space-y-1">
                    <div>ROUTIX v1.0.0</div>
                    <div>
                        by{' '}
                        <a
                            href="https://github.com/obhy/Routix"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline font-medium"
                        >
                            OBHY
                        </a>
                    </div>
                </div>
            </div>
        </div>
    )
}

function Header() {
    const { data: session } = useSession()
    const { theme, setTheme } = useTheme()

    return (
        <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
            {/* Mobile menu */}
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="md:hidden">
                        <Menu className="h-5 w-5" />
                        <span className="sr-only">Toggle menu</span>
                    </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0">
                    <SidebarContent />
                </SheetContent>
            </Sheet>

            <div className="flex-1" />

            {/* Theme toggle */}
            <Button
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
                <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                <span className="sr-only">Toggle theme</span>
            </Button>

            {/* User menu */}
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                        <Avatar className="h-9 w-9">
                            <AvatarFallback>
                                {session?.user?.name?.charAt(0)?.toUpperCase() || 'U'}
                            </AvatarFallback>
                        </Avatar>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                            <p className="text-sm font-medium leading-none">
                                {session?.user?.name || 'User'}
                            </p>
                            <p className="text-xs leading-none text-muted-foreground">
                                {session?.user?.email}
                            </p>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                        <Link href="/dashboard/settings">
                            <Settings className="mr-2 h-4 w-4" />
                            Settings
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => signOut({ callbackUrl: '/login' })}
                    >
                        <LogOut className="mr-2 h-4 w-4" />
                        Log out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </header>
    )
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen">
            {/* Desktop Sidebar */}
            <aside className="hidden w-64 border-r bg-card md:block">
                <SidebarContent />
            </aside>

            {/* Main Content */}
            <div className="flex flex-1 flex-col">
                <Header />
                <main className="flex-1 p-4 md:p-6">{children}</main>
            </div>
        </div>
    )
}
