import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface UserPayload {
    id: number;
    name: string;
    email: string;
    business_id: number;
    role: string;
    permissions: string[];
}

declare global {
    namespace Express {
        interface Request {
            user?: UserPayload;
        }
    }
}

export const protect = async (req: Request, res: Response, next: NextFunction) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;

            req.user = {
                id: decoded.id,
                name: decoded.name,
                email: decoded.email,
                business_id: decoded.business_id,
                role: decoded.role,
                permissions: decoded.permissions || []
            };

            return next();
        } catch (error) {
            res.status(401).json({ message: 'Token not valid or expired.' });
            return;
        }
    }

    if (!token) {
        res.status(401).json({ message: 'No token, authorization failed.' });
        return;
    }
};

export const isAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (req.user && req.user.role?.toLowerCase() === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Access denied. Admin role required.' });
    }
};

export const hasPermission = (permissionName: string) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (req.user && req.user.permissions && req.user.permissions.includes(permissionName)) {
            next();
        } else {
            res.status(403).json({ message: `Akses ditolak. Izin '${permissionName}' diperlukan.` });
        }
    };
};