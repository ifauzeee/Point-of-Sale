import express, { Request, Response } from 'express';
import pool from '../config/db';
import { protect, isAdmin, hasPermission } from '../middleware/authMiddleware';
import { getValidDateRange } from '../utils/dateUtils';
import { sendReceiptEmail } from '../utils/emailService';
import { logActivity } from '../utils/logUtils';
import { createObjectCsvWriter as createCsvWriter } from 'csv-writer';
import path from 'path';
import fs from 'fs';
import { handleStockUpdate } from '../services/stockService';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const router = express.Router();

router.post('/', protect, async (req: Request, res: Response) => {
  const {
    items,
    customer_id,
    payment_method,
    amount_paid,
    subtotal_amount,
    tax_amount,
    total_amount,
    promotion_id,
    discount_amount,
  } = req.body;
  const userId = req.user!.id;
  const businessId = req.user!.business_id;

  if (!items || items.length === 0) {
    res.status(400).json({ message: 'Keranjang belanja tidak boleh kosong.' });
    return;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    await handleStockUpdate(connection, items, 1, true);

    const pointsEarned = Math.floor(total_amount / 10000);

    const orderSql =
      'INSERT INTO orders (business_id, user_id, customer_id, subtotal_amount, tax_amount, total_amount, payment_method, amount_paid, promotion_id, discount_amount, points_earned) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    const [orderResult] = await connection.execute<ResultSetHeader>(orderSql, [
      businessId,
      userId,
      customer_id || null,
      subtotal_amount,
      tax_amount || 0,
      total_amount,
      payment_method || 'Tunai',
      amount_paid,
      promotion_id || null,
      discount_amount || 0,
      pointsEarned,
    ]);
    const orderId = orderResult.insertId;

    for (const item of items) {
      const [variants] = await connection.query<RowDataPacket[]>(
        'SELECT product_id, price, cost_price FROM product_variants WHERE id = ?',
        [item.variantId]
      );
      const variant = variants[0];
      const orderItemSql =
        'INSERT INTO order_items (order_id, product_id, variant_id, quantity, price, cost_price) VALUES (?, ?, ?, ?, ?, ?)';
      await connection.execute(orderItemSql, [
        orderId,
        variant.product_id,
        item.variantId,
        item.quantity,
        variant.price,
        variant.cost_price,
      ]);
    }

    await handleStockUpdate(connection, items, 1, false);

    if (customer_id) {
      if (pointsEarned > 0) {
        await connection.execute(
          'INSERT INTO customer_points_log (customer_id, order_id, points_change, description, user_id) VALUES (?, ?, ?, ?, ?)',
          [customer_id, orderId, pointsEarned, `Poin dari Transaksi #${orderId}`, userId]
        );
      }
      const [pointTotals] = await connection.query<RowDataPacket[]>(
        'SELECT SUM(points_change) as total FROM customer_points_log WHERE customer_id = ?',
        [customer_id]
      );
      await connection.execute('UPDATE customers SET points = ? WHERE id = ?', [
        pointTotals[0].total || 0,
        customer_id,
      ]);
    }

    await connection.commit();
    await logActivity(
      businessId,
      userId,
      'CREATE_ORDER',
      `Membuat order ID ${orderId} dengan total ${total_amount}.`
    );
    res.status(201).json({ message: 'Transaksi berhasil dibuat!', orderId: orderId });
  } catch (error: any) {
    await connection.rollback();
    console.error('Create Order Error:', error);
    await logActivity(
      businessId,
      userId,
      'CREATE_ORDER_FAILED',
      `Gagal membuat order. Error: ${error.message}`
    );
    res.status(500).json({ message: error.message || 'Transaksi gagal.' });
  } finally {
    connection.release();
  }
});

