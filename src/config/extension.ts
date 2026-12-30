/**
 * Chrome Web Store listing URL.
 * Leave this empty until the listing is published. The website then points
 * people at the GitHub Releases page, where tagged builds attach the zip.
 * After publishing, set this to the store URL, for example:
 * https://chromewebstore.google.com/detail/<extension-id>
 */
export const chromeWebStoreUrl = ''

export const chromeExtensionReleasesUrl = 'https://github.com/daydin14/file-converter/releases'

export function chromeExtensionHref(): string {
  return chromeWebStoreUrl || chromeExtensionReleasesUrl
}

export function chromeExtensionLinkLabel(): string {
  return chromeWebStoreUrl ? 'Get the Chrome extension' : 'Chrome extension builds'
}
