import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;

const MASTER_KEY = process.env.ENCRYPTION_KEY || '';

if (!process.env.ENCRYPTION_KEY) {
    console.warn("Warning: ENCRYPTION_KEY is not set. Using default (unsafe) key.");
}

export function encrypt(text: string | number): string {
    const salt = crypto.randomBytes(SALT_LENGTH);
    const key = crypto.scryptSync(MASTER_KEY, salt, KEY_LENGTH);
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    const encryptedUpdate = cipher.update(String(text), 'utf8');
    const encryptedFinal = cipher.final();
    const encrypted = Buffer.concat([encryptedUpdate, encryptedFinal]);

    const tag = cipher.getAuthTag();
    return Buffer.concat([salt, iv, tag, encrypted]).toString('hex');
}

export function decrypt(encryptedText: string): string {
    if (!encryptedText) return '';

    const data = Buffer.from(String(encryptedText), 'hex');

    if (data.length < SALT_LENGTH + IV_LENGTH + TAG_LENGTH) {
        throw new Error("Invalid encrypted text length");
    }

    const salt = data.subarray(0, SALT_LENGTH);
    const iv = data.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const tag = data.subarray(SALT_LENGTH + IV_LENGTH, SALT_LENGTH + IV_LENGTH + TAG_LENGTH);
    const encrypted = data.subarray(SALT_LENGTH + IV_LENGTH + TAG_LENGTH);

    const key = crypto.scryptSync(MASTER_KEY, salt, KEY_LENGTH);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    const decryptedUpdate = decipher.update(encrypted);
    const decryptedFinal = decipher.final();
    return Buffer.concat([decryptedUpdate, decryptedFinal]).toString('utf8');
}