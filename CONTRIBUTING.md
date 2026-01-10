# Contributing to Smart POS

Terima kasih telah tertarik untuk berkontribusi ke Smart POS! 🎉

## 📋 Daftar Isi

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Commit Convention](#commit-convention)
- [Pull Request Process](#pull-request-process)

## Code of Conduct

Dengan berpartisipasi dalam proyek ini, Anda setuju untuk menjaga lingkungan yang ramah dan inklusif untuk semua kontributor.

## Getting Started

### 1. Fork & Clone

```bash
git clone https://github.com/YOUR_USERNAME/smart-pos.git
cd smart-pos

git remote add upstream https://github.com/ORIGINAL_OWNER/smart-pos.git
```

### 2. Setup Development Environment

```bash
pnpm install

cp backend/example.env backend/.env

docker compose up -d db

pnpm dev
```

## Development Workflow

### Branch Naming

Gunakan format berikut untuk nama branch:

```
feature/nama-fitur
fix/nama-bug
refactor/nama-area
docs/nama-dokumentasi
```

### Contoh:

```bash
git checkout -b feature/add-export-pdf
git checkout -b fix/checkout-validation
git checkout -b refactor/optimize-queries
```

## Coding Standards

### General

- Gunakan **TypeScript** untuk backend
- Gunakan **ESLint** dan **Prettier** untuk formatting
- Tulis kode yang **readable** dan **self-documenting**
- Tambahkan **comments** untuk logika yang kompleks

### Frontend (React)

```javascript
const ProductCard = ({ product, onAdd }) => {
};

const useProducts = () => {
  const [products, setProducts] = useState([]);
  return { products, loading };
};

const ProductPage = () => {
};
```

### Backend (Express + TypeScript)

```typescript
router.get('/products', validateQuery, getProducts);

export const getProducts = async (req: Request, res: Response) => {
  try {
    const products = await productService.findAll();
    res.json(products);
  } catch (error) {
    next(error);
  }
};

router.get('/products', async (req, res) => {
  const products = await db.query('SELECT * FROM products');
  res.json(products);
});
```

### File Structure

```
components/
├── common/
├── features/
└── layout/

pages/
├── auth/
├── sales/
└── admin/
```

## Commit Convention

Kami menggunakan [Conventional Commits](https://www.conventionalcommits.org/):

### Format

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

| Type       | Deskripsi                              |
| ---------- | -------------------------------------- |
| `feat`     | Fitur baru                             |
| `fix`      | Bug fix                                |
| `docs`     | Dokumentasi                            |
| `style`    | Formatting (tidak ada perubahan logic) |
| `refactor` | Refactoring kode                       |
| `test`     | Menambah/memperbaiki tests             |
| `chore`    | Maintenance tasks                      |
| `perf`     | Performance improvements               |

### Contoh

```bash
git commit -m "feat(pos): add barcode scanner support"

git commit -m "fix(checkout): validate payment amount before submit"

git commit -m "docs(readme): add installation instructions"

git commit -m "refactor(api): extract product service logic"
```

## Pull Request Process

### 1. Sebelum Submit PR

- [ ] Pastikan kode sudah di-lint (`pnpm lint`)
- [ ] Pastikan tidak ada TypeScript errors (`pnpm type-check` jika ada)
- [ ] Test fitur secara manual
- [ ] Update dokumentasi jika diperlukan

### 2. PR Description Template

```markdown
## Deskripsi

[Jelaskan perubahan yang dilakukan]

## Jenis Perubahan

- [ ] Bug fix
- [ ] Fitur baru
- [ ] Breaking change
- [ ] Dokumentasi

## Cara Testing

1. [Langkah 1]
2. [Langkah 2]

## Screenshots (jika ada UI changes)

[Tambahkan screenshots]

## Checklist

- [ ] Kode sudah di-lint
- [ ] Tidak ada console errors
- [ ] Sudah test di mobile view
```

### 3. Review Process

1. Submit PR ke branch `develop` (bukan `main`)
2. Request review dari maintainer
3. Address feedback jika ada
4. Setelah approved, squash & merge

## 🙏 Terima Kasih!

Setiap kontribusi, sekecil apapun, sangat dihargai. Mari bersama-sama membuat Smart POS menjadi lebih baik!

---

Jika ada pertanyaan, silakan buka [Issue](https://github.com/YOUR_REPO/smart-pos/issues) atau hubungi maintainer.
