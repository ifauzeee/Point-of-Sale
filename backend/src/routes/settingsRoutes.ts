import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { encrypt } from '../utils/encryption';
import { logActivity } from '../utils/logUtils';
import { RowDataPacket } from 'mysql2';

const router = express.Router();

router.get('/business', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [settings] = await pool.query<RowDataPacket[]>(
            'SELECT business_name, address, phone_number, website, logo_url, payment_methods, receipt_logo_url, receipt_footer_text, tax_rate, default_starting_cash FROM businesses WHERE id = ?',
            [businessId]
        );
        if (settings.length === 0) {
            res.status(404).json({ message: 'Pengaturan bisnis tidak ditemukan.' });
            return;
        }
        res.json(settings[0]);
    } catch (error: any) {
        console.error("Error fetching business settings:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
});

router.post('/business', protect, isAdmin, async (req: Request, res: Response) => {
    const {
        business_name, address, phone, website, logo_url, payment_methods,
        receipt_logo_url, receipt_footer_text, tax_rate, default_starting_cash
    } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
        const cashValue = parseFloat(default_starting_cash) || 0;
        await pool.query(
            `UPDATE businesses SET 
                business_name = ?, address = ?, phone_number = ?, website = ?, 
                logo_url = ?, payment_methods = ?, receipt_logo_url = ?, 
                receipt_footer_text = ?, tax_rate = ?, default_starting_cash = ?, cash_in_drawer = ? 
            WHERE id = ?`,
            [
                business_name || null,
                address || null,
                phone || null,
                website || null,
                logo_url || null,
                JSON.stringify(payment_methods),
                receipt_logo_url || null,
                receipt_footer_text || null,
                parseFloat(tax_rate) || 0,
                cashValue,
                cashValue,
                businessId
            ]
        );

        await logActivity(businessId, userId, 'UPDATE_BUSINESS_SETTINGS', 'Setelan bisnis diperbarui.');
        res.status(200).json({ message: 'Setelan bisnis berhasil diperbarui.' });
    } catch (error: any) {
        console.error("Error saving business settings:", error);
        await logActivity(businessId, userId, 'UPDATE_BUSINESS_SETTINGS_FAILED', `Error: ${error.message}`);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
});

router.get('/email', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [settings] = await pool.query<RowDataPacket[]>(
            'SELECT sender_email, sender_name FROM email_settings WHERE business_id = ?',
            [businessId]
        );
        res.json({
            sender_email: settings.length > 0 ? settings[0].sender_email : null,
            sender_name: settings.length > 0 ? settings[0].sender_name : null
        });
    } catch (error: any) {
        console.error("Error fetching email settings:", error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.post('/email', protect, isAdmin, async (req: Request, res: Response) => {
    const { email, appPassword, sender_name } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
        const encryptedPassword = encrypt(appPassword);
        const [existing] = await pool.query<RowDataPacket[]>('SELECT id FROM email_settings WHERE business_id = ?', [businessId]);

        if (existing.length > 0) {
            await pool.query(
                'UPDATE email_settings SET sender_email = ?, app_password = ?, sender_name = ? WHERE business_id = ?',
                [email, encryptedPassword, sender_name || null, businessId]
            );
        } else {
            await pool.query(
                'INSERT INTO email_settings (business_id, sender_email, app_password, sender_name) VALUES (?, ?, ?, ?)',
                [businessId, email, encryptedPassword, sender_name || null]
            );
        }
        await logActivity(businessId, userId, 'UPDATE_EMAIL_SETTINGS', `Setelan email diperbarui.`);
        res.status(200).json({ message: 'Setelan email berhasil disimpan.' });
    } catch (error: any) {
        console.error("Error saving email settings:", error);
        await logActivity(businessId, userId, 'SAVE_EMAIL_SETTINGS_FAILED', `Error: ${error.message}`);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.get('/revenue-target', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [settings] = await pool.query<RowDataPacket[]>(
            'SELECT monthly_revenue_target FROM businesses WHERE id = ?',
            [businessId]
        );
        res.json({ monthly_revenue_target: settings.length > 0 ? settings[0].monthly_revenue_target : 0 });
    } catch (error: any) {
        console.error("Error fetching revenue target:", error);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
});

router.post('/revenue-target', protect, isAdmin, async (req: Request, res: Response) => {
    const { target } = req.body;
    const businessId = req.user!.business_id;
    const userId = req.user!.id;

    try {
        await pool.query(
            'UPDATE businesses SET monthly_revenue_target = ? WHERE id = ?',
            [parseFloat(target), businessId]
        );

        await logActivity(businessId, userId, 'UPDATE_REVENUE_TARGET', `Target pendapatan diperbarui ke ${target}.`);
        res.status(200).json({ message: 'Target pendapatan berhasil diperbarui.' });
    } catch (error: any) {
        console.error("Error saving revenue target:", error);
        await logActivity(businessId, userId, 'UPDATE_REVENUE_TARGET_FAILED', `Error: ${error.message}`);
        res.status(500).json({ message: "Server Error", error: error.message });
    }
});

export default router;