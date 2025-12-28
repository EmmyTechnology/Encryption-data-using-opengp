import crypto from 'crypto'


const bufferKey = Buffer.from(process.env.ENCRYPTION_KEY as string, 'hex')
const bufferIv = Buffer.from(process.env.INITIALIZATION_VECTOR as string, 'hex')

export const decryptKey = (encryptedData: string): string => {
  const decipher = crypto.createDecipheriv('aes-256-cbc', bufferKey, bufferIv)
  let decrypted = decipher.update(encryptedData, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  return decrypted
}

export const encryptKey = (plainKey: string): string => {
  const cipher = crypto.createCipheriv('aes-256-cbc', bufferKey, bufferIv)
  let encryptedKey = cipher.update(plainKey, 'utf8', 'hex')
  encryptedKey += cipher.final('hex')
  return encryptedKey
}
