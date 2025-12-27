import express, { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { logActivity } from '../utils/logUtils';
import { UserPayload } from '../middleware/authMiddleware';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

router.post('/register',
    protect,
    isAdmin,
    [
        body('name').notEmpty().withMessage('Nama wajib diisi'),
        body('email').isEmail().withMessage('Email tidak valid'),
        body('password').isLength({ min: 6 }).withMessage('Password minimal 6 karakter'),
        body('role').isIn(['admin', 'cashier', 'manager']).withMessage('Role tidak valid')
    ],
    async (req: Request, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({ errors: errors.array() });
            return;
        }

        const { name, email, password, role } = req.body;
        const businessId = req.user?.business_id;

        try {
            const [existingUsers] = await pool.query<RowDataPacket[]>('SELECT * FROM users WHERE email = ? AND business_id = ?', [email, businessId]);
            if (existingUsers.length > 0) {
                res.status(400).json({ message: 'User sudah terdaftar' });
                return;
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            const [result] = await pool.query<ResultSetHeader>(
                'INSERT INTO users (business_id, name, email, password, role) VALUES (?, ?, ?, ?, ?)',
                [businessId, name, email, hashedPassword, role]
            );

            await logActivity(businessId!, req.user!.id, 'REGISTER_USER', `Registering new user: ${email} with role ${role}`);

            res.status(201).json({ message: 'User berhasil didaftarkan', userId: result.insertId });
        } catch (error: any) {
            console.error(error);
            res.status(500).json({ message: 'Server error' });
        }
    }
);

router.post('/login',
    [
        body('email').isEmail().withMessage('Email tidak valid').normalizeEmail(),
        body('password').exists().withMessage('Password wajib diisi')
    ],
    async (req: Request, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({ errors: errors.array() });
            return;
        }

        const { email, password } = req.body;

        try {
            const [users] = await pool.query<RowDataPacket[]>('SELECT * FROM users WHERE email = ?', [email]);
            if (users.length === 0) {
                res.status(401).json({ message: 'Email tidak ditemukan.' });
                return;
            }

            const user = users[0];
            const isMatch = await bcrypt.compare(password, user.password);

            if (!isMatch) {
                res.status(401).json({ message: 'Password salah.' });
                return;
            }

            if (!process.env.JWT_SECRET) {
                throw new Error("JWT_SECRET not defined");
            }

            let permissions: string[] = [];

            const payload: UserPayload = {
                id: user.id,
                name: user.name,
                email: user.email,
                business_id: user.business_id,
                role: user.role,
                permissions: permissions
            };

            const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });

            await logActivity(user.business_id, user.id, 'LOGIN', `User ${user.email} logged in.`);

            res.json({
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    business_id: user.business_id
                }
            });
        } catch (error: any) {
            console.error(error);
            res.status(500).json({ message: 'Server error' });
        }
    }
);

router.get('/profile', protect, async (req: Request, res: Response) => {
    try {
        const [users] = await pool.query<RowDataPacket[]>('SELECT id, name, email, role, business_id, created_at FROM users WHERE id = ?', [req.user?.id]);
        if (users.length === 0) {
            res.status(404).json({ message: 'User tidak ditemukan' });
            return;
        }
        res.json(users[0]);
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const [users] = await pool.query<RowDataPacket[]>('SELECT id, name, email, role, created_at FROM users WHERE business_id = ?', [req.user?.business_id]);
        res.json(users);
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.delete('/:id', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const userIdToDelete = req.params.id;

        if (parseInt(userIdToDelete) === req.user?.id) {
            res.status(400).json({ message: 'Tidak dapat menghapus akun sendiri' });
            return;
        }

        await pool.query('DELETE FROM users WHERE id = ? AND business_id = ?', [userIdToDelete, req.user?.business_id]);
        await logActivity(req.user!.business_id, req.user!.id, 'DELETE_USER', `Deleted user ID ${userIdToDelete}`);

        res.json({ message: 'User berhasil dihapus' });
    } catch (error: any) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/setup',
    [
        body('businessName').notEmpty().withMessage('Nama Bisnis wajib diisi'),
        body('name').notEmpty().withMessage('Nama Admin wajib diisi'),
        body('email').isEmail().withMessage('Email tidak valid'),
        body('password').isLength({ min: 6 }).withMessage('Password minimal 6 karakter')
    ],
    async (req: Request, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            res.status(400).json({ errors: errors.array() });
            return;
        }

        const { businessName, name, email, password } = req.body;

        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const [users] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) as count FROM users');
            if (users[0].count > 0) {
                await connection.rollback();
                res.status(403).json({ message: 'Setup sudah dilakukan. Silakan login.' });
                return;
            }

            const [businessResult] = await connection.query<ResultSetHeader>(
                'INSERT INTO businesses (business_name) VALUES (?)',
                [businessName]
            );
            const businessId = businessResult.insertId;

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            const [userResult] = await connection.query<ResultSetHeader>(
                'INSERT INTO users (business_id, name, email, password, role) VALUES (?, ?, ?, ?, ?)',
                [businessId, name, email, hashedPassword, 'admin']
            );

            await connection.commit();

            res.status(201).json({ message: 'Setup berhasil. Silakan login.', businessId, userId: userResult.insertId });
        } catch (error: any) {
            await connection.rollback();
            console.error(error);
            res.status(500).json({ message: 'Server error during setup' });
        } finally {
            connection.release();
        }
    }
);

export default router;