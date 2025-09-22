/**
 * Operações de hash SHA-256 para Safe Chat Cripto (Frontend)
 */

// --- Hash SHA-256 ---
export const sha256Hash = async (data: string): Promise<ArrayBuffer> => {
  const encoder = new TextEncoder();
  const dataBytes = encoder.encode(data);
  return window.crypto.subtle.digest('SHA-256', dataBytes);
};

export const sha256HashHex = async (data: string): Promise<string> => {
  const hashBuffer = await sha256Hash(data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};