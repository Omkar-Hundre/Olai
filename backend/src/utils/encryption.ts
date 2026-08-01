import crypto from 'crypto';

/**
 * Encryption utility for securely storing sensitive data like API keys
 * Uses AES-256-GCM encryption
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const ITERATIONS = 100000;

export class EncryptionUtils {
  private static masterKey: string;

  /**
   * Initialize encryption with master key from environment
   */
  static initialize(masterKey?: string) {
    this.masterKey = masterKey || process.env.ENCRYPTION_KEY || this.generateMasterKey();
  }

  /**
   * Generate a secure master key
   */
  static generateMasterKey(): string {
    return crypto.randomBytes(KEY_LENGTH).toString('hex');
  }

  /**
   * Derive encryption key from master key using PBKDF2
   */
  private static deriveKey(salt: Buffer): Buffer {
    if (!this.masterKey) {
      this.initialize();
    }
    return crypto.pbkdf2Sync(this.masterKey, salt, ITERATIONS, KEY_LENGTH, 'sha512');
  }

  /**
   * Encrypt sensitive data
   * @param plaintext - The data to encrypt
   * @returns Encrypted data in format: salt:iv:tag:ciphertext (all hex encoded)
   */
  static encrypt(plaintext: string): string {
    try {
      // Generate random salt and IV
      const salt = crypto.randomBytes(SALT_LENGTH);
      const iv = crypto.randomBytes(IV_LENGTH);

      // Derive key from master key and salt
      const key = this.deriveKey(salt);

      // Create cipher
      const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

      // Encrypt data
      let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
      ciphertext += cipher.final('hex');

      // Get authentication tag
      const tag = cipher.getAuthTag();

      // Combine salt, iv, tag, and ciphertext
      return `${salt.toString('hex')}:${iv.toString('hex')}:${tag.toString('hex')}:${ciphertext}`;
    } catch (error) {
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt encrypted data
   * @param encryptedData - The encrypted data in format: salt:iv:tag:ciphertext
   * @returns Decrypted plaintext
   */
  static decrypt(encryptedData: string): string {
    try {
      // Split encrypted data into components
      const parts = encryptedData.split(':');
      if (parts.length !== 4) {
        throw new Error('Invalid encrypted data format');
      }

      const [saltHex, ivHex, tagHex, ciphertext] = parts;

      // Convert hex strings back to buffers
      const salt = Buffer.from(saltHex, 'hex');
      const iv = Buffer.from(ivHex, 'hex');
      const tag = Buffer.from(tagHex, 'hex');

      // Derive key from master key and salt
      const key = this.deriveKey(salt);

      // Create decipher
      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(tag);

      // Decrypt data
      let plaintext = decipher.update(ciphertext, 'hex', 'utf8');
      plaintext += decipher.final('utf8');

      return plaintext;
    } catch (error) {
      throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Hash data using SHA-256 (one-way, for verification)
   */
  static hash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate a secure random token
   */
  static generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Mask sensitive data for display (show only first and last few characters)
   */
  static mask(data: string, visibleChars: number = 4): string {
    if (data.length <= visibleChars * 2) {
      return '*'.repeat(data.length);
    }
    const start = data.substring(0, visibleChars);
    const end = data.substring(data.length - visibleChars);
    const masked = '*'.repeat(Math.max(8, data.length - visibleChars * 2));
    return `${start}${masked}${end}`;
  }

  /**
   * Validate if data is properly encrypted
   */
  static isEncrypted(data: string): boolean {
    const parts = data.split(':');
    return parts.length === 4 && parts.every(part => /^[0-9a-f]+$/i.test(part));
  }
}

// Initialize encryption on module load
EncryptionUtils.initialize();

