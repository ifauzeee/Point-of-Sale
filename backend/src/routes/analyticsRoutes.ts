import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin } from '../middleware/authMiddleware';
import { getValidDateRange } from '../utils/dateUtils';
import { RowDataPacket } from 'mysql2';

const router = express.Router();

const getStatsForPeriod = async (businessId: number, startDate: string, endDate: string) => {
    if (!startDate || !endDate) {
        throw new Error("Invalid date range provided for stats query.");
    }
    const statsQuery = `
        SELECT
            (SELECT CAST(COALESCE(SUM(total_amount), 0) AS DECIMAL(15,2)) FROM orders WHERE business_id = ? AND created_at BETWEEN ? AND ?) as totalRevenue,
            (SELECT COUNT(id) FROM orders WHERE business_id = ? AND created_at BETWEEN ? AND ?) as totalTransactions,
            CAST(
                COALESCE(
                    (SELECT SUM((oi.price - COALESCE(oi.cost_price, 0)) * oi.quantity)
                    FROM order_items oi JOIN orders o2 ON oi.order_id = o2.id
                    WHERE o2.business_id = ? AND o2.created_at BETWEEN ? AND ?)
                , 0)
            AS DECIMAL(15,2)) as totalProfit,
             COALESCE((
                SELECT SUM(oi.quantity)
                FROM order_items oi JOIN orders o2 ON oi.order_id = o2.id
                WHERE o2.business_id = ? AND created_at BETWEEN ? AND ?
            ), 0) as totalSoldUnits,
            (SELECT COUNT(id) FROM customers WHERE business_id = ? AND created_at BETWEEN ? AND ?) as newCustomers,
            (SELECT SUM(amount) FROM expenses WHERE business_id = ? AND created_at BETWEEN ? AND ?) as totalExpenses,
            (SELECT expected_cash FROM cashier_shifts WHERE business_id = ? AND status = 'closed' ORDER BY end_time DESC LIMIT 1) as cashInDrawer
    `;
    const params = [
        businessId, startDate, endDate,
        businessId, startDate, endDate,
        businessId, startDate, endDate,
        businessId, startDate, endDate,
        businessId, startDate, endDate,
        businessId, startDate, endDate,
        businessId
    ];
    const [statsResult] = await pool.query<RowDataPacket[]>(statsQuery, params);
    const stats = statsResult[0];

    const [defaultCashSetting] = await pool.query<RowDataPacket[]>('SELECT default_starting_cash FROM businesses WHERE id = ?', [businessId]);

    return {
        totalRevenue: Number(stats.totalRevenue),
        totalTransactions: Number(stats.totalTransactions),
        totalProfit: Number(stats.totalProfit),
        totalSoldUnits: Number(stats.totalSoldUnits),
        newCustomers: Number(stats.newCustomers),
        totalExpenses: Number(stats.totalExpenses) || 0,
        cashInDrawer: Number(stats.cashInDrawer) || (defaultCashSetting.length > 0 ? Number(defaultCashSetting[0].default_starting_cash) : 0),
    };
};

router.get('/debug-token', protect, isAdmin, async (req: Request, res: Response) => {
    res.json({
        headers: req.headers,
        user: req.user,
        token: req.headers.authorization
    });
});

