import mysql from 'mysql2'
import type { PoolOptions } from 'mysql2'
import {
  type Pool as PromisePool,
  type PoolConnection as PromisePoolConnection
} from 'mysql2/promise'

interface RetryPoolOptions extends PoolOptions {
  maxRetries?: number
  retryDelay?: number
}

const DEFAULT_RETRY_OPTIONS = {
  maxRetries: 3,
  retryDelay: 2000
}

const createRetryPool = (options: RetryPoolOptions): PromisePool => {
  const { maxRetries, retryDelay, ...poolOptions } = {
    ...DEFAULT_RETRY_OPTIONS,
    ...options
  }

  const pool = mysql.createPool(poolOptions)

  const promisePool = pool.promise()

  const originalQuery = promisePool.query.bind(promisePool)
  const originalExecute = promisePool.execute.bind(promisePool)

  const withRetry = async <T>(
    fn: (...args: any[]) => Promise<T>,
    ...args: any[]
  ): Promise<T> => {
    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn(...args)
      } catch (error: unknown) {
        lastError = error as Error

        if (isConnectionError(error as Error)) {
          console.warn(
            `Database connection error (attempt ${attempt}/${maxRetries}):`,
            (error as Error).message
          )
          if (attempt < maxRetries) {
            await new Promise((resolve) =>
              setTimeout(resolve, retryDelay * attempt)
            )
            continue
          }
        }

        throw error
      }
    }

    throw new Error(
      lastError?.message ?? 'Database operation failed after retries'
    )
  }

  promisePool.query = async (...args: any[]) =>
    await withRetry(originalQuery, ...args)
  promisePool.execute = async (...args: any[]) =>
    await withRetry(originalExecute, ...args)

  promisePool.getConnection = async (): Promise<PromisePoolConnection> => {
    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const conn = await pool.promise().getConnection()

        const originalConnQuery = conn.query.bind(conn)
        const originalConnExecute = conn.execute.bind(conn)

        conn.query = async (...args: any[]) =>
          await withRetry(originalConnQuery, ...args)
        conn.execute = async (...args: any[]) =>
          await withRetry(originalConnExecute, ...args)

        return conn
      } catch (error: unknown) {
        lastError = error as Error

        if (isConnectionError(error as Error)) {
          console.warn(
            `Connection acquisition failed (attempt ${attempt}/${maxRetries}):`,
            (error as Error).message
          )
          if (attempt < maxRetries) {
            await new Promise((resolve) =>
              setTimeout(resolve, retryDelay * attempt)
            )
            continue
          }
        }

        throw error
      }
    }

    throw new Error(
      lastError?.message ?? 'Failed to get database connection after retries'
    )
  }

  return promisePool
}

const isConnectionError = (error: Error): boolean => {
  const connectionErrors = [
    'PROTOCOL_CONNECTION_LOST',
    'ECONNRESET',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'EHOSTUNREACH',
    'ENOTFOUND',
    'ER_ACCESS_DENIED_ERROR',
    'ER_BAD_DB_ERROR',
    'ER_CON_COUNT_ERROR',
    'ER_CONNECTION_ERROR',
    'ER_SERVER_SHUTDOWN',
    'ER_ABORTING_CONNECTION'
  ]

  return connectionErrors.some(
    (errCode) =>
      error.message.includes(errCode) || (error as any).code === errCode
  )
}

const connectionOptions: RetryPoolOptions = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  port: 3306,
  maxRetries: 5,
  retryDelay: 1000
}





const dbOpengp = createRetryPool(connectionOptions)


export { dbOpengp}
