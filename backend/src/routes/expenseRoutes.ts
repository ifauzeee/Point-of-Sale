import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const expenseValidationRules = [
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Deskripsi pengeluaran tidak boleh kosong.')
    .isLength({ min: 3 })
    .withMessage('Deskripsi pengeluaran minimal 3 karakter.')
    .isLength({ max: 255 })
    .withMessage('Deskripsi pengeluaran maksimal 255 karakter.'),
  body('amount')
    .notEmpty()
    .withMessage('Jumlah pengeluaran tidak boleh kosong.')
    .isFloat({ gt: 0 })
    .withMessage('Jumlah pengeluaran harus angka positif yang valid.'),
];

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
  try {
    const businessId = req.user!.business_id;
    const [expenses] = await pool.query<RowDataPacket[]>(
      `SELECT e.id, e.description, e.amount, e.created_at, u.name as user_name
             FROM expenses e
             JOIN users u ON e.created_by = u.id
             WHERE e.business_id = ? ORDER BY e.created_at DESC`,
      [businessId]
    );
    res.json(expenses);
  } catch (error: any) {
    console.error('Error fetching expenses:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.post('/', protect, isAdmin, expenseValidationRules, async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  const { description, amount } = req.body;
  const businessId = req.user!.business_id;
  const userId = req.user!.id;

  try {
    const [result] = await pool.query<ResultSetHeader>(
      'INSERT INTO expenses (business_id, created_by, description, amount) VALUES (?, ?, ?, ?)',
      [businessId, userId, description, parseFloat(amount)]
    );
    const expenseId = result.insertId;
    await logActivity(
      businessId,
      userId,
      'CREATE_EXPENSE',
      `Created expense: ${description} for Rp ${amount} (ID: ${expenseId}).`
    );
    res.status(201).json({ message: 'Pengeluaran berhasil dicatat!', id: expenseId });
  } catch (error: any) {
    console.error('Error creating expense:', error);
    await logActivity(
      businessId,
      userId,
      'CREATE_EXPENSE_FAILED',
      `Failed to create expense. Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

router.put(
  '/:id',
  protect,
  isAdmin,
  expenseValidationRules,
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({ errors: errors.array() });
      return;
    }

    const { id } = req.params;
    const { description, amount } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
      const [existingExpense] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM expenses WHERE id = ? AND business_id = ?',
        [id, businessId]
      );
      if (existingExpense.length === 0) {
        res.status(404).json({
          message: 'Pengeluaran tidak ditemukan atau Anda tidak memiliki izin untuk mengeditnya.',
        });
        return;
      }

      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE expenses SET description = ?, amount = ? WHERE id = ? AND business_id = ?',
        [description, parseFloat(amount), id, businessId]
      );

      if (result.affectedRows === 0) {
        res
          .status(200)
          .json({ message: 'Pengeluaran ditemukan tetapi tidak ada perubahan yang dibuat.' });
        return;
      }

      await logActivity(
        businessId,
        userId,
        'UPDATE_EXPENSE',
        `Updated expense: ${description} (ID: ${id}).`
      );
      res.status(200).json({ message: 'Pengeluaran berhasil diperbarui!' });
    } catch (error: any) {
      console.error('Error updating expense:', error);
      await logActivity(
        businessId,
        userId,
        'UPDATE_EXPENSE_FAILED',
        `Failed to update expense (ID: ${id}). Error: ${error.message}`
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
    const [existingExpense] = await pool.query<RowDataPacket[]>(
      'SELECT * FROM expenses WHERE id = ? AND business_id = ?',
      [id, businessId]
    );
    if (existingExpense.length === 0) {
      res.status(404).json({
        message: 'Pengeluaran tidak ditemukan atau Anda tidak memiliki izin untuk menghapusnya.',
      });
      return;
    }

    const [result] = await pool.query<ResultSetHeader>(
      'DELETE FROM expenses WHERE id = ? AND business_id = ?',
      [id, businessId]
    );

    if (result.affectedRows === 0) {
      throw new Error('Failed to delete expense.');
    }

    await logActivity(businessId, userId, 'DELETE_EXPENSE', `Deleted expense (ID: ${id}).`);
    res.status(200).json({ message: 'Pengeluaran berhasil dihapus!' });
  } catch (error: any) {
    console.error('Error deleting expense:', error);
    await logActivity(
      businessId,
      userId,
      'DELETE_EXPENSE_FAILED',
      `Failed to delete expense (ID: ${id}). Error: ${error.message}`
    );
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});

export default router;
