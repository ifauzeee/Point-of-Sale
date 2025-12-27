import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [suppliers] = await pool.query<RowDataPacket[]>(
            'SELECT id, name, contact_person, phone, email, address, created_at FROM suppliers WHERE business_id = ? AND is_archived = 0 ORDER BY name ASC',
            [businessId]
        );
        res.json(suppliers);
    } catch (error: any) {
        console.error('Error fetching suppliers:', error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});


router.post('/', protect, isAdmin, async (req: Request, res: Response) => {
    const { name, contact_person, phone, email, address } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;
    try {
        const [result] = await pool.query<ResultSetHeader>(
            'INSERT INTO suppliers (business_id, name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?, ?)',
            [businessId, name, contact_person || null, phone || null, email || null, address || null]
        );
        const supplierId = result.insertId;
        await logActivity(businessId, userId, 'CREATE_SUPPLIER', `Created supplier: ${name} (ID: ${supplierId}).`);
        res.status(201).json({ message: 'Supplier berhasil dibuat.', supplierId: supplierId });
    } catch (error) {
        console.error('Error creating supplier:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});


router.put('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const { name, contact_person, phone, email, address } = req.body;
    const { id } = req.params;
    const businessId = req.user!.business_id;
    try {
        const [result] = await pool.query<ResultSetHeader>(
            'UPDATE suppliers SET name = ?, contact_person = ?, phone = ?, email = ?, address = ? WHERE id = ? AND business_id = ?',
            [name, contact_person || null, phone || null, email || null, address || null, id, businessId]
        );
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Supplier tidak ditemukan.' });
            return;
        }
        res.json({ message: 'Supplier berhasil diperbarui.' });
    } catch (error) {
        console.error('Error updating supplier:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});


router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const { id } = req.params;
    const businessId = req.user!.business_id;
    try {
        const [result] = await pool.query<ResultSetHeader>(
            'UPDATE suppliers SET is_archived = 1 WHERE id = ? AND business_id = ?',
            [id, businessId]
        );
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Supplier tidak ditemukan.' });
            return;
        }
        res.json({ message: 'Supplier berhasil diarsipkan.' });
    } catch (error) {
        console.error('Error archiving supplier:', error);
        res.status(500).json({ message: 'Server Error' });
    }
});

export default router;
