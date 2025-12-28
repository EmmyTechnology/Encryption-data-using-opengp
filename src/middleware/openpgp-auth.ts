import { Request, Response, NextFunction } from 'express'
import { decryptData, encryptData } from '../utils/encryption'
import { decryptKey } from '../utils'
import { dbOpengp } from '../config/db'

declare global {
  namespace Express {
    interface Request {
      decryptedBody?: any
    }
  }
}

export function DecryptClientData() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const Id = req.body;

      if (!Id) {
        return res.status(400).json({ error: 'Missing business_id' })
      }

      const encryptedData =
        req.method === 'GET'
          ? req.query.encryptedData || req.query.data || req.query.payload
          : req.body.encryptedData

      if (!encryptedData || typeof encryptedData !== 'string') {
        return res.status(400).json({
          error: 'Missing encrypted data',
          message: 'Send encrypted PGP text in "encryptedData"'
        })
      }

      const [rows]: any = await dbOpengp.execute(
        `SELECT private_key, passphrase
         FROM integrator_key
         WHERE id = ? LIMIT 1`,
        [Id]
      )

      if (!rows || rows.length === 0) {
        return res.status(404).json({ error: 'Integrator Not Found' })
      }

      const { private_key, passphrase } = rows[0]
      const decryptedPGPKey = decryptKey(private_key)

      const decryptedText = await decryptData(
        encryptedData,
        decryptedPGPKey,
        passphrase || undefined
      )

      let parsed

      try {
        parsed = JSON.parse(decryptedText)
      } catch {
        return res.status(400).json({ error: 'Invalid decrypted JSON' })
      }

      req.body = parsed

      next()
    } catch (err) {
      console.error('Decryption error:', err)
      return res.status(500).json({ error: 'Decryption failed' })
    }
  }
}

export function EncryptResponse() {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json.bind(res)

    res.json = (data: any): Response => {
      if (req.headers['device_type'] === 'ios-promise') {
        return originalJson(data)
      }

      if (data && typeof data === 'object' && 'encryptedData' in data) {
        return originalJson(data)
      }

      const Id = req.body
      if (!Id) {
        return originalJson(data)
      }

      void (async () => {
        try {
          const [rows]: any = await dbOpengp.execute(
            `SELECT public_key FROM integrator_key WHERE id = ? LIMIT 1`,
            [Id]
          )

          if (!rows || !rows[0]?.public_key) {
            return originalJson(data)
          }

          const encrypted = await encryptData(
            JSON.stringify(data),
            rows[0].public_key
          )
          originalJson({ encryptedData: encrypted })
        } catch (err) {
          console.error('Encryption error:', err)
          originalJson({ error: 'Encryption failed' })
        }
      })()

      return res
    }

    next()
  }
}