router.get('/stats', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;

        if (!businessId) {
            res.status(400).json({ message: 'Invalid business ID' });
            return;
        }

        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const currentPeriodStats = await getStatsForPeriod(businessId, startDate, endDate);

        let previousPeriodStats = null;
        if (req.query.compareStartDate && req.query.compareEndDate) {
            const { startDate: compareStartDate, endDate: compareEndDate } = getValidDateRange(req.query.compareStartDate as string, req.query.compareEndDate as string);
            previousPeriodStats = await getStatsForPeriod(businessId, compareStartDate, compareEndDate);
        }

        res.json({
            current: currentPeriodStats,
            previous: previousPeriodStats,
        });

    } catch (error: any) {
        console.error("Error fetching stats:", error);
        res.status(500).json({
            message: "Failed to fetch stats data.",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

router.get('/daily-revenue-profit', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const query = `
            WITH RECURSIVE dates AS (
                SELECT ? as date
                UNION ALL
                SELECT DATE_ADD(date, INTERVAL 1 DAY)
                FROM dates
                WHERE date < ?
            )
            SELECT
                d.date,
                CAST(COALESCE(SUM(o.total_amount), 0) AS DECIMAL(15,2)) as revenue,
                CAST(COALESCE(SUM(oi.price * oi.quantity) - SUM(COALESCE(oi.cost_price, 0) * oi.quantity), 0) AS DECIMAL(15,2)) as profit
            FROM dates d
            LEFT JOIN orders o ON DATE(o.created_at) = d.date AND o.business_id = ?
            LEFT JOIN order_items oi ON oi.order_id = o.id
            GROUP BY d.date
            ORDER BY d.date ASC;
        `;

        const [results] = await pool.query<RowDataPacket[]>(query, [startDate, endDate, businessId]);

        const formattedResults = results.map(item => ({
            date: new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
            revenue: Number(item.revenue),
            profit: Number(item.profit)
        }));

        res.json(formattedResults);

    } catch (error: any) {
        console.error("Error fetching daily revenue vs profit data:", error);
        res.status(500).json({ message: "Gagal mengambil data grafik." });
    }
});

router.get('/daily-sales', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const dailySalesQuery = `
            WITH RECURSIVE dates AS (
                SELECT ? as date
                UNION ALL
                SELECT DATE_ADD(date, INTERVAL 1 DAY)
                FROM dates
                WHERE date < ?
            )
            SELECT
                dates.date,
                COALESCE(SUM(o.total_amount), 0) as sales
            FROM dates
            LEFT JOIN orders o ON DATE(o.created_at) = dates.date AND o.business_id = ?
            GROUP BY dates.date
            ORDER BY date ASC
        `;
        const [dailySales] = await pool.query<RowDataPacket[]>(dailySalesQuery, [startDate, endDate, businessId]);

        const formattedSales = dailySales.map(item => ({
            ...item,
            sales: parseFloat(item.sales),
            date: new Date(item.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
        }));
        res.json(formattedSales);

    } catch (error: any) {
        console.error("Error fetching daily sales:", error);
        res.status(500).json({ message: "Failed to fetch daily sales data." });
    }
});

router.get('/top-products', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const topProductsQuery = `
            SELECT
                p.name,
                COALESCE(SUM(oi.quantity), 0) as totalSold
            FROM products p
            LEFT JOIN product_variants pv ON p.id = pv.product_id
            LEFT JOIN order_items oi ON pv.id = oi.variant_id
            LEFT JOIN orders o ON oi.order_id = o.id AND o.created_at BETWEEN ? AND ?
            WHERE p.business_id = ? AND p.is_archived = 0
            GROUP BY p.id, p.name
            ORDER BY totalSold DESC
            LIMIT 10
        `;
        const [topProducts] = await pool.query<RowDataPacket[]>(topProductsQuery, [startDate, endDate, businessId]);

        const formattedTopProducts = topProducts.map(product => ({
            ...product,
            totalSold: Number(product.totalSold)
        }));

        res.json(formattedTopProducts);
    } catch (error: any) {
        console.error("Error fetching top products:", error);
        res.status(500).json({ message: "Failed to fetch top products data." });
    }
});

