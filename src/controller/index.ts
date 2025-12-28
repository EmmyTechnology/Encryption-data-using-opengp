import { type Request, type Response } from 'express'
import { dbOpengp } from '../config/db'
import * as openpgp from 'openpgp'
import crypto from 'crypto'
import { encryptKey } from '../utils'

async function generateKeyPair() {
  const passphrase = crypto.randomBytes(32).toString('hex')
  const { privateKey, publicKey, revocationCertificate } = await openpgp.generateKey({
    type: 'rsa',
    rsaBits: 4096,
    userIDs: [{ name: 'API Server', email: 'no-reply@dummyemail.com' }], 
    passphrase,
    format: 'armored'
  })

  return { publicKey, privateKey, passphrase, revocationCertificate }
}

export const updateBusinessKey = async (req: Request, res: Response): Promise<void> => {
  const {Id,  businessName }= req.body
  

  if (typeof Id !== 'number') {
    res.status(400).json({ message: 'Invalid business ID' })
    return
  }

  try {
  
    const [rows]: any = await dbOpengp.execute(
      `SELECT id FROM business_integrator_key WHERE business_id = ? LIMIT 1`,
      [Id]
    )

   
    const keyPair = await generateKeyPair()
    const encryptedPrivateKey = encryptKey(keyPair.privateKey)

    if (rows.length === 0) {
    
      await dbOpengp.execute(
        `INSERT INTO integrator_key
        (id, name, public_key, private_key, passphrase)
        VALUES (?, ?, ?, ?, ?)`,
        [
          Id,
          businessName,
          keyPair.publicKey,
          encryptedPrivateKey,
          keyPair.passphrase
        ]
      )
    } else {
   
        await dbOpengp.execute(
      `UPDATE integrator_key
      SET public_key = ?, private_key = ?, passphrase = ?, updated_at = NOW()
      WHERE id = ?`,
      [
        keyPair.publicKey,
        encryptedPrivateKey,
        keyPair.passphrase,
        Id
      ]
    )

    }

    res.status(200).json({
      message: 'Business key updated successfully!',
      publicKey: keyPair.publicKey,
      encryptedPrivateKey,
      passphrase: keyPair.passphrase,
      revocationCertificate: keyPair.revocationCertificate
    })
  } catch (error: any) {
    console.error(error)
    res.status(500).json({ success: false, message: 'Error updating business key!' })
  }
}
