import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { createObjectCsvWriter as createCsvWriter } from 'csv-writer';
import path from 'path';
import fs from 'fs';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

router.post('/start', protect, async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const businessId = req.user!.business_id;
    const { starting_cash_override } = req.body || {};
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [existingShift] = await connection.query<RowDataPacket[]>('SELECT id FROM cashier_shifts WHERE user_id = ? AND status = "open"', [userId]);
        if (existingShift.length > 0) {
            await connection.rollback();
            res.status(400).json({ message: 'Anda sudah memiliki shift yang aktif.' });
            return;
        }
        let starting_cash;
        if (starting_cash_override !== undefined && starting_cash_override !== null) {
            starting_cash = parseFloat(starting_cash_override);
        } else {
            const [business] = await connection.query<RowDataPacket[]>('SELECT default_starting_cash FROM businesses WHERE id = ?', [businessId]);
            starting_cash = business.length > 0 ? (business[0].default_starting_cash || 0) : 0;
        }
        const [result] = await connection.query<ResultSetHeader>(
            'INSERT INTO cashier_shifts (business_id, user_id, start_time, starting_cash, status) VALUES (?, ?, NOW(), ?, "open")',
            [businessId, userId, starting_cash]
        );
        await connection.commit();
        await logActivity(businessId, userId, 'START_SHIFT', `Shift dimulai dengan kas awal Rp ${starting_cash}`);
        res.status(201).json({ message: 'Shift berhasil dimulai!', shiftId: result.insertId });
    } catch (error) {
        await connection.rollback();
        console.error("Error starting shift:", error);
        res.status(500).json({ message: "Gagal memulai shift." });
    } finally {
        connection.release();
    }
});

router.post('/close/:id', protect, async (req: Request, res: Response) => {
    const shiftId = req.params.id;
    const userId = req.user!.id;
    const businessId = req.user!.business_id;
    const { physicalEndingCash } = req.body;

    if (physicalEndingCash === undefined || physicalEndingCash === null || isNaN(parseFloat(physicalEndingCash))) {
        res.status(400).json({ message: 'Jumlah kas akhir fisik harus diisi dan berupa angka.' });
        return;
    }

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [shifts] = await connection.query<RowDataPacket[]>('SELECT * FROM cashier_shifts WHERE id = ? AND user_id = ? AND status = "open" FOR UPDATE', [shiftId, userId]);
        if (shifts.length === 0) throw new Error('Shift aktif tidak ditemukan untuk ditutup.');
        const shift = shifts[0];

        const salesQuery = `
            SELECT
                COALESCE(SUM(CASE WHEN payment_method = 'Tunai' THEN total_amount ELSE 0 END), 0) as cash_sales,
                COALESCE(SUM(CASE WHEN payment_method = 'Kartu' THEN total_amount ELSE 0 END), 0) as card_sales,
                COALESCE(SUM(CASE WHEN payment_method = 'QRIS' THEN total_amount ELSE 0 END), 0) as qris_sales,
                COALESCE(SUM(CASE WHEN payment_method NOT IN ('Tunai', 'Kartu', 'QRIS') THEN total_amount ELSE 0 END), 0) as other_sales
             FROM orders 
            WHERE user_id = ? AND business_id = ? AND created_at BETWEEN ? AND NOW()
        `;
        const [salesData] = await connection.query<RowDataPacket[]>(salesQuery, [userId, businessId, shift.start_time]);

        const expenseQuery = `SELECT COALESCE(SUM(amount), 0) as total_expenses FROM expenses WHERE created_by = ? AND created_at BETWEEN ? AND NOW()`;
        const [expenseData] = await connection.query<RowDataPacket[]>(expenseQuery, [userId, shift.start_time]);
        const total_expenses = parseFloat(expenseData[0].total_expenses);

        const cash_sales = parseFloat(salesData[0].cash_sales);
        const card_sales = parseFloat(salesData[0].card_sales);
        const qris_sales = parseFloat(salesData[0].qris_sales);
        const other_sales = parseFloat(salesData[0].other_sales);

        const total_sales = cash_sales + card_sales + qris_sales + other_sales;

        const expected_cash = (parseFloat(shift.starting_cash) + cash_sales) - total_expenses;
        const finalPhysicalCash = parseFloat(physicalEndingCash);
        const difference = finalPhysicalCash - expected_cash;


        const updateQuery = `
            UPDATE cashier_shifts SET 
            end_time = NOW(), ending_cash = ?, cash_sales = ?, card_sales = ?, 
            qris_sales = ?, other_sales = ?, total_sales = ?, expected_cash = ?, 
            difference = ?, status = "closed" 
            WHERE id = ?
        `;
        await connection.query(updateQuery, [
            finalPhysicalCash,
            cash_sales, card_sales, qris_sales, other_sales,
            total_sales, expected_cash, difference, shiftId
        ]);

        await connection.query('UPDATE businesses SET cash_in_drawer = ? WHERE id = ?', [finalPhysicalCash, businessId]);

        await connection.commit();
        await logActivity(businessId, userId, 'CLOSE_SHIFT', `Shift ID ${shiftId} ditutup.`);
        res.status(200).json({
            message: 'Shift berhasil ditutup.',
            report: {
                shiftId,
                userId,
                startingCash: parseFloat(shift.starting_cash),
                totalSales: total_sales,
                cashSales: cash_sales,
                nonCashSales: card_sales + qris_sales + other_sales,
                expectedCash: expected_cash,
                actualCash: finalPhysicalCash,
                difference: difference
            }
        });

    } catch (error: any) {
        await connection.rollback();
        console.error("Error closing shift:", error);
        res.status(500).json({ message: error.message || "Gagal menutup shift." });
    } finally {
        connection.release();
    }
});

