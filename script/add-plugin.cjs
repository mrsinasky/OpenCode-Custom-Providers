const { access, copyFile, readFile, writeFile } = require("node:fs/promises")
const { applyEdits, modify, parse, printParseErrorCode } = require("jsonc-parser")

const file = process.argv[2]
const path = require("node:path")
const entry = process.argv[3] ?? path.resolve(__dirname, "..")
const backup = process.argv.includes("--backup")

async function main() {
  if (!file) {
    console.error("usage: node add-plugin.cjs <config file> [plugin path] [--backup]")
    process.exitCode = 1
    return
  }

  const raw = await readFile(file, "utf8")
  const errors = []
  const value = parse(raw, errors, { allowTrailingComma: true, disallowComments: false })
  if (errors.length > 0) {
    console.error("parse error:", printParseErrorCode(errors[0].error))
    process.exitCode = 1
    return
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    console.error("config is not an object")
    process.exitCode = 1
    return
  }

  const current = Array.isArray(value.plugins) ? value.plugins : []
  if (current.includes(entry)) {
    console.log("already present")
    return
  }

  const next = [...current, entry]
  const edits = modify(raw, ["plugins"], next, { formattingOptions: { insertSpaces: true, tabSize: 2 } })
  const output = applyEdits(raw, edits)

  if (backup) {
    let target = `${file}.bak`
    try {
      await access(target)
      target = `${file}.${new Date().toISOString().replace(/[:.]/g, "-")}.bak`
    } catch {
      // no earlier backup: use the usual name
    }
    await copyFile(file, target)
    console.log("backup", target)
  }

  await writeFile(file, output, "utf8")
  console.log("added", entry)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
