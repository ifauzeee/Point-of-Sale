import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const rawMaterialValidationRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Nama bahan baku tidak boleh kosong.')
    .isLength({ max: 100 })
    .withMessage('Nama bahan baku maksimal 100 karakter.'),
  body('stock_quantity')
    .notEmpty()
    .withMessage('Kuantitas stok tidak boleh kosong.')
    .isFloat({ min: 0 })
    .withMessage('Kuantitas stok harus berupa angka non-negatif.'),
  body('unit')
    .trim()
    .notEmpty()
    .withMessage('Unit bahan baku tidak boleh kosong.')
    .isLength({ max: 50 })
    .withMessage('Unit bahan baku maksimal 50 karakter.'),
  body('cost_per_unit')
    .notEmpty()
    .withMessage('Harga beli per unit tidak boleh kosong.')
    .isFloat({ gt: 0 })
    .withMessage('Harga beli per unit harus berupa angka positif.'),
];

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
  try {
    const businessId = req.user!.business_id;
    const [materials] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, stock_quantity, unit, cost_per_unit, created_at, updated_at FROM raw_materials WHERE business_id = ? ORDER BY name ASC',
      [businessId]
    );
    res.json(materials);
  } catch (error: any) {
    console.error('Error fetching raw materials:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

router.get('/:id', protect, isAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const businessId = req.user!.business_id;

    const [materials] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, stock_quantity, unit, cost_per_unit, created_at, updated_at FROM raw_materials WHERE id = ? AND business_id = ?',
      [id, businessId]
    );

    if (materials.length === 0) {
      res
        .status(404)
        .json({ message: 'Bahan baku tidak ditemukan atau Anda tidak memiliki akses.' });
      return;
    }
    res.json(materials[0]);
  } catch (error: any) {
    console.error('Error fetching single raw material:', error);
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

router.post(
  '/',
  protect,
  isAdmin,
  rawMaterialValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { name, stock_quantity, unit, cost_per_unit } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
      const [existingMaterial] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM raw_materials WHERE business_id = ? AND name = ?',
        [businessId, name]
      );
      if (existingMaterial.length > 0) {
        res.status(409).json({ message: 'Nama bahan baku sudah ada.' });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        'INSERT INTO raw_materials (business_id, name, stock_quantity, unit, cost_per_unit) VALUES (?, ?, ?, ?, ?)',
        [businessId, name, stock_quantity, unit, cost_per_unit]
      );
      const materialId = result.insertId;
      await logActivity(
        businessId,
        userId,
        'CREATE_RAW_MATERIAL',
        `Membuat bahan baku: ${name} (ID: ${materialId}).`
      );
      res.status(201).json({ message: 'Bahan baku berhasil ditambahkan!', materialId });
    } catch (error: any) {
      console.error('Error creating raw material:', error);
      await logActivity(
        businessId,
        userId,
        'CREATE_RAW_MATERIAL_FAILED',
        `Gagal membuat bahan baku ${name}. Error: ${error.message}`
      );
      res.status(500).json({ message: 'Server Error', error: error.message });
    }
  }
);

router.put(
  '/:id',
  protect,
  isAdmin,
  rawMaterialValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { id } = req.params;
    const { name, stock_quantity, unit, cost_per_unit } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
      const [originalMaterial] = await pool.query<RowDataPacket[]>(
        'SELECT name FROM raw_materials WHERE id = ? AND business_id = ?',
        [id, businessId]
      );
      if (originalMaterial.length === 0) {
        res
          .status(404)
          .json({ message: 'Bahan baku tidak ditemukan atau Anda tidak memiliki akses.' });
        return;
      }

      if (originalMaterial[0].name !== name) {
        const [duplicateNameMaterial] = await pool.query<RowDataPacket[]>(
          'SELECT id FROM raw_materials WHERE business_id = ? AND name = ? AND id != ?',
          [businessId, name, id]
        );
        if (duplicateNameMaterial.length > 0) {
          res
            .status(409)
            .json({ message: 'Nama bahan baku sudah digunakan oleh bahan baku lain.' });
          return;
        }
      }

      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE raw_materials SET name = ?, stock_quantity = ?, unit = ?, cost_per_unit = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND business_id = ?',
        [name, stock_quantity, unit, cost_per_unit, id, businessId]
      );

      if (result.affectedRows === 0) {
        res
          .status(200)
          .json({ message: 'Bahan baku ditemukan tetapi tidak ada perubahan yang dibuat.' });
        return;
      }
      await logActivity(
        businessId,
        userId,
        'UPDATE_RAW_MATERIAL',
        `Memperbarui bahan baku: ${name} (ID: ${id}).`
      );
      res.json({ message: 'Bahan baku berhasil diperbarui.' });
    } catch (error: any) {
      console.error('Error updating raw material:', error);
      await logActivity(
        businessId,
        userId,
        'UPDATE_RAW_MATERIAL_FAILED',
        `Gagal memperbarui bahan baku ID ${id}. Error: ${error.message}`
      );
      res.status(500).json({ message: 'Server Error', error: error.message });
    }
  }
);

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
  const { id } = req.params;
  const businessId = req.user!.business_id;
  const userId = req.user!.id;

  try {
    const [materialName] = await pool.query<RowDataPacket[]>(
      'SELECT name FROM raw_materials WHERE id = ? AND business_id = ?',
      [id, businessId]
    );
    if (materialName.length === 0) {
      res.status(404).json({ message: 'Bahan baku tidak ditemukan atau Anda tidak punya akses.' });
      return;
    }

    const [inRecipe] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) as count FROM recipes WHERE raw_material_id = ?',
      [id]
    );
    if (inRecipe[0].count > 0) {
      res.status(400).json({
        message: 'Bahan baku tidak bisa dihapus karena masih digunakan dalam resep produk.',
      });
      return;
    }

    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM raw_materials WHERE id = ? AND business_id = ?',
      [id, businessId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Gagal menghapus bahan baku.');
    }
    await logActivity(
      businessId,
      userId,
      'DELETE_RAW_MATERIAL',
      `Menghapus bahan baku: ${materialName[0].name} (ID: ${id}).`
    );
    res.json({ message: 'Bahan baku berhasil dihapus.' });
  } catch (error: any) {
    console.error('Error deleting raw material:', error);
    await logActivity(
      businessId,
      userId,
      'DELETE_RAW_MATERIAL_FAILED',
      `Gagal menghapus bahan baku ID ${id}. Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

export default router;