router.get('/current', protect, async (req: Request, res: Response) => {
    const userId = req.user!.id;
    try {
        const [currentShift] = await pool.query<RowDataPacket[]>('SELECT * FROM cashier_shifts WHERE user_id = ? AND status = "open"', [userId]);
        res.json({ active: currentShift.length > 0, shift: currentShift.length > 0 ? currentShift[0] : null });
    } catch (error) {
        console.error("Error checking current shift:", error);
        res.status(500).json({ message: "Gagal memeriksa shift." });
    }
});

router.get('/history', protect, isAdmin, async (req: Request, res: Response) => {
    const businessId = req.user!.business_id;
    try {
        const query = `
            SELECT s.*, u.name as user_name FROM cashier_shifts s
            JOIN users u ON s.user_id = u.id
            WHERE s.business_id = ? AND s.status = 'closed'
            ORDER BY s.end_time DESC
        `;
        const [history] = await pool.query<RowDataPacket[]>(query, [businessId]);
        res.json(history);
    } catch (error) {
        console.error("Error fetching shift history:", error);
        res.status(500).json({ message: "Gagal mengambil riwayat shift." });
    }
});

router.delete('/clear-history', protect, isAdmin, async (req: Request, res: Response) => {
    const businessId = req.user!.business_id;
    const userId = req.user!.id;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [result] = await connection.query<ResultSetHeader>('DELETE FROM cashier_shifts WHERE business_id = ? AND status = "closed"', [businessId]);
        await connection.commit();
        await logActivity(businessId, userId, 'CLEAR_SHIFT_HISTORY', `Cleared ${result.affectedRows} closed shifts.`);
        res.status(200).json({ message: 'Semua riwayat shift telah berhasil dihapus.' });
    } catch (error: any) {
        await connection.rollback();
        console.error("Error clearing shift history:", error);
        await logActivity(businessId, userId, 'CLEAR_SHIFT_HISTORY_FAILED', `Error: ${error.message}`);
        res.status(500).json({ message: 'Gagal menghapus riwayat shift.', error: error.message });
    } finally {
        if (connection) connection.release();
    }
});

router.get('/export', protect, isAdmin, async (req: Request, res: Response) => {
    const businessId = req.user!.business_id;
    try {
        const query = `
            SELECT s.*, u.name as user_name FROM cashier_shifts s
            JOIN users u ON s.user_id = u.id
            WHERE s.business_id = ? AND s.status = 'closed'
            ORDER BY s.end_time DESC
        `;
        const [shifts] = await pool.query<RowDataPacket[]>(query, [businessId]);
        if (shifts.length === 0) {
            res.status(404).json({ message: "Tidak ada riwayat shift untuk diekspor." });
            return;
        }
        const exportsDir = path.join(__dirname, '..', 'exports');
        if (!fs.existsSync(exportsDir)) fs.mkdirSync(exportsDir, { recursive: true });
        const filePath = path.join(exportsDir, `shift-history-${Date.now()}.csv`);
        const csvWriter = createCsvWriter({
            path: filePath,
            header: [
                { id: 'id', title: 'SHIFT_ID' },
                { id: 'user_name', title: 'KASIR' },
                { id: 'start_time', title: 'WAKTU_MULAI' },
                { id: 'end_time', title: 'WAKTU_SELESAI' },
                { id: 'starting_cash', title: 'KAS_AWAL' },
                { id: 'ending_cash', title: 'KAS_AKHIR_FISIK' },
                { id: 'expected_cash', title: 'KAS_AKHIR_SISTEM' },
                { id: 'difference', title: 'SELISIH' },
                { id: 'total_sales', title: 'TOTAL_PENJUALAN' },
                { id: 'cash_sales', title: 'PENJUALAN_TUNAI' },
                { id: 'card_sales', title: 'PENJUALAN_KARTU' },
                { id: 'qris_sales', title: 'PENJUALAN_QRIS' },
            ]
        });
        await csvWriter.writeRecords(shifts);
        res.download(filePath, (err) => {
            if (err) console.error("Error sending file:", err);
            fs.unlink(filePath, (unlinkErr) => {
                if (unlinkErr) console.error("Error deleting temp file:", unlinkErr);
            });
        });
    } catch (error) {
        console.error("Error exporting shift history:", error);
        res.status(500).json({ message: "Gagal mengekspor data." });
    }
});

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    const { id } = req.params;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;
    try {
        const [result] = await pool.query<ResultSetHeader>('DELETE FROM cashier_shifts WHERE id = ? AND business_id = ?', [id, businessId]);
        if (result.affectedRows === 0) {
            res.status(404).json({ message: 'Riwayat shift tidak ditemukan.' });
            return;
        }
        await logActivity(businessId, userId, 'DELETE_SHIFT_HISTORY', `Deleted shift ID ${id}.`);
        res.json({ message: 'Riwayat shift berhasil dihapus.' });
    } catch (error: any) {
        console.error("Error deleting shift history:", error);
        await logActivity(businessId, userId, 'DELETE_SHIFT_HISTORY_FAILED', `Error: ${error.message}`);
        res.status(500).json({ message: 'Gagal menghapus riwayat shift.' });
    }
});

export default router;
