import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const stockAdjustmentValidationRules = [
    body('productId')
        .notEmpty().withMessage('ID produk tidak boleh kosong.')
        .isInt({ min: 1 }).withMessage('ID produk tidak valid.'),
    body('newStockQuantity')
        .notEmpty().withMessage('Kuantitas stok baru tidak boleh kosong.')
        .isInt({ min: 0 }).withMessage('Kuantitas stok baru harus berupa angka non-negatif.'),
    body('type')
        .trim()
        .notEmpty().withMessage('Tipe penyesuaian tidak boleh kosong.')
        .isIn(['adjustment', 'damage', 'return', 'other']).withMessage('Tipe penyesuaian tidak valid.'),
    body('reason')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 255 }).withMessage('Alasan penyesuaian maksimal 255 karakter.')
];

router.post('/adjust', protect, isAdmin, stockAdjustmentValidationRules, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }

    const { productId, newStockQuantity, type, reason } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [product] = await connection.query<RowDataPacket[]>(
            'SELECT stock, name FROM products WHERE id = ? AND business_id = ? FOR UPDATE',
            [productId, businessId]
        );

        if (product.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Produk tidak ditemukan atau bukan milik bisnis Anda.' });
            return;
        }

        const currentStock = product[0].stock;
        const quantityChange = newStockQuantity - currentStock;

        await connection.query(
            'INSERT INTO stock_adjustments (business_id, product_id, user_id, type, quantity_change, reason) VALUES (?, ?, ?, ?, ?, ?)',
            [businessId, productId, userId, type, quantityChange, reason || null]
        );

        await connection.query(
            'UPDATE products SET stock = ? WHERE id = ?',
            [newStockQuantity, productId]
        );

        await connection.commit();

        await logActivity(
            businessId,
            userId,
            'STOCK_ADJUSTMENT',
            `Stok produk "${product[0].name}" (ID: ${productId}) diubah dari ${currentStock} menjadi ${newStockQuantity}. Alasan: ${type}.`
        );

        res.status(200).json({ message: 'Stok berhasil disesuaikan.' });

    } catch (error: any) {
        await connection.rollback();
        console.error("Stock Adjustment Error:", error);
        res.status(500).json({ message: error.message || 'Gagal menyesuaikan stok.' });
    } finally {
        connection.release();
    }
});

export default router;
