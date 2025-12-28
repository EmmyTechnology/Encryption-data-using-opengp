import { Request, Response } from "express";
import { dbOpengp } from "../config/db";
import * as openpgp from 'openpgp'
import { encryptData } from "..//utils/encryption";

export const encryptSample = async (req: Request, res: Response): Promise<void> => {
  try {
    const { business_id, businessName, email, amount } = req.body;

    if (!business_id || !businessName || !email || !amount) {
      res.status(400).json({
        success: false,
        message: "business_id, businessName, email, and amount are required"
      });
      return;
    }

    const [rows]: any = await dbOpengp.execute(
      "SELECT public_key FROM integrator_key WHERE business_id = ? LIMIT 1",
      [business_id]
    );

    if (!rows.length) {
      res.status(404).json({
        success: false,
        message: "Public key not found for this business_id"
      });
      return;
    }

    const publicKeyArmored = rows[0].public_key;

    
    const publicKey = await openpgp.readKey({ armoredKey: publicKeyArmored });

 
    const samplePayload = {
      businessName,
      email,
      amount
    };

    
    const encryptedMessage = await openpgp.encrypt({
      message: await openpgp.createMessage({ text: JSON.stringify(samplePayload) }),
      encryptionKeys: publicKey
    });


    res.status(200).json({
      success: true,
      message: "Sample data encrypted successfully",
      encryptedData: encryptedMessage,
    });

  } catch (error: any) {
    console.error("Encryption error:", error);
    res.status(500).json({
      success: false,
      message: "Encryption failed",
      error: error.message || "Unknown error"
    });
  }
};
