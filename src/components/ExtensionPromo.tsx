import { FiDownload, FiShield, FiSidebar, FiTool } from 'react-icons/fi'
import { SiGooglechrome } from 'react-icons/si'
import sidePanelShot from '../assets/side-panel.webp'
import { chromeExtensionHref, chromeWebStoreUrl } from '../config/extension'

const benefits = [
  { icon: FiSidebar, text: 'Opens from the toolbar in Chrome’s side panel.' },
  { icon: FiTool, text: 'Same image, PDF, and data tools as this site.' },
  { icon: FiShield, text: 'Files never leave your device.' },
]

export function ExtensionPromo() {
  const storeReady = Boolean(chromeWebStoreUrl)

  return (
    <section
      id="chrome-extension"
      aria-labelledby="chrome-extension-heading"
      className="scroll-mt-24 rounded-box border border-base-300 bg-base-100 p-5 shadow-sm sm:p-6"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,1.05fr)]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-base-300 bg-base-200 px-3 py-1 text-sm font-semibold text-base-content">
            <SiGooglechrome aria-hidden="true" className="size-4 text-primary" />
            Chrome extension
          </p>
          <h2 id="chrome-extension-heading" className="mt-3 font-display text-3xl tracking-tight text-balance sm:text-4xl">
            Convert without leaving your tab
          </h2>
          <p className="mt-2 max-w-xl text-base leading-7 text-base-content/80">
            Open the same converter from the Chrome toolbar and keep working on the page.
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
          <a className="btn btn-primary mt-5" href={chromeExtensionHref()} target="_blank" rel="noreferrer noopener">
            <FiDownload aria-hidden="true" />
            {storeReady ? 'Add to Chrome' : 'Download for Chrome'}
          </a>
          {storeReady ? null : (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-sm text-base-content/70">Chrome Web Store listing coming soon.</p>
              <details className="rounded-box border border-base-300 bg-base-200/70 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  How to install
                </summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-base-content/80">
                  <li>Download the zip from the latest GitHub Release.</li>
                  <li>Unzip it.</li>
                  <li>Open chrome://extensions.</li>
                  <li>Turn on Developer mode.</li>
                  <li>Click Load unpacked and choose the unzipped folder.</li>
                </ol>
              </details>
            </div>
          )}
          <p className="mt-3 text-sm text-base-content/70">Also works in Chromium browsers such as Edge and Brave.</p>
        </div>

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
            className="h-auto w-full"
          />
        </figure>
      </div>
    </section>
  )
}
