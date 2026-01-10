import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const categoryValidationRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Nama kategori tidak boleh kosong.')
    .isLength({ min: 3 })
    .withMessage('Nama kategori minimal 3 karakter.')
    .isLength({ max: 50 })
    .withMessage('Nama kategori maksimal 50 karakter.'),
];

const subCategoryValidationRules = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Nama sub-kategori tidak boleh kosong.')
    .isLength({ min: 3 })
    .withMessage('Nama sub-kategori minimal 3 karakter.')
    .isLength({ max: 50 })
    .withMessage('Nama sub-kategori maksimal 50 karakter.'),
];

router.post('/', protect, isAdmin, categoryValidationRules, async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  const { name } = req.body;
  const businessId = req.user!.business_id;

  try {
    const [existingCategories] = await pool.query<RowDataPacket[]>(
      'SELECT id FROM categories WHERE business_id = ? AND name = ?',
      [businessId, name]
    );
    if (existingCategories.length > 0) {
      res.status(409).json({ message: 'Nama kategori sudah ada.' });
      return;
    }

    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO categories (business_id, name) VALUES (?, ?)',
      [businessId, name]
    );
    const categoryId = result.insertId;

    await logActivity(
      businessId,
      req.user!.id,
      'CREATE_CATEGORY',
      `Created category: ${name} (ID: ${categoryId}).`
    );
    res.status(201).json({ message: 'Kategori berhasil ditambahkan!', categoryId });
  } catch (error: any) {
    console.error('Error creating category:', error);
    await logActivity(
      businessId,
      req.user!.id,
      'CREATE_CATEGORY_FAILED',
      `Failed to create category ${name}. Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

router.get('/', protect, async (req: Request, res: Response) => {
  const businessId = req.user!.business_id;
  try {
    const [categories] = await pool.query<RowDataPacket[]>(
      'SELECT id, name FROM categories WHERE business_id = ? ORDER BY name ASC',
      [businessId]
    );
    res.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.put(
  '/:id',
  protect,
  isAdmin,
  categoryValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const categoryId = req.params.id;
    const { name } = req.body;
    const businessId = req.user!.business_id;

    try {
      const [existingCategories] = await pool.query<RowDataPacket[]>(
        'SELECT name FROM categories WHERE id = ? AND business_id = ?',
        [categoryId, businessId]
      );
      if (existingCategories.length === 0) {
        res
          .status(404)
          .json({ message: 'Kategori tidak ditemukan atau Anda tidak memiliki akses.' });
        return;
      }

      const [duplicateNames] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM categories WHERE business_id = ? AND name = ? AND id != ?',
        [businessId, name, categoryId]
      );
      if (duplicateNames.length > 0) {
        res.status(409).json({ message: 'Nama kategori sudah digunakan oleh kategori lain.' });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE categories SET name = ? WHERE id = ? AND business_id = ?',
        [name, categoryId, businessId]
      );

      if (result.affectedRows === 0) {
        res.status(404).json({ message: 'Kategori tidak ditemukan atau tidak ada perubahan.' });
        return;
      }

      await logActivity(
        businessId,
        req.user!.id,
        'UPDATE_CATEGORY',
        `Updated category from "${existingCategories[0].name}" to "${name}" (ID: ${categoryId}).`
      );
      res.json({ message: 'Kategori berhasil diperbarui!' });
    } catch (error: any) {
      console.error('Error updating category:', error);
      await logActivity(
        businessId,
        req.user!.id,
        'UPDATE_CATEGORY_FAILED',
        `Failed to update category ID ${categoryId}. Error: ${error.message}`
      );
      res.status(500).json({ message: 'Server Error', error: error.message });
    }
  }
);

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
  const categoryId = req.params.id;
  const businessId = req.user!.business_id;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [categoryNames] = await connection.query<RowDataPacket[]>(
      'SELECT name FROM categories WHERE id = ? AND business_id = ?',
      [categoryId, businessId]
    );
    if (categoryNames.length === 0) {
      await logActivity(
        businessId,
        req.user!.id,
        'DELETE_CATEGORY_FAILED',
        `Attempted to delete non-existent or unauthorized category ID ${categoryId}.`
      );
      await connection.rollback();
      res.status(404).json({ message: 'Kategori tidak ditemukan atau Anda tidak punya akses.' });
      return;
    }

    await connection.query(
      'UPDATE products SET category_id = NULL WHERE category_id = ? AND business_id = ?',
      [categoryId, businessId]
    );
    await connection.query(
      'UPDATE products SET sub_category_id = NULL WHERE sub_category_id IN (SELECT id FROM sub_categories WHERE category_id = ?) AND business_id = ?',
      [categoryId, businessId]
    );
    await connection.query('DELETE FROM sub_categories WHERE category_id = ? AND business_id = ?', [
      categoryId,
      businessId,
    ]);

    const [result] = await connection.query<ResultSetHeader>(
      'DELETE FROM categories WHERE id = ? AND business_id = ?',
      [categoryId, businessId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Failed to delete category.');
    }

    await connection.commit();
    await logActivity(
      businessId,
      req.user!.id,
      'DELETE_CATEGORY',
      `Deleted category: ${categoryNames[0].name} (ID: ${categoryId}).`
    );
    res.json({ message: 'Kategori dan sub-kategorinya berhasil dihapus.' });
  } catch (error: any) {
    await connection.rollback();
    console.error('Error deleting category:', error);
    await logActivity(
      businessId,
      req.user!.id,
      'DELETE_CATEGORY_FAILED',
      `Failed to delete category ID ${categoryId}. Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  } finally {
    connection.release();
  }
});

