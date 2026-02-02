import { DashboardLayout } from '@/components/dashboard'

export default function DashboardLayoutRoot({
    children,
}: {
    children: React.ReactNode
}) {
    return <DashboardLayout>{children}</DashboardLayout>
}
