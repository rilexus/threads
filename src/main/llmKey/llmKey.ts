import { safeStorage } from 'electron'
import type { LlmKeyState } from '../../shared/ipc'
import { getSetting, setSetting } from '../db'

const SETTING_KEY = 'llmApiKey'

// The decrypted key, so each request doesn't ask the keychain again. Null
// when no key is saved. Undefined until the first read.
let cachedKey: string | null | undefined

/** Encrypts the key with the system keychain and saves it. */
async function saveEncrypted(key: string): Promise<void> {
  const encrypted = await safeStorage.encryptStringAsync(key)
  setSetting(SETTING_KEY, encrypted.toString('base64'))
}

/**
 * Returns the saved LLM API key, or undefined when none is saved or it can't
 * be decrypted. Must be called after the app is ready.
 */
export async function getLlmKey(): Promise<string | undefined> {
  if (cachedKey !== undefined) return cachedKey ?? undefined
  const stored = getSetting(SETTING_KEY)
  if (!stored) {
    cachedKey = null
    return undefined
  }
  try {
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(
      Buffer.from(stored, 'base64')
    )
    // The keychain rotated its key, so save the key encrypted with the new one.
    if (shouldReEncrypt && result) await saveEncrypted(result)
    cachedKey = result || null
  } catch {
    // Don't cache a failure, so a keychain that becomes available later works.
    return undefined
  }
  return cachedKey ?? undefined
}

/** Reports whether a key is saved. The key itself never leaves main. */
export async function getLlmKeyState(): Promise<LlmKeyState> {
  return { saved: (await getLlmKey()) !== undefined }
}

/**
 * Saves the LLM API key, encrypted with the system keychain. Pass null to
 * remove it.
 *
 * @throws When the system can't encrypt the key.
 */
export async function setLlmKey(key: string | null): Promise<LlmKeyState> {
  if (key === null) {
    setSetting(SETTING_KEY, null)
    cachedKey = null
  } else {
    if (!(await safeStorage.isAsyncEncryptionAvailable())) {
      throw new Error('Encryption is not available on this system')
    }
    await saveEncrypted(key)
    cachedKey = key
  }
  return { saved: cachedKey !== null }
}
