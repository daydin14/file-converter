import {
  customIconColorsStorageKey,
  parseCustomIconColors,
  type CustomIconColors,
} from '../lib/customIconColors'
import { renderCustomIcon } from '../lib/customIconRender'
import {
  parseToolbarIcon,
  toolbarIconPaths,
  toolbarIconStorageKey,
  type ToolbarIconChoice,
} from '../lib/toolbarIcon'

export type ToolbarIconState = {
  choice: ToolbarIconChoice
  colors: CustomIconColors
}

export async function readToolbarIcon(): Promise<ToolbarIconChoice> {
  return (await readToolbarIconState()).choice
}

export async function readToolbarIconState(): Promise<ToolbarIconState> {
  const stored = await chrome.storage.local.get([toolbarIconStorageKey, customIconColorsStorageKey])
  return {
    choice: parseToolbarIcon(stored[toolbarIconStorageKey]),
    colors: parseCustomIconColors(stored[customIconColorsStorageKey]),
  }
}

async function applyChoice(choice: ToolbarIconChoice, colors: CustomIconColors): Promise<void> {
  if (choice === 'custom') {
    await chrome.action.setIcon({ imageData: await renderCustomIcon(colors) })
    return
  }
  await chrome.action.setIcon({ path: toolbarIconPaths(choice) })
}

export async function saveToolbarIcon(choice: ToolbarIconChoice): Promise<void> {
  await chrome.storage.local.set({ [toolbarIconStorageKey]: choice })
  const stored = await chrome.storage.local.get(customIconColorsStorageKey)
  await applyChoice(choice, parseCustomIconColors(stored[customIconColorsStorageKey]))
}

export async function saveCustomToolbarIcon(colors: CustomIconColors): Promise<void> {
  await chrome.storage.local.set({
    [toolbarIconStorageKey]: 'custom',
    [customIconColorsStorageKey]: colors,
  })
  await applyChoice('custom', colors)
}
