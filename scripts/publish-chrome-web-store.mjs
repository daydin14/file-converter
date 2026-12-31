import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const scope = 'https://www.googleapis.com/auth/chromewebstore'
const tokenUrl = 'https://oauth2.googleapis.com/token'
const zipPath = process.env.CWS_ZIP
const publisherId = process.env.CWS_PUBLISHER_ID
const extensionId = process.env.CWS_EXTENSION_ID
const keyJson = process.env.CWS_SERVICE_ACCOUNT_KEY

if (!zipPath || !publisherId || !extensionId || !keyJson) {
  fail('Chrome Web Store publish is missing the zip path, publisher ID, extension ID, or service account key.')
}

class StoreError extends Error {
  constructor(status, message) {
    super(`Chrome Web Store request failed (${status}): ${message}`)
  }
}

const itemPath = `publishers/${publisherId}/items/${extensionId}`

try {
  const token = await accessToken(JSON.parse(keyJson))
  await uploadPackage(token)
  await submitForReview(token)
} catch (error) {
  if (isPendingReview(error)) {
    console.log(
      '::warning::Chrome Web Store submission is still pending review, so this version was not uploaded. The GitHub Release was published. Submit again after the current review finishes.',
    )
    process.exit(0)
  }
  fail(error instanceof Error ? error.message : String(error))
}

async function accessToken(credentials) {
  if (!credentials.client_email || !credentials.private_key) {
    fail('CWS_SERVICE_ACCOUNT_KEY is not a service account JSON key.')
  }

  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = base64url(
    JSON.stringify({
      iss: credentials.client_email,
      scope,
      aud: tokenUrl,
      iat: now,
      exp: now + 3600,
    }),
  )
  const signer = createSign('RSA-SHA256')
  signer.update(`${header}.${claim}`)
  const assertion = `${header}.${claim}.${signer.sign(credentials.private_key, 'base64url')}`

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const body = await readBody(response)
  if (!response.ok || !body.access_token) {
    fail(`Could not get a Chrome Web Store access token: ${describe(body)}`)
  }
  return body.access_token
}

async function uploadPackage(token) {
  const response = await fetch(`https://chromewebstore.googleapis.com/upload/v2/${itemPath}:upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/zip',
    },
    body: readFileSync(zipPath),
  })
  const body = await readBody(response)
  if (!response.ok) {
    throw new StoreError(response.status, describe(body))
  }

  const state = body.uploadState
  console.log(`Chrome Web Store upload state: ${state ?? 'unknown'}`)
  if (state === 'SUCCEEDED') return
  if (state === 'IN_PROGRESS' || state === 'UPLOAD_IN_PROGRESS') {
    await waitForUpload(token)
    return
  }
  fail(`Chrome Web Store upload did not succeed: ${describe(body)}`)
}

async function waitForUpload(token) {
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    await sleep(10_000)
    const status = await fetchStatus(token)
    const state = status.lastAsyncUploadState
    console.log(`Chrome Web Store upload poll ${attempt}: ${state ?? 'unknown'}`)
    if (state === 'SUCCEEDED') return
    if (state === 'FAILED' || state === 'NOT_FOUND') {
      fail(`Chrome Web Store upload failed with state ${state}.`)
    }
  }
  fail('Chrome Web Store upload stayed in progress for too long.')
}

async function submitForReview(token) {
  const response = await fetch(`https://chromewebstore.googleapis.com/v2/${itemPath}:publish`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })
  const body = await readBody(response)
  if (!response.ok) {
    throw new StoreError(response.status, describe(body))
  }
  console.log(`Chrome Web Store submission state: ${body.state ?? 'unknown'}`)
}

async function fetchStatus(token) {
  const response = await fetch(`https://chromewebstore.googleapis.com/v2/${itemPath}:fetchStatus`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const body = await readBody(response)
  if (!response.ok) {
    throw new StoreError(response.status, describe(body))
  }
  return body
}

async function readBody(response) {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

function describe(body) {
  if (body?.error?.message) return body.error.message
  if (body?.message) return body.message
  return JSON.stringify(body)
}

function isPendingReview(error) {
  const message = error instanceof Error ? error.message : String(error)
  return /in review|pending review|ITEM_PENDING_REVIEW/i.test(message)
}

function base64url(value) {
  return Buffer.from(value).toString('base64url')
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function fail(message) {
  console.error(message)
  process.exit(1)
}

