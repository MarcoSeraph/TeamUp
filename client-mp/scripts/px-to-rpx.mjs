#!/usr/bin/env node
/**
 * px→rpx 批量换算（Task 3.0，R5）。
 *
 * H5 使用 postcss-px-to-viewport（375 基准）在构建期把 px 转 vw；
 * 小程序改用 rpx（750 基准），换算关系：px × 2 = rpx。
 *
 * 用法：
 *   node scripts/px-to-rpx.mjs <file|dir>... [--dry-run]
 *
 * 规则：
 * - .vue 文件只处理 <style> 块（<template>/<script> 内的 px 属于运行时逻辑，不自动改）
 * - .css/.scss 整文件处理
 * - 跳过 @media 查询条件里的 px（对齐 H5 postcss 配置 mediaQuery:false）
 * - 0px 不换算；负值保留符号；换算值保留至多 2 位小数
 *
 * 特别说明（UniformStatsPage）：
 *   该页在 H5 被 postcss exclude，样式从未参与 vw 换算，设备上按 375 设计稿
 *   原始 px 渲染 —— 因此同样适用 ×2 = rpx 的换算（复核结论见 DEVLOG）。
 */
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const targets = args.filter((a) => !a.startsWith('--'))

if (targets.length === 0) {
  console.error('用法: node scripts/px-to-rpx.mjs <file|dir>... [--dry-run]')
  process.exit(1)
}

function collectFiles(target) {
  const abs = path.resolve(target)
  if (fs.statSync(abs).isFile()) return [abs]
  const out = []
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
    const p = path.join(abs, entry.name)
    if (entry.isDirectory()) out.push(...collectFiles(p))
    else if (/\.(vue|scss|css)$/.test(entry.name)) out.push(p)
  }
  return out
}

function round2(n) {
  return String(Math.round(n * 100) / 100)
}

/** 换算一段样式文本，返回新文本与替换次数 */
function convertStyleText(text) {
  let changed = 0
  const lines = text.split('\n').map((line) => {
    // @media 条件中的 px 不换算（对齐 H5 postcss mediaQuery:false）
    if (/@media[^{]*\(/.test(line)) return line
    return line.replace(/(-?\d*\.?\d+)px\b/gi, (m, num) => {
      const v = parseFloat(num)
      if (v === 0) return m
      changed++
      return `${round2(v * 2)}rpx`
    })
  })
  return { text: lines.join('\n'), changed }
}

/** 对 .vue 内容：仅 <style> 块内换算 */
function convertVue(text) {
  let total = 0
  const out = text.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, styleBody, close) => {
    const { text: converted, changed } = convertStyleText(styleBody)
    total += changed
    return open + converted + close
  })
  return { text: out, changed: total }
}

let grandTotal = 0
const touchedFiles = []

for (const target of targets) {
  for (const file of collectFiles(target)) {
    const before = fs.readFileSync(file, 'utf8')
    const isVue = file.endsWith('.vue')
    const { text: after, changed } = isVue ? convertVue(before) : convertStyleText(before)

    if (changed === 0) continue
    grandTotal += changed
    touchedFiles.push(file)

    if (dryRun) {
      console.log(`\n[dry-run] ${path.relative(process.cwd(), file)} — ${changed} 处`)
      const beforeLines = before.split('\n')
      const afterLines = after.split('\n')
      beforeLines.forEach((l, i) => {
        if (l !== afterLines[i]) {
          console.log(`  - ${l.trim().slice(0, 100)}`)
          console.log(`  + ${afterLines[i].trim().slice(0, 100)}`)
        }
      })
    } else {
      fs.writeFileSync(file, after, 'utf8')
      console.log(`[ok] ${path.relative(process.cwd(), file)} — ${changed} 处`)
    }
  }
}

console.log(`\n共 ${touchedFiles.length} 个文件、${grandTotal} 处 px 已${dryRun ? '（试运行）' : ''}换算为 rpx。`)
