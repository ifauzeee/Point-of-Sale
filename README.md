# Smart POS

> Sistem Point of Sale modern berbasis web dengan dukungan PWA, offline mode, dan multi-role.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## 📋 Daftar Isi

- [Fitur](#-fitur)
- [Tech Stack](#-tech-stack)
- [Persyaratan](#-persyaratan)
- [Instalasi](#-instalasi)
- [Menjalankan Development](#-menjalankan-development)
- [Struktur Proyek](#-struktur-proyek)
- [Environment Variables](#-environment-variables)
- [Scripts](#-scripts)
- [Deployment](#-deployment)
- [Contributing](#-contributing)

## ✨ Fitur

### Core Features

- 🛒 **Point of Sale** - Antarmuka kasir yang intuitif dan responsif
- 📦 **Manajemen Inventori** - Kelola produk, kategori, dan stok
- 👥 **Multi-User** - Sistem role (Admin, Kasir) dengan permission
- 📊 **Dashboard & Analytics** - Statistik penjualan real-time
- 🧾 **Riwayat Transaksi** - Pencatatan lengkap dengan cetak struk

### Advanced Features

- 📱 **Responsive Mobile** - Optimized untuk tablet dan smartphone
- 🔄 **Offline Mode** - Transaksi tetap berjalan saat offline
- 🎫 **Promo & Diskon** - Sistem kupon dan promosi
- 👨‍💼 **Manajemen Pelanggan** - Database pelanggan dengan poin loyalti
- 📈 **Laporan Keuangan** - Export laporan ke PDF/Excel

## 🛠 Tech Stack

### Frontend

- **React 18** - UI Library
- **Vite** - Build tool
- **Styled Components** - CSS-in-JS
- **React Router v6** - Routing
- **Framer Motion** - Animations
- **React Query** - Data fetching (recommended)
- **Chart.js** - Charts & visualization

### Backend

- **Node.js** - Runtime
- **Express.js** - Web framework
- **TypeScript** - Type safety
- **MySQL** - Database
- **JWT** - Authentication
- **Bcrypt** - Password hashing

### DevOps

- **Docker** - Containerization
- **pnpm** - Package manager
- **ESLint + Prettier** - Code quality

## 📦 Persyaratan

- **Node.js** >= 18.0.0
- **pnpm** >= 8.0.0
- **MySQL** >= 8.0
- **Docker** (opsional, untuk development dengan database)

## 🚀 Instalasi

### 1. Clone Repository

```bash
git clone https://github.com/ifauzeee/Point-of-Sale
cd smart-pos
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Setup Environment Variables

```bash
cp backend/example.env backend/.env

```

### 4. Setup Database

**Menggunakan Docker (Recommended):**

```bash
docker compose up -d db
```

**Manual MySQL:**

```bash
mysql -u root -p < backend/database/schema.sql
```

### 5. Build Backend

```bash
pnpm --filter backend build
```

## 💻 Menjalankan Development

### All-in-One Mode (Recommended)

```bash
docker compose up -d db

pnpm dev
```

Akses aplikasi di:

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

### Menggunakan Docker (Full Stack)

```bash
docker compose up
```

## 📁 Struktur Proyek

```
smart-pos/
├── frontend/                 # React Frontend
│   ├── src/
│   │   ├── components/       # Reusable components
│   │   │   ├── common/       # Basic UI components
│   │   │   ├── layout/       # Layout components
│   │   │   ├── modals/       # Modal dialogs
│   │   │   ├── features/     # Feature-specific components
│   │   │   └── routes/       # Route guards
│   │   ├── context/          # React Context providers
│   │   ├── hooks/            # Custom React hooks
│   │   ├── pages/            # Page components
│   │   │   ├── auth/         # Authentication pages
│   │   │   ├── admin/        # Admin pages
│   │   │   ├── sales/        # POS & Sales pages
│   │   │   ├── inventory/    # Inventory pages
│   │   │   ├── finance/      # Finance & Reports
│   │   │   └── marketing/    # Promo & Rewards
│   │   ├── services/         # API services
│   │   └── utils/            # Utility functions
│   └── package.json
│
├── backend/                  # Express Backend
│   ├── src/
│   │   ├── config/           # Configuration files
│   │   ├── middleware/       # Express middlewares
│   │   ├── routes/           # API routes
│   │   └── index.ts          # Entry point
│   ├── database/
│   │   └── schema.sql        # Database schema
│   └── package.json
│
├── docker-compose.yml        # Docker configuration
├── package.json              # Root package.json (workspaces)
└── pnpm-workspace.yaml       # pnpm workspace config
```

## 🔐 Environment Variables

### Backend (.env)

| Variable                 | Description                | Default                 |
| ------------------------ | -------------------------- | ----------------------- |
| `PORT`                   | Server port                | `5000`                  |
| `DB_HOST`                | MySQL host                 | `localhost`             |
| `DB_USER`                | MySQL username             | `root`                  |
| `DB_PASSWORD`            | MySQL password             | -                       |
| `DB_NAME`                | Database name              | `smart_pos`             |
| `JWT_SECRET`             | JWT signing secret         | -                       |
| `ENCRYPTION_KEY`         | Encryption key (32 chars)  | -                       |
| `ADMIN_REGISTRATION_KEY` | Key for admin registration | -                       |
| `FRONTEND_URL`           | Frontend URL for CORS      | `http://localhost:5173` |

### Frontend (.env)

| Variable       | Description     | Default                     |
| -------------- | --------------- | --------------------------- |
| `VITE_API_URL` | Backend API URL | `http://localhost:5000/api` |

## 📜 Scripts

### Root Level

```bash
pnpm dev          # Run frontend + backend concurrently
pnpm build        # Build both frontend and backend
pnpm lint         # Run linter on all packages
```

### Frontend

```bash
pnpm --filter smart-pos dev      # Development server
pnpm --filter smart-pos build    # Production build
pnpm --filter smart-pos lint     # Lint frontend code
```

### Backend

```bash
pnpm --filter backend dev        # Development with nodemon
pnpm --filter backend build      # Compile TypeScript
pnpm --filter backend start      # Run compiled code
```

## 🚢 Deployment

### Production Build

```bash
pnpm build

# Frontend output: frontend/dist/
# Backend output: backend/dist/
```

### Docker Production

```bash
docker compose -f docker-compose.prod.yml up -d
```

### Environment Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Use strong `JWT_SECRET` (min 32 chars)
- [ ] Configure proper `FRONTEND_URL` for CORS
- [ ] Enable HTTPS
- [ ] Setup database backups
- [ ] Configure logging service

## 🤝 Contributing

1. Fork repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

### Commit Convention

```
feat: add new feature
fix: bug fix
refactor: code refactoring
docs: documentation updates
style: formatting changes
test: adding tests
chore: maintenance tasks
```

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

Made with ❤️ by Smart POS Team
