/**
 * Chrome Web Store listing URL.
 * Leave this empty before the listing is published. The website then points
 * people at the GitHub Releases page, where tagged builds attach the zip.
 */
export const chromeWebStoreUrl = 'https://chromewebstore.google.com/detail/daves-file-converter/knijbfibcfjekbocgemcdddilpjhmfgl'

/**
 * Real Chrome Web Store user count. Leave null until a real number is known.
 * The website hides the count while this is unset, and never shows a placeholder.
 */
export const chromeExtensionUserCount: number | null = null

export const chromeExtensionReleasesUrl = 'https://github.com/daydin14/file-converter/releases/latest'

export function chromeExtensionHref(): string {
  return chromeWebStoreUrl || chromeExtensionReleasesUrl
}
