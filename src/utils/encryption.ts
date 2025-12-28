import * as openpgp from 'openpgp'

export async function encryptData(
  data: string,
  publicKeyArmored: string
): Promise<string> {
  const publicKey = await openpgp.readKey({ armoredKey: publicKeyArmored })

  const encrypted = await openpgp.encrypt({
    message: await openpgp.createMessage({ text: data }),
    encryptionKeys: publicKey
  })

  return encrypted as string
}

export async function decryptData(
  encryptedData: string,
  privateKeyArmored: string,
  passphrase?: string
): Promise<string> {
  const privateKey = await openpgp.decryptKey({
    privateKey: await openpgp.readPrivateKey({ armoredKey: privateKeyArmored }),
    passphrase: passphrase || undefined
  })

  const message = await openpgp.readMessage({
    armoredMessage: encryptedData
  })

  const { data: decrypted } = await openpgp.decrypt({
    message,
    decryptionKeys: privateKey
  })

  return decrypted as string
}