router.get('/:categoryId/subcategories', protect, async (req: Request, res: Response) => {
  const categoryId = req.params.categoryId;
  const businessId = req.user!.business_id;
  try {
    const [categoryExists] = await pool.query<RowDataPacket[]>(
      'SELECT id FROM categories WHERE id = ? AND business_id = ?',
      [categoryId, businessId]
    );
    if (categoryExists.length === 0) {
      res.status(404).json({ message: 'Kategori tidak ditemukan atau Anda tidak memiliki akses.' });
      return;
    }

    const [subCategories] = await pool.query<RowDataPacket[]>(
      'SELECT id, name FROM sub_categories WHERE category_id = ? AND business_id = ? ORDER BY name ASC',
      [categoryId, businessId]
    );
    res.json(subCategories);
  } catch (error) {
    console.error('Error fetching subcategories:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.post(
  '/:categoryId/subcategories',
  protect,
  isAdmin,
  subCategoryValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const categoryId = req.params.categoryId;
    const { name } = req.body;
    const businessId = req.user!.business_id;

    try {
      const [category] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM categories WHERE id = ? AND business_id = ?',
        [categoryId, businessId]
      );
      if (category.length === 0) {
        res
          .status(404)
          .json({ message: 'Kategori tidak ditemukan atau Anda tidak memiliki akses.' });
        return;
      }

      const [existingSubCategory] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM sub_categories WHERE category_id = ? AND business_id = ? AND name = ?',
        [categoryId, businessId, name]
      );
      if (existingSubCategory.length > 0) {
        res.status(409).json({ message: 'Nama sub-kategori sudah ada dalam kategori ini.' });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        'INSERT INTO sub_categories (category_id, business_id, name) VALUES (?, ?, ?)',
        [categoryId, businessId, name]
      );
      const subCategoryId = result.insertId;
      await logActivity(
        businessId,
        req.user!.id,
        'CREATE_SUB_CATEGORY',
        `Created sub-category: ${name} (Category ID: ${categoryId}, Sub-category ID: ${subCategoryId}).`
      );
      res.status(201).json({ message: 'Sub-kategori berhasil ditambahkan!', subCategoryId });
    } catch (error: any) {
      console.error('Error creating sub-category:', error);
      await logActivity(
        businessId,
        req.user!.id,
        'CREATE_SUB_CATEGORY_FAILED',
        `Failed to create sub-category ${name} for category ID ${categoryId}. Error: ${error.message}`
      );
      res.status(500).json({ message: 'Server Error', error: error.message });
    }
  }
);

