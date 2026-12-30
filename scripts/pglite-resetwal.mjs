// PGlite WAL 修复命令行入口，实现见 services/pgliteResetWal.ts。
// 适用场景:进程被强杀后 checkpoint 记录损坏,报
// "could not locate a valid checkpoint record" 导致 PGlite 无法启动。
// 用法: node scripts/pglite-resetwal.mjs [数据目录,默认 .pglite]
// 注意:未 checkpoint 的最近写入会丢失,执行前请先整体备份数据目录。

import { resetWal } from '../services/pgliteResetWal.ts'

const rootDir = process.argv[2] || '.pglite'
console.log(await resetWal(rootDir))