router.get('/', protect, isAdmin, async (req: Request, res: Response) => {
  try {
    const businessId = req.user!.business_id;
    const { startDate, endDate } = getValidDateRange(
      req.query.startDate as string,
      req.query.endDate as string
    );
    const sql = `
            SELECT o.id, o.created_at, o.total_amount, o.payment_method, u.name as cashier_name, c.name as customer_name
            FROM orders o
            JOIN users u ON o.user_id = u.id
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.business_id = ? AND o.created_at BETWEEN ? AND ?
            ORDER BY o.created_at DESC
        `;
    const [orders] = await pool.query<RowDataPacket[]>(sql, [businessId, startDate, endDate]);
    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.get('/:id', protect, async (req: Request, res: Response) => {
  try {
    const businessId = req.user!.business_id;
    const orderId = req.params.id;
    const orderSql = `
            SELECT o.*, u.name as cashier_name, c.name as customer_name
            FROM orders o
            JOIN users u ON o.user_id = u.id
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.id = ? AND o.business_id = ?`;
    const [orders] = await pool.query<RowDataPacket[]>(orderSql, [orderId, businessId]);
    if (orders.length === 0) {
      res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
      return;
    }
    const order = orders[0];
    const itemsSql = `SELECT oi.*, p.name as product_name, pv.name as variant_name FROM order_items oi JOIN products p ON oi.product_id = p.id LEFT JOIN product_variants pv ON oi.variant_id = pv.id WHERE oi.order_id = ?`;
    const [items] = await pool.query(itemsSql, [orderId]);
    res.json({ ...order, items });
  } catch (error) {
    console.error('Error fetching single order:', error);
    res.status(500).json({ message: 'Server Error' });
  }
});

router.delete('/clear-history', protect, isAdmin, async (req: Request, res: Response) => {
  const connection = await pool.getConnection();
  const businessId = req.user!.business_id;
  const userId = req.user!.id;
  try {
    await connection.beginTransaction();

    await connection.query(
      'DELETE cpl FROM customer_points_log cpl JOIN customers c ON cpl.customer_id = c.id WHERE c.business_id = ?',
      [businessId]
    );
    await connection.query(
      'DELETE oi FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.business_id = ?',
      [businessId]
    );
    const [ordersDeleteResult] = await connection.query<ResultSetHeader>(
      'DELETE FROM orders WHERE business_id = ?',
      [businessId]
    );
    await connection.query('UPDATE customers SET points = 0 WHERE business_id = ?', [businessId]);

    await connection.query('ALTER TABLE orders AUTO_INCREMENT = 1');
    await connection.query('ALTER TABLE customer_points_log AUTO_INCREMENT = 1');

    await connection.commit();
    await logActivity(
      businessId,
      userId,
      'HARD_RESET_HISTORY',
      `Menghapus ${ordersDeleteResult.affectedRows} order dan SEMUA poin pelanggan.`
    );
    res
      .status(200)
      .json({ message: 'Semua riwayat transaksi dan poin pelanggan telah di-reset sepenuhnya.' });
  } catch (error: any) {
    await connection.rollback();
    console.error('Error clearing history:', error);
    await logActivity(
      businessId,
      userId,
      'CLEAR_ORDER_HISTORY_FAILED',
      `Gagal menghapus riwayat order. Error: ${error.message}`
    );
    res.status(500).json({ message: error.message || 'Gagal menghapus riwayat.' });
  } finally {
    connection.release();
  }
});

router.delete(
  '/:id',
  protect,
  hasPermission('delete_orders'),
  async (req: Request, res: Response) => {
    const connection = await pool.getConnection();
    const businessId = req.user!.business_id;
    const userId = req.user!.id;
    const orderId = req.params.id;

    try {
      await connection.beginTransaction();

      const [orders] = await connection.query<RowDataPacket[]>(
        'SELECT * FROM orders WHERE id = ? AND business_id = ?',
        [orderId, businessId]
      );
      if (orders.length === 0) {
        await connection.rollback();
        res
          .status(404)
          .json({ message: 'Pesanan tidak ditemukan atau Anda tidak memiliki akses.' });
        return;
      }
      const order = orders[0];

      const [itemsToRevert] = await connection.query<RowDataPacket[]>(
        'SELECT * FROM order_items WHERE order_id = ?',
        [orderId]
      );
      if (itemsToRevert.length > 0) {
        const mappedItems = itemsToRevert.map((item) => ({
          variantId: item.variant_id,
          quantity: item.quantity,
        }));
        await handleStockUpdate(connection, mappedItems, -1, false);
      }

      if (order.customer_id) {
        if (order.points_earned > 0) {
          await connection.execute(
            'INSERT INTO customer_points_log (customer_id, order_id, points_change, description, user_id) VALUES (?, ?, ?, ?, ?)',
            [
              order.customer_id,
              order.id,
              -Math.abs(order.points_earned),
              `Pembatalan Poin dari Order #${order.id}`,
              userId,
            ]
          );
        }
        const [newTotalPoints] = await connection.query<RowDataPacket[]>(
          'SELECT SUM(points_change) as total FROM customer_points_log WHERE customer_id = ?',
          [order.customer_id]
        );
        await connection.execute('UPDATE customers SET points = ? WHERE id = ?', [
          newTotalPoints[0].total || 0,
          order.customer_id,
        ]);
      }

      await connection.query('DELETE FROM order_items WHERE order_id = ?', [orderId]);
      await connection.query('DELETE FROM orders WHERE id = ?', [orderId]);

      await connection.commit();
      await logActivity(
        businessId,
        userId,
        'DELETE_ORDER',
        `Deleted order ID ${orderId}. Stock and points reverted.`
      );
      res.json({ message: 'Pesanan berhasil dihapus dan stok serta poin telah dikembalikan.' });
    } catch (error: any) {
      await connection.rollback();
      console.error('Error deleting order:', error);
      await logActivity(
        businessId,
        userId,
        'DELETE_ORDER_ERROR',
        `Error deleting order ID ${orderId}. Error: ${error.message}`
      );
      res.status(500).json({ message: error.message || 'Gagal menghapus pesanan.' });
    } finally {
      connection.release();
    }
  }
);

router.get('/export', protect, isAdmin, async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = getValidDateRange(
      req.query.startDate as string,
      req.query.endDate as string
    );
    const businessId = req.user!.business_id;
    const exportsDir = path.join(__dirname, '..', 'exports');

    if (!fs.existsSync(exportsDir)) {
      fs.mkdirSync(exportsDir, { recursive: true });
    }

    const query = `
            SELECT o.id, o.created_at, u.name as cashier_name, c.name as customer_name, o.payment_method, oi.quantity, p.name as product_name, pv.name as variant_name, oi.price as price_per_item, (oi.price * oi.quantity) as subtotal
            FROM orders o
            JOIN users u ON o.user_id = u.id
            JOIN order_items oi ON o.id = oi.order_id
            JOIN products p ON oi.product_id = p.id
            LEFT JOIN product_variants pv ON oi.variant_id = pv.id
            LEFT JOIN customers c ON o.customer_id = c.id
            WHERE o.business_id = ? AND o.created_at BETWEEN ? AND ?
            ORDER BY o.created_at DESC
        `;
    const [transactions] = await pool.query<RowDataPacket[]>(query, [
      businessId,
      startDate,
      endDate,
    ]);

    if (transactions.length === 0) {
      res
        .status(404)
        .json({ message: 'Tidak ada data transaksi untuk diekspor pada rentang tanggal ini.' });
      return;
    }

    const filePath = path.join(exportsDir, `transactions-${Date.now()}.csv`);
    const csvWriter = createCsvWriter({
      path: filePath,
      header: [
        { id: 'id', title: 'ORDER_ID' },
        { id: 'created_at', title: 'TANGGAL' },
        { id: 'cashier_name', title: 'KASIR' },
        { id: 'customer_name', title: 'PELANGGAN' },
        { id: 'payment_method', title: 'METODE_BAYAR' },
        { id: 'product_name', title: 'PRODUK' },
        { id: 'variant_name', title: 'VARIAN' },
        { id: 'quantity', title: 'JUMLAH' },
        { id: 'price_per_item', title: 'HARGA_SATUAN' },
        { id: 'subtotal', title: 'SUBTOTAL' },
      ],
    });

    await csvWriter.writeRecords(transactions);
    res.download(filePath, (err) => {
      if (err) console.error('Error sending file:', err);
      fs.unlink(filePath, (unlinkErr) => {
        if (unlinkErr) console.error('Error deleting file:', unlinkErr);
      });
    });
  } catch (error) {
    console.error('Error exporting transactions:', error);
    res.status(500).json({ message: 'Gagal mengekspor data.' });
  }
});

router.post('/:id/send-receipt', protect, async (req: Request, res: Response) => {
  const orderId = req.params.id;
  const { email: recipientEmail } = req.body;
  const businessId = req.user!.business_id;
  const userId = req.user!.id;

  if (!recipientEmail) {
    res.status(400).json({ message: 'Alamat email penerima diperlukan.' });
    return;
  }

  try {
    const orderSql = `SELECT o.*, u.name as cashier_name, c.name as customer_name FROM orders o JOIN users u ON o.user_id = u.id LEFT JOIN customers c ON o.customer_id = c.id WHERE o.id = ? AND o.business_id = ?`;
    const [orders] = await pool.query<RowDataPacket[]>(orderSql, [orderId, businessId]);

    if (orders.length === 0) {
      await logActivity(
        businessId,
        userId,
        'SEND_RECEIPT_FAILED',
        `Order ID ${orderId} not found.`
      );
      res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
      return;
    }
    const order = orders[0];

    const itemsSql = `SELECT oi.quantity, oi.price, p.name as product_name, pv.name as variant_name FROM order_items oi JOIN products p ON oi.product_id = p.id LEFT JOIN product_variants pv ON oi.variant_id = pv.id WHERE oi.order_id = ?`;
    const [items] = await pool.query(itemsSql, [orderId]);
    order.items = items;

    const [businesses] = await pool.query<RowDataPacket[]>(
      'SELECT id, business_name, receipt_footer_text, receipt_logo_url FROM businesses WHERE id = ?',
      [businessId]
    );
    const businessInfo = businesses[0];

    await sendReceiptEmail(recipientEmail, order, businessInfo);
    await logActivity(
      businessId,
      userId,
      'SEND_RECEIPT_SUCCESS',
      `Struk untuk order ID ${orderId} dikirim ke ${recipientEmail}.`
    );
    res.status(200).json({ message: 'Struk berhasil dikirim.' });
  } catch (error: any) {
    console.error('Error sending receipt:', error);
    await logActivity(
      businessId,
      userId,
      'SEND_RECEIPT_FAILED',
      `Gagal mengirim struk untuk order ID ${orderId}. Error: ${error.message}`
    );
    if (error.responseCode === 535) {
      res.status(500).json({
        message: 'Gagal mengirim struk: Kesalahan otentikasi. Periksa setelan email Anda.',
      });
      return;
    }
    res.status(500).json({ message: error.message || 'Gagal mengirim struk.' });
  }
});

export default router;