router.get('/product-sales-performance', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const query = `
            SELECT
                p.id, p.name, COALESCE(SUM(oi.quantity), 0) as totalSold
            FROM products p
            LEFT JOIN product_variants pv ON p.id = pv.product_id
            LEFT JOIN order_items oi ON pv.id = oi.variant_id AND oi.order_id IN (
                SELECT id FROM orders WHERE business_id = ? AND created_at BETWEEN ? AND ?
            )
            WHERE p.business_id = ? AND p.is_archived = 0
            GROUP BY p.id, p.name
            ORDER BY totalSold DESC, p.name ASC;
        `;

        const [productPerformance] = await pool.query<RowDataPacket[]>(query, [businessId, startDate, endDate, businessId]);
        res.json(productPerformance);
    } catch (error: any) {
        console.error("Error fetching product sales performance:", error);
        res.status(500).json({ message: "Failed to fetch product sales performance." });
    }
});

router.get('/cashier-performance', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;
        const query = `
            SELECT
                u.id, 
                u.name,
                COALESCE(COUNT(o.id), 0) as totalTransactions,
                COALESCE(SUM(o.total_amount), 0) as totalSales
            FROM users u
            LEFT JOIN orders o ON u.id = o.user_id AND o.business_id = u.business_id AND o.created_at BETWEEN ? AND ?
            WHERE u.business_id = ? AND u.is_active = 1
            GROUP BY u.id, u.name
            ORDER BY totalSales DESC
        `;
        const [cashierPerformance] = await pool.query<RowDataPacket[]>(query, [startDate, endDate, businessId]);
        const formattedPerformance = cashierPerformance.map(item => ({
            ...item,
            totalTransactions: Number(item.totalTransactions),
            totalSales: Number(item.totalSales)
        }));
        res.json(formattedPerformance);
    } catch (error: any) {
        console.error("Error fetching cashier performance:", error);
        res.status(500).json({ message: "Failed to fetch cashier performance." });
    }
});

router.get('/notifications', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        let notifications: any[] = [];

        const [outOfStockProducts] = await pool.query<RowDataPacket[]>(
            `SELECT id, name FROM products WHERE business_id = ? AND stock = 0 AND is_archived = 0`,
            [businessId]
        );
        outOfStockProducts.forEach(p => {
            notifications.push({
                id: `oos-${p.id}`,
                type: 'danger',
                icon: 'FiPackage',
                text: `Stok produk "${p.name}" telah habis.`,
            });
        });

        const [lowStockProducts] = await pool.query<RowDataPacket[]>(
            `SELECT id, name, stock, low_stock_threshold FROM products WHERE business_id = ? AND stock > 0 AND stock <= low_stock_threshold AND is_archived = 0`,
            [businessId]
        );
        lowStockProducts.forEach(p => {
            notifications.push({
                id: `low-${p.id}`,
                type: 'warning',
                icon: 'FiAlertTriangle',
                text: `Stok produk "${p.name}" menipis. Sisa ${p.stock} unit (Batas: ${p.low_stock_threshold}).`,
            });
        });

        res.json(notifications);

    } catch (error: any) {
        console.error("Error fetching notifications:", error);
        res.status(500).json({ message: "Failed to fetch notifications." });
    }
});

router.get('/stock-info', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const [products] = await pool.query<RowDataPacket[]>(
            `SELECT p.id, p.name, p.stock, p.image_url FROM products p WHERE p.business_id = ? AND p.is_archived = 0 ORDER BY p.stock ASC, p.name ASC`,
            [businessId]
        );
        res.json(products);
    } catch (error: any) {
        console.error("Failed to fetch all product stock info", error);
        res.status(500).json({ message: "Server Error" });
    }
});

