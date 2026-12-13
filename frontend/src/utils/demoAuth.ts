// Browser-only demonstration. Server authentication with secure cookies is still required in production.
export function validateRegistration(name: string, email: string, password: string): string | null {
  if(!name.trim()) return 'Enter your name.';
  if(email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email.';
  if(password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) return 'Use at least 8 characters, including a letter and a number.';
  return null;
}
export async function demoPasswordHash(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256'}, key, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2,'0')).join('');
}
