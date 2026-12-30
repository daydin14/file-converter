/**
 * Chrome Web Store listing URL.
 * Leave this empty until the listing is published. The website then points
 * people at the GitHub Releases page, where tagged builds attach the zip.
 * After publishing, set this to the store URL, for example:
 * https://chromewebstore.google.com/detail/<extension-id>
 */
export const chromeWebStoreUrl = ''

/**
 * Real Chrome Web Store user count. Leave null until a real number is known.
 * The website hides the count while this is unset, and never shows a placeholder.
 */
export const chromeExtensionUserCount: number | null = null

export const chromeExtensionReleasesUrl = 'https://github.com/daydin14/file-converter/releases/latest'

export function chromeExtensionHref(): string {
  return chromeWebStoreUrl || chromeExtensionReleasesUrl
}