router.get('/stale-products', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const days = parseInt(req.query.days as string) || 30;

        const query = `
            SELECT
                p.id, p.name, p.stock, MAX(o.created_at) AS lastSoldDate
            FROM products p
            LEFT JOIN product_variants pv ON p.id = pv.product_id
            LEFT JOIN order_items oi ON pv.id = oi.variant_id
            LEFT JOIN orders o ON oi.order_id = o.id AND o.business_id = p.business_id
            WHERE p.business_id = ? AND p.is_archived = 0
            GROUP BY p.id, p.name, p.stock
            HAVING (lastSoldDate IS NULL AND p.stock > 0) OR (DATEDIFF(NOW(), lastSoldDate) > ? AND p.stock > 0)
            ORDER BY lastSoldDate ASC, p.name ASC;
        `;
        const [staleProducts] = await pool.query<RowDataPacket[]>(query, [businessId, days]);
        res.json(staleProducts);
    } catch (error: any) {
        console.error("Error fetching stale products:", error);
        res.status(500).json({ message: "Failed to fetch stale products data." });
    }
});

router.get('/expired-products', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const days = parseInt(req.query.days as string) || 30;

        const query = `
            SELECT id, name, stock, expiration_date FROM products
            WHERE business_id = ? AND expiration_date IS NOT NULL AND expiration_date <= DATE_ADD(NOW(), INTERVAL ? DAY) AND is_archived = 0
            ORDER BY expiration_date ASC;
        `;
        const [expiredProducts] = await pool.query<RowDataPacket[]>(query, [businessId, days]);
        res.json(expiredProducts);
    } catch (error: any) {
        console.error("Error fetching expired products:", error);
        res.status(500).json({ message: "Failed to fetch expired products data." });
    }
});

router.get('/top-customers', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const query = `
            SELECT
                c.id, c.name,
                COALESCE(SUM(o.total_amount), 0) as totalSpent,
                COALESCE(COUNT(o.id), 0) as totalOrders
            FROM customers c
            LEFT JOIN orders o ON c.id = o.customer_id AND o.business_id = c.business_id AND o.created_at BETWEEN ? AND ?
            WHERE c.business_id = ?
            GROUP BY c.id, c.name
            ORDER BY totalSpent DESC
            LIMIT 5;
        `;
        const [topCustomers] = await pool.query<RowDataPacket[]>(query, [startDate, endDate, businessId]);

        const formattedTopCustomers = topCustomers.map(customer => ({
            ...customer,
            totalSpent: Number(customer.totalSpent),
            totalOrders: Number(customer.totalOrders)
        }));

        res.json(formattedTopCustomers);
    } catch (error: any) {
        console.error("Error fetching top customers:", error);
        res.status(500).json({ message: "Failed to fetch top customers data." });
    }
});

router.get('/recent-suppliers', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const limit = parseInt(req.query.limit as string) || 5;

        const query = `
            SELECT id, name, created_at FROM suppliers
            WHERE business_id = ? AND is_archived = 0
            ORDER BY created_at DESC
            LIMIT ?;
        `;
        const [recentSuppliers] = await pool.query<RowDataPacket[]>(query, [businessId, limit]);
        res.json(recentSuppliers);
    } catch (error: any) {
        console.error("Error fetching recent suppliers:", error);
        res.status(500).json({ message: "Failed to fetch recent suppliers data." });
    }
});

