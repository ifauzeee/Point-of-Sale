import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const customerValidationRules = [
    body('name').trim().notEmpty().withMessage('Nama pelanggan tidak boleh kosong.'),
    body('phone').optional({ checkFalsy: true }).trim(),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Email tidak valid.').normalizeEmail(),
    body('address').optional({ checkFalsy: true }).trim()
];

router.get('/', protect, async (req: Request, res: Response) => {
    const { search } = req.query;
    const businessId = req.user!.business_id;
    try {
        let query = 'SELECT id, name, phone, email, points FROM customers WHERE business_id = ?';
        const params: any[] = [businessId];

        if (search && (search as string).trim() !== '') {
            query += ' AND (name LIKE ? OR phone LIKE ?)';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm);
        }

        query += ' ORDER BY name ASC';
        const [customers] = await pool.query<RowDataPacket[]>(query, params);
        res.json(customers);
    } catch (error: any) {
        console.error("Error fetching customers:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.get('/:id', protect, async (req: Request, res: Response) => {
    const customerId = req.params.id;
    const businessId = req.user!.business_id;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [customers] = await connection.query<RowDataPacket[]>('SELECT * FROM customers WHERE id = ? AND business_id = ? FOR UPDATE', [customerId, businessId]);

        if (customers.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
            return;
        }

        const customer = customers[0];

        const [correctPointsData] = await connection.query<RowDataPacket[]>('SELECT COALESCE(SUM(points_change), 0) as total FROM customer_points_log WHERE customer_id = ?', [customerId]);
        const correctTotalPoints = correctPointsData[0].total;

        if (customer.points !== correctTotalPoints) {
            await connection.query('UPDATE customers SET points = ? WHERE id = ?', [correctTotalPoints, customerId]);
            await logActivity(businessId, req.user!.id, 'SYNC_POINTS', `Menyesuaikan poin pelanggan ID ${customerId}. Poin Lama: ${customer.points}, Poin Baru: ${correctTotalPoints}.`);
            customer.points = correctTotalPoints;
        }

        await connection.commit();
        res.json(customer);
    } catch (error: any) {
        await connection.rollback();
        console.error("Error fetching single customer:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

router.get('/:id/history', protect, async (req: Request, res: Response) => {
    const customerId = req.params.id;
    const businessId = req.user!.business_id;
    try {
        const query = `
            (SELECT 
                o.id, o.created_at, o.total_amount, 
                o.points_earned as points_change,
                'Penjualan' as type,
                CONCAT('Transaksi #', o.id) as description
            FROM orders o
            WHERE o.customer_id = ? AND o.business_id = ?)
            UNION ALL
            (SELECT 
                cpl.id, cpl.created_at, 0 as total_amount,
                cpl.points_change,
                'Poin' as type,
                cpl.description
            FROM customer_points_log cpl
            WHERE cpl.customer_id = ? AND cpl.order_id IS NULL)
            ORDER BY created_at DESC;
        `;
        const [history] = await pool.query<RowDataPacket[]>(query, [customerId, businessId, customerId]);
        res.json(history);
    } catch (error: any) {
        console.error("Error fetching customer history:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.get('/:id/stats', protect, async (req: Request, res: Response) => {
    const customerId = req.params.id;
    const businessId = req.user!.business_id;
    try {
        const statsQuery = `
            SELECT
                (SELECT COUNT(id) FROM orders WHERE customer_id = ? AND business_id = ?) as totalOrders,
                (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE customer_id = ? AND business_id = ?) as totalSpent,
                (SELECT COALESCE(SUM(points_change), 0) FROM customer_points_log WHERE customer_id = ? AND points_change > 0) as totalPointsEarned
        `;
        const [statsResult] = await pool.query<RowDataPacket[]>(statsQuery, [customerId, businessId, customerId, businessId, customerId]);
        const stats = statsResult[0];

        const [salesOrders] = await pool.query<RowDataPacket[]>('SELECT total_amount FROM orders WHERE customer_id = ? AND business_id = ? AND total_amount > 0', [customerId, businessId]);
        const totalSalesOrders = salesOrders.length;
        const totalAmountFromSales = salesOrders.reduce((sum, order) => sum + parseFloat(order.total_amount), 0);
        stats.avgOrderValue = totalSalesOrders > 0 ? totalAmountFromSales / totalSalesOrders : 0;

        res.json(stats);
    } catch (error: any) {
        console.error("Error fetching customer stats:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.post('/', protect, isAdmin, customerValidationRules, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }

    const { name, phone, email, address } = req.body;
    const { business_id: businessId, id: userId } = req.user!;

    try {
        const [result] = await pool.query<ResultSetHeader>('INSERT INTO customers (business_id, name, phone, email, address) VALUES (?, ?, ?, ?, ?)', [businessId, name, phone || null, email || null, address || null]);
        await logActivity(businessId, userId, 'CREATE_CUSTOMER', `Membuat pelanggan baru: ${name}`);
        res.status(201).json({ message: 'Pelanggan berhasil ditambahkan.', customerId: result.insertId });
    } catch (error: any) {
        console.error("Error creating customer:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.put('/:id', protect, isAdmin, customerValidationRules, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }

    const customerId = req.params.id;
    const { name, phone, email, address } = req.body;
    const { business_id: businessId, id: userId } = req.user!;

    try {
        const [result] = await pool.query<ResultSetHeader>('UPDATE customers SET name = ?, phone = ?, email = ?, address = ? WHERE id = ? AND business_id = ?', [name, phone || null, email || null, address || null, customerId, businessId]);
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
            return;
        }

        await logActivity(businessId, userId, 'UPDATE_CUSTOMER', `Memperbarui pelanggan: ${name}`);
        res.json({ message: 'Data pelanggan berhasil diperbarui.' });
    } catch (error: any) {
        console.error("Error updating customer:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const customerId = req.params.id;
    const { business_id: businessId, id: userId } = req.user!;
    try {
        const [result] = await pool.query<ResultSetHeader>('DELETE FROM customers WHERE id = ? AND business_id = ?', [customerId, businessId]);
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
            return;
        }

        await logActivity(businessId, userId, 'DELETE_CUSTOMER', `Menghapus pelanggan ID: ${customerId}`);
        res.json({ message: 'Pelanggan berhasil dihapus.' });
    } catch (error: any) {
        console.error("Error deleting customer:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.post('/:id/redeem', protect, async (req: Request, res: Response) => {
    const { id: customerId } = req.params;
    const { business_id: businessId, id: userId } = req.user!;
    const { pointsToRedeem, description } = req.body;

    const points = Math.abs(parseInt(pointsToRedeem, 10));

    if (!points || points <= 0 || !description) {
        res.status(400).json({ message: 'Jumlah poin dan deskripsi harus diisi dengan benar.' });
        return;
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [customers] = await connection.query<RowDataPacket[]>('SELECT points FROM customers WHERE id = ? AND business_id = ? FOR UPDATE', [customerId, businessId]);

        if (customers.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
            return;
        }

        const customer = customers[0];

        if (customer.points < points) {
            await connection.rollback();
            res.status(400).json({ message: 'Poin pelanggan tidak mencukupi.' });
            return;
        }

        await connection.query('UPDATE customers SET points = points - ? WHERE id = ?', [points, customerId]);
        await connection.query('INSERT INTO customer_points_log (customer_id, points_change, description, user_id) VALUES (?, ?, ?, ?)', [customerId, -points, description, userId]);

        await connection.commit();
        await logActivity(businessId, userId, 'REDEEM_POINTS', `Menukarkan ${points} poin untuk pelanggan ID ${customerId}. Alasan: ${description}`);
        res.status(200).json({ message: 'Poin berhasil ditukarkan.' });
    } catch (error: any) {
        await connection.rollback();
        console.error("Error redeeming points:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

router.post('/:id/redeem-reward', protect, async (req: Request, res: Response) => {
    const { id: customerId } = req.params;
    const { reward_id } = req.body;
    const { business_id: businessId, id: userId } = req.user!;

    if (!reward_id) {
        res.status(400).json({ message: 'ID Hadiah harus disertakan.' });
        return;
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [customers] = await connection.query<RowDataPacket[]>('SELECT points FROM customers WHERE id = ? AND business_id = ? FOR UPDATE', [customerId, businessId]);
        const [rewards] = await connection.query<RowDataPacket[]>('SELECT name, points_cost FROM rewards WHERE id = ? AND business_id = ? AND is_active = TRUE', [reward_id, businessId]);

        if (customers.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
            return;
        }
        if (rewards.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Hadiah tidak ditemukan atau tidak aktif.' });
            return;
        }

        const customer = customers[0];
        const reward = rewards[0];

        if (customer.points < reward.points_cost) {
            await connection.rollback();
            res.status(400).json({ message: 'Poin pelanggan tidak mencukupi untuk menukarkan hadiah ini.' });
            return;
        }

        await connection.query('UPDATE customers SET points = points - ? WHERE id = ?', [reward.points_cost, customerId]);
        const logDescription = `Menukarkan Hadiah: ${reward.name}`;
        await connection.query('INSERT INTO customer_points_log (customer_id, points_change, description, user_id) VALUES (?, ?, ?, ?)', [customerId, -reward.points_cost, logDescription, userId]);
        await connection.query('INSERT INTO reward_redemptions (customer_id, reward_id, user_id, points_spent) VALUES (?, ?, ?, ?)', [customerId, reward_id, userId, reward.points_cost]);

        await connection.commit();

        await logActivity(businessId, userId, 'REDEEM_REWARD', `Pelanggan ID ${customerId} menukarkan ${reward.points_cost} poin untuk "${reward.name}".`);
        res.status(200).json({ message: 'Hadiah berhasil ditukarkan!' });
    } catch (error: any) {
        await connection.rollback();
        console.error("Error redeeming reward:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

export default router;
