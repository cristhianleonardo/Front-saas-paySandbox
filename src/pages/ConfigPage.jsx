import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AppShell from '../layouts/AppShell'
import { SIMULATED_ERRORS } from '../lib/constants'
import { getConfig, saveConfig } from '../services/config'
import { getProductsFromApi } from '../services/products'
import { getUsersFromApi } from '../services/users'

function emptyForm() {
  return {
    maxAmount: '',
    dailyLimit: '',
    blockedUsers: [],
    errors: [],
  }
}

export default function ConfigPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [tabs, setTabs] = useState([])
  const [users, setUsers] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [loadedProductId, setLoadedProductId] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const [usersError, setUsersError] = useState('')
  const [configLoadError, setConfigLoadError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [successProductId, setSuccessProductId] = useState(null)

  const selectedProduct = tabs.find((tab) => tab.key === params.get('producto')) || tabs[0]
  const productId = selectedProduct?.id
  const configLoaded = productId !== undefined && loadedProductId === productId
  const configLoading = productId !== undefined
    && !configLoaded
    && configLoadError?.productId !== productId
  const error = productId !== undefined && configLoadError?.productId === productId
    ? configLoadError.message
    : productId !== undefined && saveError?.productId === productId
      ? saveError.message
      : ''
  const success = productId !== undefined && successProductId === productId

  useEffect(() => {
    let cancelled = false

    getProductsFromApi()
      .then((products) => {
        if (!cancelled) {
          setTabs(products.map((item) => ({
            id: item.id,
            key: item.key || String(item.id),
            label: item.name,
          })))
        }
      })
      .catch((loadError) => {
        if (!cancelled) setCatalogError(loadError.message)
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false)
      })

    if (user?.role === 'admin') {
      getUsersFromApi()
        .then((list) => {
          if (!cancelled) setUsers(list.filter((item) => item.active))
        })
        .catch((loadError) => {
          if (!cancelled) setUsersError(loadError.message)
        })
    }

    return () => { cancelled = true }
  }, [user?.role])

  useEffect(() => {
    if (productId === undefined) return undefined

    let cancelled = false

    getConfig(productId)
      .then((configuration) => {
        if (!cancelled) {
          setForm(configuration)
          setLoadedProductId(productId)
          setConfigLoadError((current) => current?.productId === productId ? null : current)
          setSaveError((current) => current?.productId === productId ? null : current)
          setSuccessProductId((current) => current === productId ? null : current)
        }
      })
      .catch((loadError) => {
        if (!cancelled) setConfigLoadError({ productId, message: loadError.message })
      })

    return () => { cancelled = true }
  }, [productId])

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  function validate() {
    if (!Number.isSafeInteger(Number(form.maxAmount)) || Number(form.maxAmount) <= 0) {
      return 'El monto máximo debe ser un entero mayor que cero'
    }
    if (!Number.isSafeInteger(Number(form.dailyLimit)) || Number(form.dailyLimit) <= 0) {
      return 'El límite diario debe ser un entero mayor que cero'
    }
    return ''
  }

  async function submit(event) {
    event.preventDefault()
    setSuccessProductId(null)
    setSaveError(null)
    const validation = validate()
    if (validation) {
      setSaveError({ productId, message: validation })
      return
    }

    try {
      const saved = await saveConfig(productId, form)
      setForm(saved)
      setSuccessProductId(productId)
      setTimeout(() => setSuccessProductId(null), 3500)
    } catch (saveError) {
      setSaveError({ productId, message: saveError.message })
    }
  }

  const availableUsers = users.map((user) => ({ ...user, id: String(user.id) }))
  const availableUserIds = new Set(availableUsers.map((user) => user.id))
  const unavailableBlockedUsers = form.blockedUsers
    .filter((userId) => !availableUserIds.has(userId))
    .map((id) => ({ id, name: `Usuario ${id}`, email: 'no disponible' }))

  return (
    <AppShell>
      <div className="config-page">
        <div className="page-heading">
          <div>
            <h1>Configuración</h1>
          </div>
        </div>
        {catalogError && <div className="alert">{catalogError}</div>}
        {usersError && <div className="alert">{usersError}</div>}
        {catalogLoading && <div className="panel panel-body">Cargando productos...</div>}
        {!catalogLoading && !catalogError && !tabs.length && (
          <div className="panel panel-body">No hay productos activos disponibles para esta empresa.</div>
        )}
        {!catalogLoading && selectedProduct && (
          <>
            <div className="tabs">
              {tabs.map((item) => (
                <button
                  className={`tab ${selectedProduct.key === item.key ? 'active' : ''}`}
                  key={item.id}
                  onClick={() => setParams({ producto: item.key })}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <form className="panel panel-body" onSubmit={submit}>
              {success && <div className="success">Configuración actualizada correctamente</div>}
              {error && <div className="alert">{error}</div>}
              {configLoading && <div>Cargando configuración...</div>}
              {configLoaded && (
                <>
                  <section className="form-section">
                    <h3>{selectedProduct.label}</h3>
                    <div className="form-grid">
                      <Field
                        id="maxAmount"
                        label="Monto máximo por transacción"
                        value={form.maxAmount}
                        onChange={(value) => update('maxAmount', value)}
                      />
                      <Field
                        id="dailyLimit"
                        label="Límite diario"
                        value={form.dailyLimit}
                        onChange={(value) => update('dailyLimit', value)}
                      />
                    </div>
                  </section>
                  <section className="form-section">
                    <h3>Usuarios bloqueados</h3>
                    <div className="checkbox-grid">
                      {[...availableUsers, ...unavailableBlockedUsers].map((user) => (
                        <label className="check" key={user.id}>
                          <input
                            type="checkbox"
                            checked={form.blockedUsers.includes(user.id)}
                            onChange={(event) => update(
                              'blockedUsers',
                              event.target.checked
                                ? [...new Set([...form.blockedUsers, user.id])]
                                : form.blockedUsers.filter((id) => id !== user.id),
                            )}
                          />
                          {user.name}{user.email ? ` · ${user.email}` : ''}
                        </label>
                      ))}
                      {!availableUsers.length && !unavailableBlockedUsers.length && (
                        <span>No hay usuarios activos para bloquear.</span>
                      )}
                    </div>
                  </section>
                  <section className="form-section">
                    <h3>Errores simulados</h3>
                    <div className="checkbox-grid">
                      {SIMULATED_ERRORS.map((item) => (
                        <label className="check" key={item}>
                          <input
                            type="checkbox"
                            checked={form.errors.includes(item)}
                            onChange={(event) => update(
                              'errors',
                              event.target.checked
                                ? [...form.errors, item]
                                : form.errors.filter((errorItem) => errorItem !== item),
                            )}
                          />
                          {item}
                        </label>
                      ))}
                    </div>
                  </section>
                </>
              )}
              <div className="form-actions">
                <button className="button" type="submit" disabled={!configLoaded || configLoading}>
                  Guardar configuración
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  )
}

function Field({ id, label, value, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        min="1"
        step="1"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
      />
    </div>
  )
}
