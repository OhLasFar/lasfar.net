'use strict'

// A verified starting point for offline starts. The serving path never waits on GitHub.
const projects = {
  pixtray: { name: 'PixTray', repo: 'pixtray', art: 'gate', version: '0.2.2' },
  zonelock: { name: 'ZoneLock', repo: 'ZoneLock', art: 'drive', version: '1.0.10' }
}
function fileNames(slug, version) {
  const stem = 'zonelock-' + version
  return slug === 'pixtray' ? {
    setup: 'pixtray-setup-v' + version + '.exe',
    zip: 'pixtray-v' + version + '-windows-x64.zip',
    extra: 'pixtray-v' + version + '-linux-x64.tar.gz'
  } : {
    setup: stem + '-setup.exe',
    zip: stem + '-win-x64.zip',
    extra: stem + '-win-x64.msi'
  }
}

function release(slug, data) {
  const project = projects[slug]
  if (data && (data.draft || data.prerelease || !/^v\d+\.\d+\.\d+$/.test(data.tag_name))) return null
  const version = data ? data.tag_name.slice(1) : project.version
  const files = fileNames(slug, version)
  const repo = 'https://github.com/OhLasFar/' + project.repo
  const notes = repo + '/releases/tag/v' + version
  const assets = new Map(data?.assets.map(asset => [asset.name, asset.size]))
  const link = name => !data || assets.has(name) ? repo + '/releases/download/v' + version + '/' + name : notes
  if (data && !assets.has(files.setup)) return null
  return {repo, notes, version, setup:link(files.setup), zip:link(files.zip), extra:link(files.extra),
    sums: link('SHA256SUMS.txt'), bytes: assets.get(files.setup)}
}

module.exports = { projects, release }
