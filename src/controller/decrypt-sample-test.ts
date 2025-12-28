import { Request, Response } from "express"

export const decryptSample = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.decryptedBody) {
      res.status(400).json({
        success: false,
        message: "Decrypted data not available. Make sure ValidateData middleware is applied."
      })
      return
    }

    res.status(200).json({
      success: true,
      message: "Decrypted successfully via middleware",
      decryptedData: req.decryptedBody
    })
  } catch (error: any) {
    console.error("Decryption error:", error)
    res.status(500).json({
      success: false,
      message: "Decryption failed",
      error: error.message || "Unknown error"
    })
  }
}
