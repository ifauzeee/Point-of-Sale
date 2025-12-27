import pool from '../config/db';

export async function logActivity(businessId: number, userId: number, action: string, details: any): Promise<void> {
    try {
        const detailString = typeof details === 'object' ? JSON.stringify(details) : String(details);
        const query = 'INSERT INTO activity_logs (business_id, user_id, action, details) VALUES (?, ?, ?, ?)';
        await pool.execute(query, [businessId, userId, action, detailString]);
    } catch (error) {
        console.error("Failed to log activity:", error);
    }
}