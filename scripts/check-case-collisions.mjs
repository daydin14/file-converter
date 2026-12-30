import { execFileSync } from 'node:child_process'

const root = 'src'
const files = execFileSync('git', ['ls-files', '-z', '--', root], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)

function collisionKey(file) {
  return file
    .split('/')
    .map((part) => {
      const dot = part.lastIndexOf('.')
      const stem = dot > 0 ? part.slice(0, dot) : part
      return stem.toLowerCase()
    })
    .join('/')
}

const seen = new Map()
const collisions = []

for (const file of files) {
  const key = collisionKey(file)
  const previous = seen.get(key)
  if (previous && previous !== file) collisions.push([previous, file])
  else seen.set(key, file)
}

if (collisions.length > 0) {
  console.error(`Case-only filename collisions under ${root}:`)
  for (const [left, right] of collisions) console.error(`  ${left}\n  ${right}`)
  process.exit(1)
}

console.log(`No case-only filename collisions under ${root}.`)
