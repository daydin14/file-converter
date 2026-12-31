import { FiDownload, FiGithub, FiShield, FiSidebar, FiTool } from 'react-icons/fi'
import { SiGooglechrome } from 'react-icons/si'
import sidePanelShot from '../assets/side-panel.webp'
import {
  chromeExtensionHref,
  chromeExtensionReleasesUrl,
  chromeExtensionUserCount,
  chromeWebStoreUrl,
} from '../config/extension'

const installSteps = [
  { title: 'Download', text: 'Get file-converter-extension-<version>.zip from the latest GitHub Release.' },
  { title: 'Unzip', text: 'Extract the downloaded zip file.' },
  { title: 'Open extensions', text: 'Go to chrome://extensions.' },
  { title: 'Developer mode', text: 'Turn on Developer mode.' },
  { title: 'Load unpacked', text: 'Choose the unzipped folder.' },
]

const benefits = [
  { icon: FiSidebar, text: 'Opens from the toolbar in Chrome’s side panel.' },
  { icon: FiTool, text: 'Same image, PDF, and data tools as this site. HEIC and HEIF photos can be opened, then saved as another image format.' },
  { icon: FiShield, text: 'Files never leave your device.' },
]

export function ExtensionPromo() {
  const storeReady = Boolean(chromeWebStoreUrl)
  const userCount = typeof chromeExtensionUserCount === 'number' && chromeExtensionUserCount > 0 ? chromeExtensionUserCount : null

  return (
    <section
      id="chrome-extension"
      aria-labelledby="chrome-extension-heading"
      className="hero scroll-mt-24 rounded-box border border-base-300 bg-base-100 shadow-sm"
    >
      <div className="flex w-full flex-col gap-6 p-5 sm:p-6">
        <div className="hero-content w-full flex-col items-center gap-6 p-0 lg:flex-row-reverse lg:items-start">
          <div className="aura aura-google promo-shot h-fit w-fit max-w-full self-center lg:max-w-xl lg:self-start">
            <figure className="overflow-hidden rounded-box border border-base-300 bg-base-200 shadow-sm">
              <div className="flex items-center gap-1.5 border-b border-base-300 bg-base-100 px-3 py-2" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-base-300" />
                <span className="size-2.5 rounded-full bg-base-300" />
                <span className="size-2.5 rounded-full bg-base-300" />
                <span className="ml-2 truncate text-xs text-base-content/60">Chrome side panel</span>
              </div>
              <img
                src={sidePanelShot}
                alt="The converter open in Chrome’s side panel beside the website"
                width={960}
                height={600}
                className="block h-auto w-full"
              />
            </figure>
          </div>

          <div className="w-full lg:max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-2 rounded-full border border-base-300 bg-base-200 px-3 py-1 text-sm font-semibold text-base-content">
                <SiGooglechrome aria-hidden="true" className="size-4 text-primary" />
                Chrome extension
              </p>
              {userCount ? (
                <span className="badge badge-outline">{userCount.toLocaleString()} users</span>
              ) : (
                <span className="badge badge-secondary badge-outline">{storeReady ? 'New' : 'Coming soon'}</span>
              )}
            </div>
            <h2 id="chrome-extension-heading" className="mt-3 font-display text-3xl tracking-tight text-balance sm:text-4xl">
              Convert without leaving your tab
            </h2>
            <p className="mt-2 max-w-xl text-base leading-7 text-base-content/80">
              Open the same converter from the Chrome toolbar and keep working on the page. Drop images, including HEIC and HEIF, PDFs, or spreadsheets.
            </p>
            <ul className="mt-4 flex flex-col gap-2">
              {benefits.map((benefit) => {
                const Icon = benefit.icon
                return (
                  <li key={benefit.text} className="flex items-start gap-2 text-sm leading-6 text-base-content/85">
                    <Icon aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
                    {benefit.text}
                  </li>
                )
              })}
            </ul>
            <div className="aura aura-glow aura-sm mt-5 text-primary">
              <a className="btn btn-primary" href={chromeExtensionHref()} target="_blank" rel="noreferrer noopener">
                <FiDownload aria-hidden="true" />
                {storeReady ? 'Add to Chrome' : 'Download for Chrome'}
              </a>
            </div>
            {storeReady ? null : <p className="mt-3 text-sm text-base-content/70">Chrome Web Store listing coming soon.</p>}
            <p className="mt-3 text-sm text-base-content/70">Also works in Chromium browsers such as Edge and Brave.</p>
          </div>
        </div>

        <details className="collapse collapse-arrow w-full border border-base-300 bg-base-200/70">
          <summary className="collapse-title min-h-0 py-3 text-sm font-medium">
            {storeReady ? 'Advanced: install manually with Load unpacked' : 'How to install'}
          </summary>
            <div className="collapse-content">
              <a
                className="btn btn-outline btn-sm mt-2"
                href={chromeExtensionReleasesUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FiGithub aria-hidden="true" />
                Download from GitHub
              </a>
              <ol className="steps steps-vertical w-full pt-2 lg:steps-horizontal">
                {installSteps.map((step) => (
                  <li key={step.title} className="step step-primary">
                    <span className="flex flex-col items-start gap-0.5 text-left lg:items-center lg:text-center">
                      <span className="font-medium">{step.title}</span>
                      <span className="text-xs leading-5 text-base-content/70">{step.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </details>
      </div>
    </section>
  )
}
