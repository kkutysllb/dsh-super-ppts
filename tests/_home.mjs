/**
 * 测试 HOME 隔离（Windows 兼容）。
 *
 * 宿主存储根按 QILIN_HOME → DSH_HOME → os.homedir()/.dsh 解析（lib/templates.ts）。
 * Node 在 Windows 上 os.homedir() 读 USERPROFILE 而不是 HOME；只改写 HOME 会让测试
 * 直接读写真实 ~/.dsh/super-ppts（2026-12-29 实测：jobs/ tasks/ registry.json.corrupt-*
 * 泄漏进用户目录，且依赖假 HOME 的断言全部失败）。这里统一改写两者并清掉宿主变量。
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** 新建临时 HOME 并重定向存储根；返回该目录。 */
export function isolateHome(prefix) {
  const home = mkdtempSync(join(tmpdir(), prefix))
  process.env.HOME = home
  if (process.platform === 'win32') process.env.USERPROFILE = home
  delete process.env.DSH_HOME
  delete process.env.QILIN_HOME
  return home
}