router.put(
  '/subcategories/:id',
  protect,
  isAdmin,
  subCategoryValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const subCategoryId = req.params.id;
    const { name } = req.body;
    const businessId = req.user!.business_id;

    try {
      const [existingSubCategory] = await pool.query<RowDataPacket[]>(
        'SELECT name, category_id FROM sub_categories WHERE id = ? AND business_id = ?',
        [subCategoryId, businessId]
      );
      if (existingSubCategory.length === 0) {
        res
          .status(404)
          .json({ message: 'Sub-kategori tidak ditemukan atau Anda tidak memiliki akses.' });
        return;
      }

      const [duplicateName] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM sub_categories WHERE category_id = ? AND business_id = ? AND name = ? AND id != ?',
        [existingSubCategory[0].category_id, businessId, name, subCategoryId]
      );
      if (duplicateName.length > 0) {
        res.status(409).json({
          message: 'Nama sub-kategori sudah digunakan oleh sub-kategori lain dalam kategori ini.',
        });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE sub_categories SET name = ? WHERE id = ? AND business_id = ?',
        [name, subCategoryId, businessId]
      );

      if (result.affectedRows === 0) {
        res.status(404).json({ message: 'Sub-kategori tidak ditemukan atau tidak ada perubahan.' });
        return;
      }

      await logActivity(
        businessId,
        req.user!.id,
        'UPDATE_SUB_CATEGORY',
        `Updated sub-category from "${existingSubCategory[0].name}" to "${name}" (ID: ${subCategoryId}).`
      );
      res.json({ message: 'Sub-kategori berhasil diperbarui!' });
    } catch (error: any) {
      console.error('Error updating sub-category:', error);
      await logActivity(
        businessId,
        req.user!.id,
        'UPDATE_SUB_CATEGORY_FAILED',
        `Failed to update sub-category ID ${subCategoryId}. Error: ${error.message}`
      );
      res.status(500).json({ message: 'Server Error', error: error.message });
    }
  }
);

router.delete('/subcategories/:id', protect, isAdmin, async (req: Request, res: Response) => {
  const subCategoryId = req.params.id;
  const businessId = req.user!.business_id;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [subCategoryName] = await connection.query<RowDataPacket[]>(
      'SELECT name FROM sub_categories WHERE id = ? AND business_id = ?',
      [subCategoryId, businessId]
    );
    if (subCategoryName.length === 0) {
      await logActivity(
        businessId,
        req.user!.id,
        'DELETE_SUB_CATEGORY_FAILED',
        `Attempted to delete non-existent or unauthorized sub-category ID ${subCategoryId}.`
      );
      await connection.rollback();
      res
        .status(404)
        .json({ message: 'Sub-kategori tidak ditemukan atau Anda tidak punya akses.' });
      return;
    }

    await connection.query(
      'UPDATE products SET sub_category_id = NULL WHERE sub_category_id = ? AND business_id = ?',
      [subCategoryId, businessId]
    );
    const [result] = await connection.query<ResultSetHeader>(
      'DELETE FROM sub_categories WHERE id = ? AND business_id = ?',
      [subCategoryId, businessId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Failed to delete sub-category.');
    }

    await connection.commit();
    await logActivity(
      businessId,
      req.user!.id,
      'DELETE_SUB_CATEGORY',
      `Deleted sub-category: ${subCategoryName[0].name} (ID: ${subCategoryId}).`
    );
    res.json({ message: 'Sub-kategori berhasil dihapus.' });
  } catch (error: any) {
    await connection.rollback();
    console.error('Error deleting sub-category:', error);
    await logActivity(
      businessId,
      req.user!.id,
      'DELETE_SUB_CATEGORY_FAILED',
      `Failed to delete sub-category ID ${subCategoryId}. Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  } finally {
    connection.release();
  }
});

export default router;
