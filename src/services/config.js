import { API_BASE_URL, SIMULATED_ERRORS } from '../lib/constants'
import { getSession } from './auth'

const ERROR_FLAGS_BY_LABEL = {
  'Fondos insuficientes': 'INSUFFICIENT_FUNDS',
  'Banco rechaza operación': 'BANK_REJECTED',
  'Monto límite superado': 'LIMIT_EXCEEDED',
  Timeout: 'TIMEOUT',
  'API caída': 'API_DOWN',
  'Error de red': 'NETWORK_ERROR',
  'Error 403': 'ERROR_403',
}

function mapConfiguration(configuration) {
  return {
    maxAmount: String(configuration.max_amount),
    dailyLimit: String(configuration.daily_limit),
    blockedUsers: configuration.blocked_users.map(String),
    errors: SIMULATED_ERRORS.filter((label) => configuration.errors[ERROR_FLAGS_BY_LABEL[label]]),
  }
}

async function request(productId, options = {}) {
  const session = getSession()
  if (!session) throw new Error('La sesión expiró. Inicia sesión nuevamente.')

  const response = await fetch(`${API_BASE_URL}/api/v1/configurations/${productId}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `${session.tokenType} ${session.token}`,
      ...options.headers,
    },
  })
  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const error = new Error(payload?.message || 'No se pudo completar la operación')
    error.code = payload?.code
    throw error
  }
  if (payload === null) throw new Error('El backend devolvió una respuesta inválida')

  return payload
}

export async function getConfig(productId) {
  try {
    return mapConfiguration(await request(productId))
  } catch (error) {
    if (error.code === 'CONFIGURATION_NOT_FOUND') {
      return { maxAmount: '', dailyLimit: '', blockedUsers: [], errors: [] }
    }
    throw error
  }
}

export async function saveConfig(productId, config) {
  const errors = Object.fromEntries(
    SIMULATED_ERRORS.map((label) => [ERROR_FLAGS_BY_LABEL[label], config.errors.includes(label)]),
  )

  const saved = await request(productId, {
    method: 'PUT',
    body: JSON.stringify({
      max_amount: Number(config.maxAmount),
      daily_limit: Number(config.dailyLimit),
      blocked_users: config.blockedUsers.map(String),
      errors,
    }),
  })

  return mapConfiguration(saved)
}
