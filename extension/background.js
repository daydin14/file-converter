const appUrl = chrome.runtime.getURL('extension.html')

chrome.action.onClicked.addListener(() => {
  void openConverter()
})

async function openConverter() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['TAB'],
    documentUrls: [appUrl],
  })
  const existing = contexts.find((context) => typeof context.tabId === 'number' && context.tabId >= 0)
  if (existing && typeof existing.tabId === 'number') {
    await chrome.tabs.update(existing.tabId, { active: true })
    if (typeof existing.windowId === 'number' && existing.windowId >= 0) {
      await chrome.windows.update(existing.windowId, { focused: true })
    }
    return
  }
  await chrome.tabs.create({ url: appUrl })
}
