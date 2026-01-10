import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import rateLimit from 'express-rate-limit';
import { logger, requestLogger, logError } from './utils/logger';

import userRoutes from './routes/userRoutes';
import productRoutes from './routes/productRoutes';
import orderRoutes from './routes/orderRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import settingsRoutes from './routes/settingsRoutes';
import categoryRoutes from './routes/categoryRoutes';
import supplierRoutes from './routes/supplierRoutes';
import customerRoutes from './routes/customerRoutes';
import uploadRoutes from './routes/uploadRoutes';
import expenseRoutes from './routes/expenseRoutes';
import reportRoutes from './routes/reportRoutes';

import promotionRoutes from './routes/promotionRoutes';
import stockRoutes from './routes/stockRoutes';
import purchaseOrderRoutes from './routes/purchaseOrderRoutes';
import rawMaterialRoutes from './routes/rawMaterialRoutes';
import roleRoutes from './routes/roleRoutes';
import rewardsRoutes from './routes/rewardsRoutes';

const allowedOrigins = [process.env.FRONTEND_URL || 'http://localhost:5173'];
const corsOptions: cors.CorsOptions = {
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  exposedHeaders: ['Content-Disposition'],
};

const app = express();

app.options('*', cors(corsOptions));
app.use(cors(corsOptions));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  message: 'Terlalu banyak permintaan dari IP ini, silakan coba lagi setelah 15 menit.',
});

app.use('/api/', apiLimiter);
app.use(requestLogger);
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/raw-materials', rawMaterialRoutes);
app.use('/api/roles', roleRoutes);

app.use('/api/rewards', rewardsRoutes);

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/', (req: Request, res: Response) => {
  res.status(200).send('Smart POS Backend API is running!');
});

const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  logError(err, `[${req.method}] ${req.originalUrl}`);

  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    message: err.message || 'Terjadi kesalahan pada server.',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};

app.use(errorHandler);

const port = process.env.PORT || 5000;

if (require.main === module) {
  app.listen(port, () => {
    logger.info(`🚀 Backend server running at http://localhost:${port}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

export default app;
