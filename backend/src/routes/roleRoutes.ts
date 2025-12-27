import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { body, param, validationResult } from 'express-validator';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

const roleValidationRules = [
    body('name').trim().notEmpty().withMessage('Nama peran tidak boleh kosong.'),
    body('description').optional({ checkFalsy: true }).trim(),
    body('permissions').isArray().withMessage('Izin harus berupa array.')
];

const roleIdValidation = [
    param('id').isInt({ min: 1 }).withMessage('ID peran tidak valid.')
];

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [roles] = await pool.query<RowDataPacket[]>(
            'SELECT id, name, description FROM roles WHERE business_id = ? ORDER BY name ASC',
            [businessId]
        );
        res.json(roles);
    } catch (error: any) {
        console.error('Error fetching roles:', error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.get('/permissions', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const [permissions] = await pool.query<RowDataPacket[]>('SELECT id, name, description FROM permissions ORDER BY name ASC');
        res.json(permissions);
    } catch (error: any) {
        console.error('Error fetching permissions:', error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.get('/:id', protect, isAdmin, roleIdValidation, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }
    try {
        const roleId = req.params.id;
        const businessId = req.user!.business_id;
        const [roles] = await pool.query<RowDataPacket[]>('SELECT id, name, description FROM roles WHERE id = ? AND business_id = ?', [roleId, businessId]);
        if (roles.length === 0) {
            res.status(404).json({ message: 'Peran tidak ditemukan.' });
            return;
        }
        const role = roles[0];
        const [permissions] = await pool.query<RowDataPacket[]>('SELECT permission_id FROM role_permissions WHERE role_id = ?', [roleId]);
        role.permissions = permissions.map(p => p.permission_id);
        res.json(role);
    } catch (error: any) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

router.post('/', protect, isAdmin, roleValidationRules, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }
    const { name, description, permissions } = req.body;
    const { business_id: businessId, id: userId } = req.user!;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [existingRole] = await connection.query<RowDataPacket[]>('SELECT id FROM roles WHERE business_id = ? AND name = ?', [businessId, name]);
        if (existingRole.length > 0) {
            await connection.rollback();
            res.status(409).json({ message: 'Nama peran sudah ada.' });
            return;
        }
        const [roleResult] = await connection.query<ResultSetHeader>('INSERT INTO roles (business_id, name, description) VALUES (?, ?, ?)', [businessId, name, description || null]);
        const roleId = roleResult.insertId;
        if (permissions && permissions.length > 0) {
            const permissionValues = permissions.map((pId: number) => [roleId, pId]);
            await connection.query('INSERT INTO role_permissions (role_id, permission_id) VALUES ?', [permissionValues]);
        }
        await connection.commit();
        await logActivity(businessId, userId, 'CREATE_ROLE', `Membuat peran: ${name} (ID: ${roleId}).`);
        res.status(201).json({ message: 'Peran berhasil dibuat.', roleId });
    } catch (error: any) {
        await connection.rollback();
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

router.put('/:id', protect, isAdmin, roleIdValidation, roleValidationRules, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }
    const { name, description, permissions } = req.body;
    const roleId = req.params.id;
    const { business_id: businessId, id: userId } = req.user!;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [originalRole] = await connection.query<RowDataPacket[]>('SELECT name FROM roles WHERE id = ? AND business_id = ?', [roleId, businessId]);
        if (originalRole.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Peran tidak ditemukan.' });
            return;
        }
        if (originalRole[0].name !== name) {
            const [duplicateNameRole] = await connection.query<RowDataPacket[]>('SELECT id FROM roles WHERE business_id = ? AND name = ? AND id != ?', [businessId, name, roleId]);
            if (duplicateNameRole.length > 0) {
                await connection.rollback();
                res.status(409).json({ message: 'Nama peran sudah digunakan.' });
                return;
            }
        }
        await connection.query('UPDATE roles SET name = ?, description = ? WHERE id = ? AND business_id = ?', [name, description || null, roleId, businessId]);
        await connection.query('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
        if (permissions && permissions.length > 0) {
            const permissionValues = permissions.map((pId: number) => [roleId, pId]);
            await connection.query('INSERT INTO role_permissions (role_id, permission_id) VALUES ?', [permissionValues]);
        }
        await connection.commit();
        await logActivity(businessId, userId, 'UPDATE_ROLE', `Memperbarui peran: ${name} (ID: ${roleId}).`);
        res.json({ message: 'Peran berhasil diperbarui.' });
    } catch (error: any) {
        await connection.rollback();
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

router.delete('/:id', protect, isAdmin, roleIdValidation, async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
    }
    const roleId = req.params.id;
    const { business_id: businessId, id: userId } = req.user!;
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const [roleName] = await connection.query<RowDataPacket[]>('SELECT name FROM roles WHERE id = ? AND business_id = ?', [roleId, businessId]);
        if (roleName.length === 0) {
            await connection.rollback();
            res.status(404).json({ message: 'Peran tidak ditemukan.' });
            return;
        }
        const [userCount] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) as count FROM users WHERE role_id = ? AND business_id = ?', [roleId, businessId]);
        if (userCount[0].count > 0) {
            await connection.rollback();
            res.status(400).json({ message: `Tidak dapat menghapus peran karena masih digunakan oleh ${userCount[0].count} pengguna.` });
            return;
        }
        await connection.query('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
        await connection.query('DELETE FROM roles WHERE id = ? AND business_id = ?', [roleId, businessId]);
        await connection.commit();
        await logActivity(businessId, userId, 'DELETE_ROLE', `Menghapus peran: ${roleName[0].name} (ID: ${roleId}).`);
        res.json({ message: 'Peran berhasil dihapus.' });
    } catch (error: any) {
        await connection.rollback();
        res.status(500).json({ message: 'Server Error', error: error.message });
    } finally {
        connection.release();
    }
});

export default router;