router.get('/insights', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const businessId = req.user!.business_id;
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const insights: any[] = [];

        const [revenueTarget] = await pool.query<RowDataPacket[]>('SELECT monthly_revenue_target FROM businesses WHERE id = ?', [businessId]);
        const [currentMonthSales] = await pool.query<RowDataPacket[]>(
            `SELECT COALESCE(SUM(total_amount), 0) as totalSales FROM orders WHERE business_id = ? AND created_at BETWEEN ? AND ?`,
            [businessId, startDate, endDate]
        );

        if (revenueTarget.length > 0 && revenueTarget[0].monthly_revenue_target > 0) {
            const target = revenueTarget[0].monthly_revenue_target;
            const sales = currentMonthSales[0].totalSales;
            if (sales >= target) {
                insights.push({ id: 'insight-sales-target-met', type: 'success', icon: 'FiTrendingUp', text: 'Target pendapatan bulanan tercapai!' });
            } else {
                const remaining = target - sales;
                if (remaining > 0) {
                    insights.push({ id: 'insight-sales-target-remaining', type: 'info', icon: 'FiBarChart', text: `Perlu Rp ${new Intl.NumberFormat('id-ID').format(remaining)} lagi untuk mencapai target.` });
                }
            }
        }

        const [topDay] = await pool.query<RowDataPacket[]>(
            `SELECT DATE(created_at) as date, SUM(total_amount) as sales
            FROM orders WHERE business_id = ? AND created_at BETWEEN ? AND ?
            GROUP BY DATE(created_at) ORDER BY sales DESC LIMIT 1`,
            [businessId, startDate, endDate]
        );
        if (topDay.length > 0 && topDay[0].sales > 0) {
            insights.push({ id: 'insight-high-sales-day', type: 'info', icon: 'FiDollarSign', text: `Hari penjualan tertinggi Anda adalah ${new Date(topDay[0].date).toLocaleDateString('id-ID')}: Rp ${new Intl.NumberFormat('id-ID').format(topDay[0].sales)}.` });
        }

        const [newCustCount] = await pool.query<RowDataPacket[]>(`SELECT COALESCE(COUNT(id), 0) as count FROM customers WHERE business_id = ? AND created_at BETWEEN ? AND ?`, [businessId, startDate, endDate]);
        if (newCustCount[0].count === 0) {
            insights.push({ id: 'insight-no-new-customers', type: 'info', icon: 'FiUsers', text: 'Tidak ada pelanggan baru dalam periode ini. Coba program loyalitas!' });
        }

        res.json(insights);
    } catch (error: any) {
        console.error("Error fetching insights:", error);
        res.status(500).json({ message: "Failed to fetch insights data." });
    }
});

router.get('/product-profitability', protect, isAdmin, async (req: Request, res: Response) => {
    try {
        const { startDate, endDate } = getValidDateRange(req.query.startDate as string, req.query.endDate as string);
        const businessId = req.user!.business_id;

        const profitabilityQuery = `
            SELECT
                p.id, p.name,
                COALESCE(SUM(oi.quantity), 0) as total_quantity_sold,
                CAST(COALESCE(SUM(oi.quantity * oi.price), 0) AS DECIMAL(15,2)) as total_revenue,
                CAST(COALESCE(SUM(oi.quantity * oi.cost_price), 0) AS DECIMAL(15,2)) as total_cost,
                CAST(COALESCE(SUM(oi.quantity * (oi.price - oi.cost_price)), 0) AS DECIMAL(15,2)) as total_profit,
                CAST(
                    CASE
                        WHEN SUM(oi.quantity * oi.price) > 0
                        THEN (SUM(oi.quantity * (oi.price - oi.cost_price)) / SUM(oi.quantity * oi.price)) * 100
                        ELSE 0
                    END
                AS DECIMAL(10,2)) as profit_margin_percentage
            FROM products p
            LEFT JOIN product_variants pv ON p.id = pv.product_id
            JOIN order_items oi ON pv.id = oi.variant_id
            JOIN orders o ON oi.order_id = o.id
            WHERE p.business_id = ? AND o.created_at BETWEEN ? AND ? AND p.is_archived = 0
            GROUP BY p.id, p.name
            ORDER BY total_profit DESC;
        `;

        const [results] = await pool.query<RowDataPacket[]>(profitabilityQuery, [businessId, startDate, endDate]);

        const formattedResults = results.map(item => ({
            ...item,
            total_quantity_sold: Number(item.total_quantity_sold),
            total_revenue: Number(item.total_revenue),
            total_cost: Number(item.total_cost),
            total_profit: Number(item.total_profit),
            profit_margin_percentage: Number(item.profit_margin_percentage)
        }));

        res.json(formattedResults);

    } catch (error: any) {
        console.error("Error fetching product profitability:", error);
        res.status(500).json({ message: "Gagal mengambil data profitabilitas produk." });
    }
});

export default router;
