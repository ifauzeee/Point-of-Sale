import { PoolConnection } from 'mysql2/promise';
import { RowDataPacket } from 'mysql2';

interface CartItem {
    variantId?: number;
    variant_id?: number;
    quantity: number;
    [key: string]: any;
}

export async function handleStockUpdate(connection: PoolConnection, items: CartItem[], factor: number = 1, validateOnly: boolean = false): Promise<void> {
    for (const item of items) {
        const variantId = item.variantId || item.variant_id;
        const [variants] = await connection.query<RowDataPacket[]>('SELECT product_id FROM product_variants WHERE id = ?', [variantId]);

        if (variants.length === 0) {
            throw new Error(`Varian produk dengan ID ${variantId} tidak ditemukan.`);
        }
        const variant = variants[0];
        const productId = variant.product_id;

        const [products] = await connection.query<RowDataPacket[]>('SELECT name, stock FROM products WHERE id = ? FOR UPDATE', [productId]);
        if (products.length === 0) {
            throw new Error(`Produk dengan ID ${productId} tidak ditemukan.`);
        }
        const product = products[0];

        if (factor > 0 && product.stock < item.quantity) {
            throw new Error(`Stok untuk produk "${product.name}" tidak mencukupi.`);
        }
        if (!validateOnly) {
            await connection.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity * factor, productId]);
        }

        const [recipeItems] = await connection.query<RowDataPacket[]>('SELECT * FROM recipes WHERE product_id = ?', [productId]);
        if (recipeItems.length > 0) {
            for (const recipeItem of recipeItems) {
                const [materials] = await connection.query<RowDataPacket[]>('SELECT name, stock_quantity, unit FROM raw_materials WHERE id = ? FOR UPDATE', [recipeItem.raw_material_id]);
                if (materials.length === 0) {
                    throw new Error(`Bahan baku dengan ID ${recipeItem.raw_material_id} tidak ditemukan.`);
                }
                const material = materials[0];

                const requiredQuantity = recipeItem.quantity_used * item.quantity;
                if (factor > 0 && material.stock_quantity < requiredQuantity) {
                    throw new Error(`Stok bahan baku "${material.name}" tidak cukup untuk membuat ${product.name}. Butuh ${requiredQuantity} ${material.unit}, tersedia ${material.stock_quantity} ${material.unit}.`);
                }
                if (!validateOnly) {
                    await connection.execute('UPDATE raw_materials SET stock_quantity = stock_quantity - ? WHERE id = ?', [requiredQuantity * factor, recipeItem.raw_material_id]);
                }
            }
        }
    }
}