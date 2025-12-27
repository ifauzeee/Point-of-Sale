import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

router.get('/', protect, async (req: Request, res: Response) => {
    const businessId = req.user!.business_id;
    try {
        const [rewards] = await pool.query<RowDataPacket[]>(
            'SELECT * FROM rewards WHERE business_id = ? AND is_active = TRUE ORDER BY points_cost ASC',
            [businessId]
        );
        res.json(rewards);
    } catch (error: any) {
        res.status(500).json({ message: 'Gagal memuat hadiah.', error: error.message });
    }
});

router.post('/', protect, isAdmin, async (req: Request, res: Response) => {
    const { name, description, points_cost, is_active } = req.body;
    const businessId = req.user!.business_id;
    try {
        const [result] = await pool.query<ResultSetHeader>(
            'INSERT INTO rewards (business_id, name, description, points_cost, is_active) VALUES (?, ?, ?, ?, ?)',
            [businessId, name, description, points_cost, is_active]
        );
        await logActivity(businessId, req.user!.id, 'CREATE_REWARD', `Membuat hadiah: ${name}`);
        res.status(201).json({ message: 'Hadiah berhasil dibuat.', rewardId: result.insertId });
    } catch (error: any) {
        res.status(500).json({ message: 'Gagal membuat hadiah.', error: error.message });
    }
});

router.put('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, description, points_cost, is_active } = req.body;
    const businessId = req.user!.business_id;
    try {
        const [result] = await pool.query<ResultSetHeader>(
            'UPDATE rewards SET name = ?, description = ?, points_cost = ?, is_active = ? WHERE id = ? AND business_id = ?',
            [name, description, points_cost, is_active, id, businessId]
        );
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Hadiah tidak ditemukan.' });
            return;
        }
        await logActivity(businessId, req.user!.id, 'UPDATE_REWARD', `Memperbarui hadiah: ${name}`);
        res.json({ message: 'Hadiah berhasil diperbarui.' });
    } catch (error: any) {
        res.status(500).json({ message: 'Gagal memperbarui hadiah.', error: error.message });
    }
});

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const { id } = req.params;
    const businessId = req.user!.business_id;
    try {
        const [result] = await pool.query<ResultSetHeader>('DELETE FROM rewards WHERE id = ? AND business_id = ?', [id, businessId]);
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Hadiah tidak ditemukan.' });
            return;
        }
        await logActivity(businessId, req.user!.id, 'DELETE_REWARD', `Menghapus hadiah ID: ${id}`);
        res.json({ message: 'Hadiah berhasil dihapus.' });
    } catch (error: any) {
        res.status(500).json({ message: 'Gagal menghapus hadiah.', error: error.message });
    }
});

export default router;
