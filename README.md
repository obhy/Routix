<div align="center">

# 🌐 ROUTIX

### Modern MikroTik Network Management Platform

[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)

*A powerful, enterprise-grade MikroTik management solution built with clean architecture principles*

[Features](#-features) • [Tech Stack](#-tech-stack) • [Installation](#-installation) • [Screenshots](#-screenshots) • [License](#-license)

</div>

---

## ✨ Features

### 🖧 Multi-Router Management
- **Centralized Dashboard** — Manage multiple MikroTik routers from a single interface
- **Real-time Status** — Live CPU, RAM, uptime, and bandwidth monitoring
- **Connection Pooling** — Efficient RouterOS API integration with automatic reconnection

### 👥 User Management
- **PPPoE Secrets** — Full CRUD operations with profile assignment
- **Hotspot Users** — Manage hotspot accounts, profiles, and active sessions
- **Bulk Operations** — Create, import, or export users in batch

### 🎫 Voucher System
- **Smart Generator** — Create vouchers with custom profiles, validity, and quotas
- **Print Templates** — Default, compact, and thermal receipt formats
- **Status Tracking** — Monitor used, active, and expired vouchers

### 📊 Monitoring & Analytics
- **Live Connections** — Real-time active PPPoE and Hotspot sessions
- **Traffic Analytics** — Per-user bandwidth consumption
- **Usage Reports** — Daily, weekly, and monthly statistics

### 💳 Billing Integration
- **Payment Gateway** — Midtrans QRIS, Tripay, Xendit support
- **Auto-Activation** — Instant service restoration after payment
- **Invoice System** — Automated billing for PPPoE subscribers

---

## 🏗 Tech Stack

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript 5.0 |
| **Database** | PostgreSQL + Prisma ORM |
| **UI Components** | shadcn/ui + Radix UI |
| **Styling** | Tailwind CSS |
| **Authentication** | NextAuth.js v5 |
| **RouterOS API** | node-routeros |
| **State Management** | React Server Components + Client Hooks |

---

## 📁 Project Structure

```
routix/
├── prisma/
│   └── schema.prisma          # Database models
├── src/
│   ├── app/
│   │   ├── (auth)/            # Authentication pages
│   │   ├── (dashboard)/       # Protected dashboard routes
│   │   │   └── dashboard/
│   │   │       ├── customers/ # Customer management
│   │   │       ├── vouchers/  # Voucher system
│   │   │       ├── routers/   # Router management
│   │   │       ├── pppoe/     # PPPoE management
│   │   │       ├── hotspot/   # Hotspot management
│   │   │       ├── billing/   # Billing & payments
│   │   │       ├── monitoring/# Real-time monitoring
│   │   │       └── settings/  # System settings
│   │   └── api/               # API routes
│   ├── components/
│   │   ├── ui/                # Reusable UI components
│   │   └── dashboard/         # Dashboard-specific components
│   └── lib/
│       ├── mikrotik/          # RouterOS API client & pool
│       ├── auth.ts            # NextAuth configuration
│       └── prisma.ts          # Prisma client instance
└── package.json
```

---

## 🧹 Clean Code Architecture

Routix follows **clean architecture principles** with a focus on maintainability and scalability:

- **🎯 Single Responsibility** — Each component and module has one clear purpose
- **📦 Modular Design** — Features are self-contained and independently testable
- **🔄 Reusable Components** — Shared UI components reduce duplication
- **📝 Type Safety** — Full TypeScript coverage with strict mode enabled
- **🛡️ Error Handling** — Consistent error boundaries and API error responses
- **🎨 Consistent Styling** — Design tokens and utility-first CSS approach
- **📁 Logical Structure** — Feature-based folder organization for intuitive navigation

---

## � Screenshots

<div align="center">

### Dashboard Overview
![Dashboard](img/SS1.png)

### Router Management
![Routers](img/ss2.png)

### Network Monitoring
![Monitoring](img/SS6.png)

### Voucher System
![Vouchers](img/SS4.png)

</div>

---

## �🚀 Installation

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- MikroTik Router(s) with API enabled

### Quick Start

```bash
# Clone the repository
git clone https://github.com/obhy/Routix.git
cd Routix

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local with your database and auth settings

# Initialize database
npx prisma migrate dev

# Start development server
npm run dev
```

### Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/routix"

# Authentication
AUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"
```

### Demo Credentials

```
Email: admin@routix.local
Password: admin123
```

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Built with ❤️ for the ISP & Network Management Community**

[⬆ Back to Top](#-routix)

</div>
