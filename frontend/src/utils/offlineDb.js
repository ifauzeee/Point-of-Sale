
import Dexie from 'dexie';

export const db = new Dexie('SmartPOSDatabase');

db.version(1).stores({
    offlineOrders: '++id, orderData.createdAt',
});


export async function addOfflineOrder(orderData) {
    try {
        if (!orderData || typeof orderData !== 'object') {
            return { success: false, error: 'Order data must be a valid object' };
        }
        if (!orderData.createdAt) {
            return { success: false, error: 'Missing required field: createdAt' };
        }
        if (!Array.isArray(orderData.items) || orderData.items.length === 0) {
            return { success: false, error: 'Missing or invalid required field: items' };
        }

        if (typeof orderData.total_amount !== 'number' || orderData.total_amount < 0) {
            return { success: false, error: 'Missing or invalid required field: total_amount' };
        }
        const id = await db.offlineOrders.add({ orderData });
        return { success: true, id };
    } catch (error) {
        console.error('Failed to save offline order:', error);
        return { success: false, error: `Failed to save offline order: ${error.message}` };
    }
}


export async function getAllOfflineOrders() {
    try {
        const data = await db.offlineOrders.toArray();
        return { success: true, data };
    } catch (error) {
        console.error('Failed to retrieve offline orders:', error);
        return { success: false, error: `Failed to retrieve offline orders: ${error.message}` };
    }
}


export async function deleteOfflineOrder(id) {
    try {
        if (typeof id !== 'number' || id <= 0) {
            return { success: false, error: 'Invalid order ID: Must be a positive number' };
        }
        await db.offlineOrders.delete(id);
        return { success: true };
    } catch (error) {
        console.error(`Failed to delete offline order ID ${id}:`, error);
        return { success: false, error: `Failed to delete offline order: ${error.message}` };
    }
}